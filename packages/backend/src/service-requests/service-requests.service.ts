import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ENV } from '../config';
import Razorpay from 'razorpay';
import { PrismaService } from '../prisma';
import { WorkersService } from '../workers';
import {
  ServiceRequestStatus,
  PaymentStatus,
  ServicePaymentStatus,
  DisputeStatus,
  Prisma,
  UserRole,
  NotificationType,
} from '@prisma/client';
import type {
  CreateServiceRequestDto,
  WorkerActionDto,
  CompleteRequestDto,
  CancelRequestDto,
  ServiceRequestQueryDto,
  EstimateDto,
  StartTrackingDto,
  UpdateTrackingLocationDto,
  ShareTrackingDto,
  ServiceRequestListItem,
  ServiceRequestDetail,
  QuoteRequestDto,
  RescheduleRequestDto,
  CreateDisputeDto,
  ResolveDisputeDto,
} from './dto';
import { AppKeys, createPaginatedResponse } from '../common';
import { NotificationsService } from '../notifications';
import { NotificationChannelService } from '../notifications/notification-channel.service';
import { RealtimeEventsService } from '../notifications/realtime-events.service';
import { buildQuotationPdf } from './quotation-pdf';
import { optimizeDataUrlImages } from '../common/images/image-optimizer';
import { NotificationQueue, VoiceCallQueue } from '../jobs';
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
  randomInt,
  timingSafeEqual,
} from 'crypto';
import type {
  SafetyIncidentActionDto,
  SosAlertDto,
  WorkStageOtpDto,
} from './dto';
import { createLogger } from '../common/logger/app-logger';
import { runExternalCall } from '../common/logger/external-request';
import { logStep, logSuccess } from '../common/logger/trace-context';
import { Trace } from '../common/logger/trace.decorator';

/** Share of the quoted price charged when a customer cancels mid-job. */
const LATE_CANCELLATION_FEE_RATE = 0.1;

@Injectable()
export class ServiceRequestsService {
  private readonly logger = createLogger(ServiceRequestsService.name);

  // Valid status transitions
  private readonly STATUS_TRANSITIONS: Record<
    ServiceRequestStatus,
    ServiceRequestStatus[]
  > = {
    [ServiceRequestStatus.PENDING]: [
      ServiceRequestStatus.ACCEPTED,
      ServiceRequestStatus.REJECTED,
      ServiceRequestStatus.CANCELLED,
    ],
    [ServiceRequestStatus.ACCEPTED]: [
      ServiceRequestStatus.IN_PROGRESS,
      ServiceRequestStatus.CANCELLED,
    ],
    [ServiceRequestStatus.IN_PROGRESS]: [
      ServiceRequestStatus.COMPLETED,
      ServiceRequestStatus.CANCELLED,
    ],
    [ServiceRequestStatus.COMPLETED]: [],
    [ServiceRequestStatus.CANCELLED]: [],
    [ServiceRequestStatus.REJECTED]: [],
  };

  constructor(
    private prisma: PrismaService,
    private workersService: WorkersService,
    private notifications: NotificationsService,
    private notificationChannels: NotificationChannelService,
    private realtimeEvents: RealtimeEventsService,
    private notificationQueue: NotificationQueue,
    private voiceCallQueue: VoiceCallQueue,
    private config: ConfigService,
  ) {}

  /** Razorpay client for booking payments. Throws until the keys are set. */
  private get razorpay(): Razorpay {
    const keyId = this.config.get<string>(ENV.RAZORPAY_KEY_ID);
    const keySecret = this.config.get<string>(ENV.RAZORPAY_KEY_SECRET);

    if (!keyId || !keySecret) {
      throw new BadRequestException(
        'Online payments are not configured. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.',
      );
    }

    return new Razorpay({ key_id: keyId, key_secret: keySecret });
  }

  // ============================================
  // CREATE & READ
  // ============================================

  /**
   * Create a new service request
   */
  @Trace('Creating a new service request')
  async createRequest(userId: string, dto: CreateServiceRequestDto) {
    if (dto.workerId === userId) {
      throw new BadRequestException('You cannot book your own worker profile');
    }
    // Verify profession exists
    const profession = await this.prisma.profession.findUnique({
      where: { id: dto.professionId },
    });

    if (!profession) {
      throw new BadRequestException('Invalid profession');
    }

    // If worker specified, verify they exist and have this profession
    if (dto.workerId) {
      const workerProfile = await this.prisma.workerProfile.findFirst({
        where: {
          userId: dto.workerId,
          professions: {
            some: { professionId: dto.professionId },
          },
        },
      });

      if (!workerProfile) {
        throw new BadRequestException(
          'Worker not found or does not offer this service',
        );
      }
    }

    // Generate request number
    const requestNumber = await this.generateRequestNumber();

    const sitePhotos = dto.sitePhotos?.length
      ? (
          await optimizeDataUrlImages(
            dto.sitePhotos
              .slice(0, 4)
              .map((value) => ({ value, kind: 'site' as const })),
          )
        ).filter((v): v is string => Boolean(v))
      : [];

    const request = await this.prisma.serviceRequest.create({
      data: {
        requestNumber,
        userId,
        workerId: dto.workerId,
        professionId: dto.professionId,
        title: dto.title,
        description: dto.description,
        preferredDate: dto.preferredDate ? new Date(dto.preferredDate) : null,
        preferredTimeSlot: dto.preferredTimeSlot,
        urgency: dto.urgency,
        verificationMode: dto.verificationMode,
        serviceLatitude: dto.serviceLatitude,
        serviceLongitude: dto.serviceLongitude,
        serviceAddress: dto.serviceAddress,
        sitePhotos,
        status: ServiceRequestStatus.PENDING,
        paymentMethod: dto.paymentMethod ?? 'LATER',
        paymentStatus: PaymentStatus.UNPAID,
        statusHistory: [
          {
            status: 'PENDING',
            timestamp: new Date().toISOString(),
            note: 'Request created',
            verificationMode: dto.verificationMode,
            verificationModeSelectedBy: userId,
          },
        ],
      },
      include: {
        profession: true,
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            phone: true,
            avatarUrl: true,
          },
        },
        worker: {
          select: {
            firstName: true,
            lastName: true,
            phone: true,
          },
        },
      },
    });

    // Tell the worker a new job is waiting for them.
    if (dto.workerId) {
      await this.notifications.notify({
        userId: dto.workerId,
        type: NotificationType.SERVICE_REQUEST,
        title: 'New service request',
        message: `${request.user.firstName} sent you a request: ${request.title}\n\n${request.description}`,
        data: { requestId: request.id, requestNumber: request.requestNumber },
      });

      await this.notifications.notify({
        userId,
        type: NotificationType.SERVICE_REQUEST,
        title: 'Booking request sent',
        message: `Your request for ${request.title} has been sent to ${
          request.worker?.firstName ?? 'the worker'
        }.`,
        data: { requestId: request.id, requestNumber: request.requestNumber },
      });

      // Enqueue background job for WhatsApp + SMS + Push notifications
      await this.notificationQueue.addBookingNotification({
        requestId: request.id,
        userId,
        workerId: dto.workerId,
        userPhone: request.user.phone ?? '',
        workerPhone: request.worker?.phone || '',
        userName: `${request.user.firstName} ${
          request.user.lastName || ''
        }`.trim(),
        workerName: `${request.worker?.firstName} ${
          request.worker?.lastName || ''
        }`.trim(),
        requestTitle: request.title,
        requestDescription: request.description,
        requestNumber: request.requestNumber,
      });
      await this.notificationQueue.addBookingEscalation({
        requestId: request.id,
        workerId: dto.workerId,
        workerPhone: request.worker?.phone ?? '',
        workerName: `${request.worker?.firstName ?? ''} ${
          request.worker?.lastName || ''
        }`.trim(),
        requestTitle: request.title,
        requestNumber: request.requestNumber,
      });
      // IVR confirmation call: worker presses 1 to accept / 2 to reject.
      // Mock provider runs when Exotel is not configured (see voice-calls/).
      await this.voiceCallQueue.enqueueConfirmation({
        requestId: request.id,
        attemptNumber: 1,
      });
    } else {
      // Open/broadcast lead: alert up to 10 verified, available pros in this trade.
      const matchingWorkers = await this.prisma.workerProfile.findMany({
        where: {
          deletedAt: null,
          isAvailable: true,
          userId: { not: userId },
          professions: { some: { professionId: dto.professionId } },
          user: { isActive: true, isBlocked: false, deletedAt: null },
        },
        orderBy: [{ verificationStatus: 'asc' }, { trustScore: 'desc' }],
        take: 10,
        select: { userId: true },
      });

      await Promise.all(
        matchingWorkers.map((worker) =>
          this.notifications.notify({
            userId: worker.userId,
            type: NotificationType.SERVICE_REQUEST,
            title: `New open ${profession.name} lead nearby`,
            message: `${request.title} (${request.urgency}) — claim this lead before another pro takes it.`,
            data: {
              requestId: request.id,
              requestNumber: request.requestNumber,
              openLead: true,
            },
          }),
        ),
      );
    }

    this.logger.log(
      `Request ${request.requestNumber} created by ${userId}` +
        `${
          dto.workerId ? ` for worker ${dto.workerId}` : ' (open to workers)'
        }`,
    );

    return this.mapToListItem(request, userId);
  }

  /**
   * Get user's service requests
   */
  @Trace('Listing the service requests of the user')
  async getUserRequests(userId: string, query: ServiceRequestQueryDto) {
    const { page, limit, status, professionId, fromDate, toDate } = query;
    const skip = (page - 1) * limit;

    const where: Prisma.ServiceRequestWhereInput = {
      userId,
      deletedAt: null,
    };

    if (status) where.status = status as ServiceRequestStatus;
    if (professionId) where.professionId = professionId;
    if (fromDate || toDate) {
      where.createdAt = {};
      if (fromDate) where.createdAt.gte = new Date(fromDate);
      if (toDate) where.createdAt.lte = new Date(toDate);
    }

    const [requests, total] = await Promise.all([
      this.prisma.serviceRequest.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          profession: true,
          worker: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              phone: true,
              workerProfile: {
                select: {
                  professions: {
                    select: {
                      isPrimary: true,
                      profession: { select: { name: true, slug: true } },
                    },
                  },
                },
              },
            },
          },
          safetyIncidents: {
            select: { id: true, status: true, createdAt: true },
            orderBy: { createdAt: 'desc' },
          },
          disputes: {
            select: { id: true, status: true, reason: true, createdAt: true },
            orderBy: { createdAt: 'desc' },
            take: 3,
          },
        },
      }),
      this.prisma.serviceRequest.count({ where }),
    ]);

    return createPaginatedResponse(
      requests.map((request) => this.mapToListItem(request, userId)),
      page,
      limit,
      total,
    );
  }

  /**
   * Get worker's service requests
   */
  @Trace('Listing the service requests of the worker')
  async getWorkerRequests(workerId: string, query: ServiceRequestQueryDto) {
    const { page, limit, status, professionId, fromDate, toDate } = query;
    const skip = (page - 1) * limit;

    const where: Prisma.ServiceRequestWhereInput = {
      workerId,
      deletedAt: null,
    };

    if (status) where.status = status as ServiceRequestStatus;
    if (professionId) where.professionId = professionId;
    if (fromDate || toDate) {
      where.createdAt = {};
      if (fromDate) where.createdAt.gte = new Date(fromDate);
      if (toDate) where.createdAt.lte = new Date(toDate);
    }

    const [requests, total] = await Promise.all([
      this.prisma.serviceRequest.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          profession: true,
          user: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              phone: true,
              avatarUrl: true,
            },
          },
        },
      }),
      this.prisma.serviceRequest.count({ where }),
    ]);

    return createPaginatedResponse(
      requests.map((request) => this.mapToListItem(request, workerId)),
      page,
      limit,
      total,
    );
  }

  /** Straight-line distance in km between two points. */
  private kmBetween(
    lat1: number,
    lon1: number,
    lat2: number,
    lon2: number,
  ): number {
    const R = 6371;
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((lat1 * Math.PI) / 180) *
        Math.cos((lat2 * Math.PI) / 180) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    return parseFloat(
      (R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(1),
    );
  }

  /**
   * Open / broadcast requests in the worker's professions that have not been
   * claimed by any professional yet. Exact customer contact/address stays hidden
   * until the worker accepts the job.
   */
  @Trace('Listing the open leads for the worker')
  async getOpenLeads(workerUserId: string, page = 1, limit = 20) {
    const safePage = Math.max(1, page);
    const safeLimit = Math.min(50, Math.max(1, limit));

    const profile = await this.prisma.workerProfile.findUnique({
      where: { userId: workerUserId },
      include: {
        professions: { select: { professionId: true } },
        user: {
          select: {
            location: {
              select: { latitude: true, longitude: true, city: true },
            },
          },
        },
      },
    });

    if (!profile) {
      throw new NotFoundException('Worker profile not found');
    }

    const professionIds = profile.professions.map((p) => p.professionId);
    if (professionIds.length === 0) {
      return createPaginatedResponse([], safePage, safeLimit, 0);
    }

    const where: Prisma.ServiceRequestWhereInput = {
      workerId: null,
      status: ServiceRequestStatus.PENDING,
      deletedAt: null,
      userId: { not: workerUserId },
      professionId: { in: professionIds },
    };

    const requests = await this.prisma.serviceRequest.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }],
      take: 100,
      include: {
        profession: true,
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            avatarUrl: true,
          },
        },
      },
    });

    const workerLoc = profile.user?.location;
    const maxKm = Math.max(profile.serviceRadius || 10, 15);
    const urgencyRank: Record<string, number> = {
      EMERGENCY: 3,
      URGENT: 2,
      NORMAL: 1,
    };

    const withDistance = requests.map((request) => {
      let distanceKm: number | undefined;
      if (
        workerLoc &&
        request.serviceLatitude != null &&
        request.serviceLongitude != null
      ) {
        const R = 6371;
        const dLat =
          ((request.serviceLatitude - workerLoc.latitude) * Math.PI) / 180;
        const dLon =
          ((request.serviceLongitude - workerLoc.longitude) * Math.PI) / 180;
        const a =
          Math.sin(dLat / 2) * Math.sin(dLat / 2) +
          Math.cos((workerLoc.latitude * Math.PI) / 180) *
            Math.cos((request.serviceLatitude * Math.PI) / 180) *
            Math.sin(dLon / 2) *
            Math.sin(dLon / 2);
        distanceKm = parseFloat(
          (R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(1),
        );
      }
      return { request, distanceKm };
    });

    // A pro only sees jobs they can actually reach inside their own service
    // radius. Jobs far away are useless to them, so the list stays empty and
    // the customer is told that no pro covers the area.
    const filtered = withDistance
      .filter(
        ({ distanceKm }) => distanceKm === undefined || distanceKm <= maxKm,
      )
      .sort((a, b) => {
        const uDiff =
          (urgencyRank[b.request.urgency] ?? 1) -
          (urgencyRank[a.request.urgency] ?? 1);
        if (uDiff !== 0) return uDiff;
        return (
          new Date(b.request.createdAt).getTime() -
          new Date(a.request.createdAt).getTime()
        );
      });

    const total = filtered.length;
    const paged = filtered.slice(
      (safePage - 1) * safeLimit,
      safePage * safeLimit,
    );

    return createPaginatedResponse(
      paged.map(({ request, distanceKm }) => ({
        ...this.mapToListItem(request, workerUserId),
        ...(distanceKm !== undefined ? { distanceKm } : {}),
      })),
      safePage,
      safeLimit,
      total,
    );
  }

  /**
   * Get service request by ID
   */
  @Trace('Getting one service request')
  async getRequestById(
    requestId: string,
    userId: string,
    userRole: UserRole,
  ): Promise<ServiceRequestDetail> {
    const request = await this.prisma.serviceRequest.findFirst({
      where: { id: requestId, deletedAt: null },
      include: {
        profession: true,
        user: {
          select: { id: true, firstName: true, lastName: true, phone: true },
        },
        worker: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            phone: true,
            workerProfile: {
              select: {
                professions: {
                  select: {
                    isPrimary: true,
                    profession: { select: { name: true, slug: true } },
                  },
                },
              },
            },
          },
        },
        review: {
          select: { id: true, rating: true, comment: true },
        },
        disputes: {
          select: { id: true, status: true, reason: true, createdAt: true },
          orderBy: { createdAt: 'desc' },
          take: 3,
        },
        safetyIncidents: {
          select: {
            id: true,
            status: true,
            createdAt: true,
            latitude: true,
            longitude: true,
            locationAddress: true,
          },
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!request) {
      throw new NotFoundException('Service request not found');
    }

    // Check access
    if (userRole !== UserRole.ADMIN) {
      if (request.userId !== userId && request.workerId !== userId) {
        throw new ForbiddenException('You do not have access to this request');
      }
    }

    const detail = this.mapToDetail(request, userId);
    if (
      userRole === UserRole.WORKER &&
      (request.status === ServiceRequestStatus.PENDING ||
        request.status === ServiceRequestStatus.REJECTED)
    ) {
      detail.serviceAddress = undefined;
    }
    return detail;
  }

  // ============================================
  // STATUS TRANSITIONS
  // ============================================

  /**
   * Worker accepts request
   */
  @Trace('Accepting a service request')
  async acceptRequest(
    requestId: string,
    workerId: string,
    dto: WorkerActionDto,
  ) {
    const request = await this.getRequestForWorkerAction(requestId, workerId);

    this.validateStatusTransition(
      request.status,
      ServiceRequestStatus.ACCEPTED,
    );
    const now = new Date();
    const checkInOtp =
      request.verificationMode === 'VERIFIED' ? this.generateOtp() : null;
    const history = this.addStatusHistory(
      request.statusHistory as any[],
      'ACCEPTED',
      dto.note || 'Request accepted by worker',
    );
    history.push({
      event: 'CHECK_IN_OTP_GENERATED',
      timestamp: now.toISOString(),
      note: checkInOtp
        ? 'Customer check-in code generated'
        : 'Quick mode selected; no OTP required',
    });

    // Atomically transition from PENDING so two concurrent accept/cancel calls
    // (or two workers claiming an open lead) cannot both succeed. Rejecting the
    // remaining open quotes in the same transaction keeps quote state consistent
    // with the assignment.
    const updated = await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.serviceRequest.updateMany({
        where: {
          id: requestId,
          deletedAt: null,
          status: ServiceRequestStatus.PENDING,
          OR: [{ workerId: null }, { workerId }],
        },
        data: {
          status: ServiceRequestStatus.ACCEPTED,
          workerId,
          acceptedAt: now,
          estimatedPrice: dto.estimatedPrice,
          checkInOtpCiphertext: checkInOtp ? this.encryptOtp(checkInOtp) : null,
          checkOutOtpCiphertext: null,
          checkInOtpVerified: false,
          checkOutOtpVerified: false,
          checkInOtpAttempts: 0,
          checkOutOtpAttempts: 0,
          statusHistory: history,
        },
      });
      if (claimed.count === 0) {
        throw new BadRequestException(
          'This request is no longer available to accept',
        );
      }

      await tx.serviceQuote.updateMany({
        where: { requestId, status: 'PENDING' },
        data: { status: 'REJECTED' },
      });

      return tx.serviceRequest.findUniqueOrThrow({
        where: { id: requestId },
        include: {
          profession: true,
          user: { select: { firstName: true, lastName: true } },
          worker: { select: { firstName: true, lastName: true } },
        },
      });
    });

    await this.notifications.notify({
      userId: updated.userId,
      type: NotificationType.REQUEST_ACCEPTED,
      title: 'Request accepted',
      message: `${updated.worker?.firstName || 'Your worker'} accepted "${
        updated.title
      }"${dto.estimatedPrice ? ` at ₹${dto.estimatedPrice}` : ''}.`,
      data: { requestId: updated.id },
    });

    this.logger.log(
      `Request ${updated.requestNumber} accepted by worker ${workerId}` +
        `${dto.estimatedPrice ? ` at ₹${dto.estimatedPrice}` : ''}`,
    );

    // The worker must never receive the generated check-in code. It is only
    // included when the customer fetches their own request details.
    return this.mapToListItem(updated, workerId);
  }

  /**
   * Worker rejects request
   */
  @Trace('Rejecting a service request')
  async rejectRequest(requestId: string, workerId: string, note?: string) {
    const request = await this.getRequestForWorkerAction(requestId, workerId);

    this.validateStatusTransition(
      request.status,
      ServiceRequestStatus.REJECTED,
    );

    const claimed = await this.prisma.serviceRequest.updateMany({
      where: {
        id: requestId,
        deletedAt: null,
        status: ServiceRequestStatus.PENDING,
        workerId,
      },
      data: {
        status: ServiceRequestStatus.REJECTED,
        statusHistory: this.addStatusHistory(
          request.statusHistory as any[],
          'REJECTED',
          note || 'Request rejected by worker',
        ),
      },
    });
    if (claimed.count === 0) {
      throw new BadRequestException('This request can no longer be rejected');
    }

    const updated = await this.prisma.serviceRequest.findUniqueOrThrow({
      where: { id: requestId },
      select: { status: true },
    });

    await this.notifications.notify({
      userId: request.userId,
      type: NotificationType.REQUEST_REJECTED,
      title: 'Request declined',
      message: `Your request "${request.title}" was declined${
        note ? `: ${note}` : '.'
      }`,
      data: { requestId: request.id },
    });

    return { success: true, status: updated.status };
  }

  /**
   * Worker starts work
   */
  /**
   * Customer accepts the price quoted when the worker accepted the request.
   */
  @Trace('Confirming the quoted price')
  async confirmPrice(requestId: string, userId: string) {
    const request = await this.prisma.serviceRequest.findUnique({
      where: { id: requestId },
    });

    if (!request) {
      throw new NotFoundException('Service request not found');
    }

    if (request.userId !== userId) {
      throw new ForbiddenException('This request is not yours');
    }

    if (request.status !== ServiceRequestStatus.ACCEPTED) {
      throw new BadRequestException(
        'The request must be accepted before confirming a price',
      );
    }

    if (request.estimatedPrice === null) {
      throw new BadRequestException('The worker has not quoted a price yet');
    }

    if (request.priceConfirmedAt) {
      return { success: true, priceConfirmedAt: request.priceConfirmedAt };
    }

    const confirmedAt = new Date();

    await this.prisma.serviceRequest.update({
      where: { id: requestId },
      data: {
        priceConfirmedAt: confirmedAt,
        statusHistory: this.addStatusHistory(
          request.statusHistory as any[],
          'ACCEPTED',
          'Customer confirmed the quoted price',
        ),
      },
    });

    if (request.workerId) {
      await this.notifications.notify({
        userId: request.workerId,
        type: NotificationType.SYSTEM,
        title: 'Price confirmed',
        message: `The customer accepted your quote of ₹${Number(
          request.estimatedPrice,
        )} for "${request.title}".`,
        data: { requestId: request.id },
      });
    }

    return { success: true, priceConfirmedAt: confirmedAt };
  }

  /**
   * Customer confirms the job was actually done (the other half of completion
   * proof). This is what disputes and any future guarantee hang off.
   */
  @Trace('Confirming that the work is complete')
  async confirmCompletion(requestId: string, userId: string) {
    const request = await this.prisma.serviceRequest.findUnique({
      where: { id: requestId },
    });

    if (!request) {
      throw new NotFoundException('Service request not found');
    }

    if (request.userId !== userId) {
      throw new ForbiddenException('This request is not yours');
    }

    if (request.status !== ServiceRequestStatus.COMPLETED) {
      throw new BadRequestException(
        'Only a completed request can be confirmed',
      );
    }

    if (request.customerConfirmedAt) {
      // Settlement is retryable: an earlier confirmation may have been recorded
      // while the payment release failed.
      const settledPayment = await this.settleBookingPayment(requestId).catch(
        (error) => {
          this.logger.warn(
            `Settlement retry failed for request ${request.requestNumber}: ${
              error instanceof Error ? error.message : String(error)
            }`,
          );
          return null;
        },
      );
      return {
        success: true,
        customerConfirmedAt: request.customerConfirmedAt,
        paymentReleased: Boolean(settledPayment),
      };
    }

    const confirmedAt = new Date();

    // Conditional write makes double-taps idempotent.
    const confirmed = await this.prisma.serviceRequest.updateMany({
      where: {
        id: requestId,
        customerConfirmedAt: null,
        status: ServiceRequestStatus.COMPLETED,
      },
      data: {
        customerConfirmedAt: confirmedAt,
        statusHistory: this.addStatusHistory(
          request.statusHistory as any[],
          'COMPLETED',
          'Customer confirmed the work was completed',
        ),
      },
    });
    if (confirmed.count === 0) {
      throw new BadRequestException('This request can no longer be confirmed');
    }

    // A customer-confirmed completion releases the held online payment to the
    // worker's ledger. Actual bank payout is handled by the configured Razorpay
    // Route account, but nothing is releasable before this confirmation.
    let settledPayment: Awaited<
      ReturnType<ServiceRequestsService['settleBookingPayment']>
    > = null;
    try {
      settledPayment = await this.settleBookingPayment(requestId);
    } catch (error) {
      // Roll back the confirmation so the customer can retry the release.
      await this.prisma.serviceRequest.updateMany({
        where: { id: requestId, customerConfirmedAt: confirmedAt },
        data: {
          customerConfirmedAt: null,
          statusHistory: request.statusHistory as any,
        },
      });
      throw error;
    }

    if (request.workerId) {
      await this.notifications.notify({
        userId: request.workerId,
        type: NotificationType.SYSTEM,
        title: 'Completion confirmed',
        message: `The customer confirmed "${request.title}" is done.${
          settledPayment ? ' The online payment has been released.' : ''
        }`,
        data: { requestId: request.id },
      });
    }

    return {
      success: true,
      customerConfirmedAt: confirmedAt,
      paymentReleased: Boolean(settledPayment),
    };
  }

  /**
   * Book the same worker again with the same details, one tap.
   */
  @Trace('Booking the same worker again')
  async rebook(requestId: string, userId: string) {
    const request = await this.prisma.serviceRequest.findUnique({
      where: { id: requestId },
    });

    if (!request) {
      throw new NotFoundException('Service request not found');
    }

    if (request.userId !== userId) {
      throw new ForbiddenException('This request is not yours');
    }

    if (request.status !== ServiceRequestStatus.COMPLETED) {
      throw new BadRequestException(
        'Only completed requests can be booked again',
      );
    }

    if (!request.workerId) {
      throw new BadRequestException('No worker is assigned to this request');
    }

    if (request.userId === request.workerId) {
      throw new BadRequestException('Invalid worker assignment');
    }

    const workerUser = await this.prisma.user.findFirst({
      where: {
        id: request.workerId,
        isActive: true,
        isBlocked: false,
        deletedAt: null,
      },
      select: { id: true, firstName: true, lastName: true, phone: true },
    });
    if (!workerUser) {
      throw new BadRequestException(
        'This professional is no longer available on MistriPe',
      );
    }

    const requestNumber = await this.generateRequestNumber();

    const created = await this.prisma.serviceRequest.create({
      data: {
        requestNumber,
        userId,
        workerId: request.workerId,
        professionId: request.professionId,
        title: request.title,
        description: request.description,
        urgency: request.urgency,
        verificationMode: request.verificationMode,
        paymentMethod: request.paymentMethod ?? 'LATER',
        serviceLatitude: request.serviceLatitude,
        serviceLongitude: request.serviceLongitude,
        serviceAddress: request.serviceAddress,
        status: ServiceRequestStatus.PENDING,
        statusHistory: [
          {
            status: 'PENDING',
            timestamp: new Date().toISOString(),
            note: 'Request created by rebooking a previous job',
          },
        ],
      },
      include: {
        profession: true,
        user: { select: { firstName: true, lastName: true, phone: true } },
        worker: { select: { firstName: true, lastName: true, phone: true } },
      },
    });

    await this.notifications.notify({
      userId: request.workerId,
      type: NotificationType.SERVICE_REQUEST,
      title: 'Repeat booking',
      message: `A returning customer booked you again for "${created.title}".`,
      data: { requestId: created.id },
    });

    await this.notificationQueue.addBookingNotification({
      requestId: created.id,
      userId,
      workerId: request.workerId,
      userPhone: created.user?.phone ?? '',
      workerPhone: created.worker?.phone ?? '',
      userName: `${created.user?.firstName ?? ''} ${
        created.user?.lastName || ''
      }`.trim(),
      workerName: `${created.worker?.firstName ?? ''} ${
        created.worker?.lastName || ''
      }`.trim(),
      requestTitle: created.title,
      requestDescription: created.description,
      requestNumber: created.requestNumber,
    });
    await this.notificationQueue.addBookingEscalation({
      requestId: created.id,
      workerId: request.workerId,
      workerPhone: created.worker?.phone ?? '',
      workerName: `${created.worker?.firstName ?? ''} ${
        created.worker?.lastName || ''
      }`.trim(),
      requestTitle: created.title,
      requestNumber: created.requestNumber,
    });
    await this.voiceCallQueue.enqueueConfirmation({
      requestId: created.id,
      attemptNumber: 1,
    });

    return this.mapToListItem(created, userId);
  }

  /**
   * Worker updates the quote for an accepted job. The customer must confirm the
   * new amount before work can start, so the previous confirmation is cleared.
   */
  @Trace('Sending a price quote for the request')
  async quoteRequest(
    requestId: string,
    workerId: string,
    dto: QuoteRequestDto,
  ) {
    const request = await this.getRequestForWorkerAction(requestId, workerId);

    if (request.status !== ServiceRequestStatus.ACCEPTED) {
      throw new BadRequestException(
        'A quote can only be updated after accepting the request',
      );
    }

    if (request.paymentStatus === PaymentStatus.PAID) {
      throw new BadRequestException('A paid booking cannot be re-quoted');
    }

    // Cancel stale unpaid orders and record the new quote in one transaction so
    // the customer never sees a quote they cannot pay (or a payable stale one).
    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.servicePayment.updateMany({
        where: { requestId, status: ServicePaymentStatus.CREATED },
        data: { status: ServicePaymentStatus.CANCELLED },
      });

      return tx.serviceRequest.update({
        where: { id: requestId },
        data: {
          estimatedPrice: dto.amount,
          priceConfirmedAt: null,
          statusHistory: this.addStatusHistory(
            request.statusHistory as any[],
            'QUOTED',
            `Worker quoted ₹${dto.amount}${dto.note ? `: ${dto.note}` : ''}`,
          ),
        },
        include: { profession: true },
      });
    });

    await this.notifications.notify({
      userId: request.userId,
      type: NotificationType.SYSTEM,
      title: 'New quote from your professional',
      message: `The quote for "${request.title}" is now ₹${dto.amount}. Please review and confirm it.`,
      data: { requestId: request.id, action: 'confirm-price' },
    });

    // Pass workerId (NOT request.userId) so the worker never receives the customer's checkInOtp.
    return this.mapToDetail(updated, workerId);
  }

  /**
   * Either participant can propose a new date/time while the booking is pending
   * or accepted. Both sides see the change in the status history.
   */
  @Trace('Changing the date of the request')
  async rescheduleRequest(
    requestId: string,
    userId: string,
    userRole: UserRole,
    dto: RescheduleRequestDto,
  ) {
    const request = await this.prisma.serviceRequest.findUnique({
      where: { id: requestId },
    });

    if (!request) {
      throw new NotFoundException('Service request not found');
    }

    const isUser = request.userId === userId;
    const isWorker = request.workerId === userId;
    if (!isUser && !isWorker && userRole !== UserRole.ADMIN) {
      throw new ForbiddenException('You cannot reschedule this request');
    }

    if (
      request.status !== ServiceRequestStatus.PENDING &&
      request.status !== ServiceRequestStatus.ACCEPTED
    ) {
      throw new BadRequestException(
        'Only pending or accepted bookings can be rescheduled',
      );
    }

    const preferredDate = new Date(dto.preferredDate);
    if (Number.isNaN(preferredDate.getTime())) {
      throw new BadRequestException('Choose a valid date');
    }
    if (preferredDate.getTime() < Date.now() - 24 * 60 * 60 * 1000) {
      throw new BadRequestException('The new date cannot be in the past');
    }

    const changedBy = isUser
      ? 'Customer'
      : isWorker
      ? 'Professional'
      : 'Support';
    const updated = await this.prisma.serviceRequest.update({
      where: { id: requestId },
      data: {
        preferredDate,
        preferredTimeSlot: dto.preferredTimeSlot,
        statusHistory: this.addStatusHistory(
          request.statusHistory as any[],
          'RESCHEDULED',
          `${changedBy} proposed ${preferredDate.toISOString().slice(0, 10)} ${
            dto.preferredTimeSlot
          }${dto.note ? `: ${dto.note}` : ''}`,
        ),
      },
    });

    const counterpartId = isUser ? request.workerId : request.userId;
    if (counterpartId) {
      await this.notifications.notify({
        userId: counterpartId,
        type: NotificationType.SYSTEM,
        title: 'Booking rescheduled',
        message: `"${
          request.title
        }" was moved to ${preferredDate.toDateString()} · ${
          dto.preferredTimeSlot
        }.`,
        data: { requestId: request.id },
      });
    }

    return this.mapToDetail(updated, userId);
  }

  /**
   * Raise a dispute about a booking. The other participant is notified and an
   * admin can review it and issue a refund through the payment ledger.
   */
  @Trace('Opening a dispute for the request')
  async createDispute(
    requestId: string,
    userId: string,
    dto: CreateDisputeDto,
  ) {
    const request = await this.prisma.serviceRequest.findUnique({
      where: { id: requestId },
    });

    if (!request) {
      throw new NotFoundException('Service request not found');
    }

    const isUser = request.userId === userId;
    const isWorker = request.workerId === userId;
    if (!isUser && !isWorker) {
      throw new ForbiddenException('You cannot dispute this booking');
    }

    if (request.status === ServiceRequestStatus.PENDING) {
      throw new BadRequestException(
        'A dispute can be raised after the booking is accepted',
      );
    }

    const existing = await this.prisma.dispute.findFirst({
      where: {
        requestId,
        raisedByUserId: userId,
        status: { in: [DisputeStatus.OPEN, DisputeStatus.UNDER_REVIEW] },
      },
    });
    if (existing) {
      throw new BadRequestException(
        'You already have an open dispute for this booking',
      );
    }

    const againstUserId = isUser ? request.workerId : request.userId;
    if (!againstUserId) {
      throw new BadRequestException(
        'This booking has no other participant to dispute',
      );
    }

    const dispute = await this.prisma.dispute.create({
      data: {
        requestId,
        raisedByUserId: userId,
        againstUserId,
        reason: dto.reason,
        description: dto.description,
      },
    });

    await this.notifications.notify({
      userId: againstUserId,
      type: NotificationType.SYSTEM,
      title: 'A dispute was raised',
      message: `A dispute was raised for "${request.title}". Support will review it.`,
      data: { requestId, disputeId: dispute.id },
    });

    const admins = await this.prisma.user.findMany({
      where: { role: UserRole.ADMIN, isActive: true, isBlocked: false },
      select: { id: true },
    });
    await Promise.all(
      admins.map((admin) =>
        this.notifications.notify({
          userId: admin.id,
          type: NotificationType.SYSTEM,
          title: `New dispute · ${request.requestNumber}`,
          message: `${dto.reason}: ${dto.description}`,
          data: { requestId, disputeId: dispute.id },
        }),
      ),
    );

    return dispute;
  }

  @Trace('Listing the disputes of the user, or every dispute for an admin')
  async listDisputes(userId: string, userRole: UserRole) {
    const where: Prisma.DisputeWhereInput =
      userRole === UserRole.ADMIN
        ? {}
        : {
            OR: [{ raisedByUserId: userId }, { againstUserId: userId }],
          };

    const disputes = await this.prisma.dispute.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: {
        serviceRequest: {
          select: { id: true, requestNumber: true, title: true, status: true },
        },
        raisedBy: {
          select: { id: true, firstName: true, lastName: true, phone: true },
        },
        against: {
          select: { id: true, firstName: true, lastName: true, phone: true },
        },
      },
    });

    return { success: true, data: disputes };
  }

  @Trace('Resolving a dispute')
  async resolveDispute(
    disputeId: string,
    adminId: string,
    dto: ResolveDisputeDto,
  ) {
    const dispute = await this.prisma.dispute.findUnique({
      where: { id: disputeId },
      include: { serviceRequest: true },
    });

    if (!dispute) {
      throw new NotFoundException('Dispute not found');
    }

    if (
      dispute.status === DisputeStatus.RESOLVED ||
      dispute.status === DisputeStatus.REJECTED
    ) {
      throw new BadRequestException('This dispute is already closed');
    }

    if (dto.action === 'UNDER_REVIEW') {
      const updated = await this.prisma.dispute.updateMany({
        where: {
          id: disputeId,
          status: { in: [DisputeStatus.OPEN, DisputeStatus.UNDER_REVIEW] },
        },
        data: {
          status: DisputeStatus.UNDER_REVIEW,
          resolution: dto.resolution,
        },
      });
      if (updated.count === 0) {
        throw new BadRequestException('This dispute is already closed');
      }
      return {
        success: true,
        data: await this.prisma.dispute.findUniqueOrThrow({
          where: { id: disputeId },
        }),
      };
    }

    const now = new Date();
    const targetStatus =
      dto.action === 'RESOLVE'
        ? DisputeStatus.RESOLVED
        : DisputeStatus.REJECTED;

    // Atomically close the dispute before calling Razorpay so concurrent admin
    // requests cannot trigger a double refund.
    const claimed = await this.prisma.dispute.updateMany({
      where: {
        id: disputeId,
        status: { in: [DisputeStatus.OPEN, DisputeStatus.UNDER_REVIEW] },
      },
      data: {
        status: targetStatus,
        resolution: dto.resolution,
        refundAmount:
          dto.action === 'RESOLVE' && dto.refundAmount !== undefined
            ? dto.refundAmount
            : null,
        resolvedById: adminId,
        resolvedAt: now,
      },
    });
    if (claimed.count === 0) {
      throw new BadRequestException('This dispute is already closed');
    }

    let refund: { id: string; amount: number } | null = null;
    if (dto.action === 'RESOLVE' && (dto.refundAmount ?? 0) > 0) {
      try {
        refund = await this.refundBookingPayment(
          dispute.requestId,
          dto.refundAmount,
        );
      } catch (error) {
        // Restore UNDER_REVIEW so support can retry if Razorpay failed.
        await this.prisma.dispute.update({
          where: { id: disputeId },
          data: {
            status: DisputeStatus.UNDER_REVIEW,
            resolvedAt: null,
            resolvedById: null,
          },
        });
        throw error;
      }
    }

    const updated = await this.prisma.dispute.findUniqueOrThrow({
      where: { id: disputeId },
    });

    await Promise.all(
      [dispute.raisedByUserId, dispute.againstUserId].map((participantId) =>
        this.notifications.notify({
          userId: participantId,
          type: NotificationType.SYSTEM,
          title:
            dto.action === 'RESOLVE' ? 'Dispute resolved' : 'Dispute closed',
          message: `${dto.resolution}${
            refund ? ` A refund of ₹${refund.amount} was issued.` : ''
          }`,
          data: { requestId: dispute.requestId, disputeId: dispute.id },
        }),
      ),
    );

    return { success: true, data: updated, refund };
  }

  @Trace('Checking in the worker and starting the job')
  async startWork(requestId: string, workerId: string, dto: WorkStageOtpDto) {
    const request = await this.getRequestForWorkerAction(requestId, workerId);

    this.validateStatusTransition(
      request.status,
      ServiceRequestStatus.IN_PROGRESS,
    );

    const hasRequote =
      Array.isArray(request.statusHistory) &&
      (request.statusHistory as Array<{ status?: string }>).some(
        (entry) => entry?.status === 'QUOTED',
      );
    if (hasRequote && !request.priceConfirmedAt) {
      throw new BadRequestException(
        'Customer must confirm the updated quote before starting work',
      );
    }

    if (request.verificationMode === 'VERIFIED') {
      await this.verifyServiceOtp(
        requestId,
        dto.otp,
        request.checkInOtpCiphertext,
        'check-in',
      );
    }
    const now = new Date();
    const checkOutOtp =
      request.verificationMode === 'VERIFIED' ? this.generateOtp() : null;
    const history = this.addStatusHistory(
      request.statusHistory as any[],
      'IN_PROGRESS',
      request.verificationMode === 'VERIFIED'
        ? 'Worker checked in; customer OTP verified'
        : 'Worker checked in in Quick mode (no OTP)',
    );
    history.push({
      event: 'CHECK_OUT_OTP_GENERATED',
      timestamp: now.toISOString(),
      note: checkOutOtp
        ? 'Customer check-out code generated'
        : 'Quick mode; no OTP required',
    });

    const claimed = await this.prisma.serviceRequest.updateMany({
      where: {
        id: requestId,
        deletedAt: null,
        workerId,
        status: ServiceRequestStatus.ACCEPTED,
      },
      data: {
        status: ServiceRequestStatus.IN_PROGRESS,
        startedAt: now,
        checkedInAt: now,
        checkInOtpVerified: request.verificationMode === 'VERIFIED',
        checkOutOtpCiphertext: checkOutOtp
          ? this.encryptOtp(checkOutOtp)
          : null,
        checkOutOtpAttempts: 0,
        statusHistory: history,
      },
    });
    if (claimed.count === 0) {
      throw new BadRequestException(
        'This request is no longer in accepted state',
      );
    }

    const updated = await this.prisma.serviceRequest.findUniqueOrThrow({
      where: { id: requestId },
      select: {
        status: true,
        checkedInAt: true,
        verificationMode: true,
      },
    });

    await this.notifications.notify({
      userId: request.userId,
      type: NotificationType.SERVICE_REQUEST,
      title: 'Work started',
      message: `Your worker has started "${request.title}".`,
      data: { requestId: request.id },
    });

    this.logger.log(
      `Request ${request.requestNumber} started by worker ${workerId}`,
    );

    return {
      success: true,
      status: updated.status,
      checkedInAt: updated.checkedInAt,
      verificationMode: updated.verificationMode,
    };
  }

  /**
   * Worker completes work
   */
  @Trace('Checking out the worker and saving the completion proof')
  async completeWork(
    requestId: string,
    workerId: string,
    dto: CompleteRequestDto,
  ) {
    const request = await this.getRequestForWorkerAction(requestId, workerId);

    this.validateStatusTransition(
      request.status,
      ServiceRequestStatus.COMPLETED,
    );
    if (request.verificationMode === 'VERIFIED') {
      await this.verifyServiceOtp(
        requestId,
        dto.otp,
        request.checkOutOtpCiphertext,
        'check-out',
      );
    }

    // Proof of work: re-encode and cap the number of photos before storing.
    const photos = dto.photos?.length
      ? (
          await optimizeDataUrlImages(
            dto.photos.map((value) => ({ value, kind: 'document' as const })),
          )
        ).filter((photo): photo is string => Boolean(photo))
      : [];

    const checkedOutAt = new Date();
    const duration = request.checkedInAt
      ? Math.max(
          0,
          Math.floor(
            (checkedOutAt.getTime() - request.checkedInAt.getTime()) / 60_000,
          ),
        )
      : null;
    const history = this.addStatusHistory(
      request.statusHistory as any[],
      'COMPLETED',
      dto.note || 'Work completed',
    );
    history.push({
      event: 'CHECK_OUT',
      timestamp: checkedOutAt.toISOString(),
      note:
        request.verificationMode === 'VERIFIED'
          ? 'Worker checked out; customer OTP verified'
          : 'Worker checked out in Quick mode (no OTP)',
      verificationMode: request.verificationMode,
      durationMinutes: duration,
    });

    const workerProfile = await this.prisma.workerProfile.findUnique({
      where: { userId: workerId },
      select: { id: true },
    });

    // Completing the job and incrementing the worker's counters must be one
    // unit: a failed counter update must not leave a completed job uncounted.
    const claimed = await this.prisma.$transaction(async (tx) => {
      const result = await tx.serviceRequest.updateMany({
        where: {
          id: requestId,
          deletedAt: null,
          workerId,
          status: ServiceRequestStatus.IN_PROGRESS,
        },
        data: {
          status: ServiceRequestStatus.COMPLETED,
          completedAt: checkedOutAt,
          checkedOutAt,
          serviceDurationMinutes: duration,
          checkOutOtpVerified: request.verificationMode === 'VERIFIED',
          finalPrice: dto.finalPrice,
          ...(photos.length > 0 && { completionPhotos: photos }),
          statusHistory: history,
        },
      });
      if (result.count === 0) return false;

      if (workerProfile) {
        await tx.workerProfile.update({
          where: { id: workerProfile.id },
          data: {
            completedJobs: { increment: 1 },
            totalJobs: { increment: 1 },
          },
        });
      }
      return true;
    });
    if (!claimed) {
      throw new BadRequestException('This request is no longer in progress');
    }
    const updated = { status: ServiceRequestStatus.COMPLETED };

    // Derived stats (rating, trust, tags) are refreshed after commit; the job
    // counters were already incremented atomically above.
    if (workerProfile) {
      await this.workersService
        .updateWorkerStats(workerProfile.id, false)
        .catch((error) => {
          this.logger.warn(
            `Worker stats refresh failed for ${workerProfile.id}: ${
              error instanceof Error ? error.message : String(error)
            }`,
          );
        });
    }

    // Completion doubles as the review prompt: the customer is told the job is
    // done and asked to rate it in one notification.
    await this.notifications.notify({
      userId: request.userId,
      type: NotificationType.REQUEST_COMPLETED,
      title: 'Job completed — how did it go?',
      message: `"${request.title}" is marked complete. Confirm the work and rate your worker to help other customers.`,
      data: { requestId: request.id, action: 'review' },
    });

    this.logger.log(
      `Request ${request.requestNumber} completed by worker ${workerId}` +
        `${duration !== null ? ` in ${duration} min` : ''}`,
    );

    // Auto-share MistriPe invoice/quotation PDF to customer WhatsApp on checkout.
    this.shareQuotationWhatsApp(requestId, workerId).catch((err) => {
      this.logger.warn(
        `Auto WhatsApp quotation share skipped: ${(err as Error).message}`,
      );
    });

    return { success: true, status: updated.status };
  }

  /**
   * Record an offline payment (cash/UPI paid directly to the worker). Online
   * payments must go through Razorpay and are recorded by verifyPayment or the
   * webhook, never by a client-supplied reference.
   */
  @Trace('Recording a cash or UPI payment for the job')
  async recordPayment(
    requestId: string,
    userId: string,
    paymentReference?: string,
  ) {
    const request = await this.prisma.serviceRequest.findUnique({
      where: { id: requestId },
    });

    if (!request) {
      throw new NotFoundException('Service request not found');
    }

    if (request.userId !== userId) {
      throw new ForbiddenException('This request is not yours');
    }

    if (request.paymentMethod === 'ONLINE') {
      throw new BadRequestException(
        'This booking is set to online payment. Use the Razorpay checkout to pay.',
      );
    }

    if (request.status !== ServiceRequestStatus.COMPLETED) {
      throw new BadRequestException(
        'Mark the job complete before recording a payment',
      );
    }

    if (request.paymentStatus === PaymentStatus.PAID) {
      throw new BadRequestException('This request is already marked as paid');
    }

    const paidAt = new Date();
    // Conditional write: a double tap must not overwrite the first recorded
    // payment (or its reference), and a concurrent online payment wins.
    const recorded = await this.prisma.serviceRequest.updateMany({
      where: { id: requestId, paymentStatus: { not: PaymentStatus.PAID } },
      data: {
        paymentStatus: PaymentStatus.PAID,
        paymentMethod: request.paymentMethod ?? 'CASH',
        paidAt,
        paymentReference: paymentReference ?? null,
        statusHistory: this.addStatusHistory(
          request.statusHistory as any[],
          'PAYMENT_RECORDED',
          `Offline payment recorded${
            paymentReference ? ` (reference: ${paymentReference})` : ''
          }`,
        ),
      },
    });
    if (recorded.count === 0) {
      throw new BadRequestException('This request is already marked as paid');
    }

    const updated = await this.prisma.serviceRequest.findUniqueOrThrow({
      where: { id: requestId },
      include: { profession: true },
    });

    if (request.workerId) {
      await this.notifications.notify({
        userId: request.workerId,
        type: NotificationType.SYSTEM,
        title: 'Payment recorded',
        message: `The customer recorded an offline payment for "${
          request.title
        }"${paymentReference ? ` (${paymentReference})` : ''}.`,
        data: { requestId: request.id },
      });
    }

    return this.mapToDetail(updated, userId);
  }

  /**
   * Create a Razorpay order so a customer can pay for a booking online.
   * The amount is always calculated on the server: the agreed quote when the
   * worker has quoted one, otherwise the worker's hourly rate for the booked
   * duration. A client can never choose the amount.
   */
  @Trace('Creating a payment order for the job')
  async createPaymentOrder(
    requestId: string,
    userId: string,
    durationHours = 2,
  ) {
    logStep('load_service_request', { serviceRequestId: requestId, userId });
    const request = await this.prisma.serviceRequest.findUnique({
      where: { id: requestId },
    });

    if (!request) {
      throw new NotFoundException('Service request not found');
    }

    if (request.userId !== userId) {
      throw new ForbiddenException('This request is not yours');
    }

    if (request.paymentStatus === PaymentStatus.PAID) {
      throw new BadRequestException('This request is already paid');
    }

    if (
      request.status === ServiceRequestStatus.CANCELLED ||
      request.status === ServiceRequestStatus.REJECTED
    ) {
      throw new BadRequestException(
        'A cancelled or rejected request cannot be paid',
      );
    }

    logStep('validate_payment_eligibility', {
      serviceRequestId: request.id,
      status: request.status,
      paymentStatus: request.paymentStatus,
    });
    const amount = await this.resolvePaymentAmount(request, durationHours);
    logStep('resolve_payment_amount', {
      serviceRequestId: request.id,
      amount,
      currency: 'INR',
      durationHours,
    });

    logStep('create_razorpay_order', {
      serviceRequestId: request.id,
      requestNumber: request.requestNumber,
      amount,
    });
    const order = await runExternalCall(
      {
        provider: 'razorpay',
        operation: 'orders.create',
        logger: this.logger,
        context: ServiceRequestsService.name,
        meta: {
          serviceRequestId: request.id,
          requestNumber: request.requestNumber,
        },
      },
      () =>
        this.razorpay.orders.create({
          amount: Math.round(amount * 100),
          currency: 'INR',
          receipt: `req_${request.requestNumber}`,
          notes: {
            requestId: request.id,
            requestNumber: request.requestNumber,
            userId,
          },
        }),
      (created) => ({
        orderId: created.id,
        amount: created.amount,
        currency: created.currency,
        status: created.status,
      }),
    );

    // Only one open order per booking; older abandoned orders are cancelled in
    // our ledger (Razorpay orders simply expire).
    logStep('persist_payment_order', {
      serviceRequestId: request.id,
      orderId: order.id,
    });
    // Persist the ledger atomically: if the new order cannot be stored, the
    // previous open order must not be left cancelled.
    await this.prisma.$transaction([
      this.prisma.servicePayment.updateMany({
        where: {
          requestId: request.id,
          status: ServicePaymentStatus.CREATED,
        },
        data: { status: ServicePaymentStatus.CANCELLED },
      }),
      this.prisma.servicePayment.create({
        data: {
          requestId: request.id,
          userId,
          orderId: order.id,
          amount: Number(order.amount),
          currency: order.currency,
        },
      }),
    ]);

    logSuccess(
      'Payment order created',
      {
        serviceRequestId: request.id,
        requestNumber: request.requestNumber,
        orderId: order.id,
        amount: Number(order.amount),
        currency: order.currency,
      },
      'info',
    );

    return {
      requestId: request.id,
      orderId: order.id,
      amount: Number(order.amount),
      currency: order.currency,
      keyId: this.config.get<string>(ENV.RAZORPAY_KEY_ID) ?? '',
      description: `Booking ${request.requestNumber}`,
    };
  }

  /**
   * Verify a Razorpay payment for a booking, then mark the request as paid.
   * The signature is checked with the key secret, so a client cannot fake it.
   */
  @Trace('Checking the Razorpay payment of the job')
  async verifyPayment(
    requestId: string,
    userId: string,
    orderId: string,
    razorpayPaymentId: string,
    razorpaySignature: string,
  ) {
    logStep('load_service_request', {
      serviceRequestId: requestId,
      userId,
      orderId,
    });
    const request = await this.prisma.serviceRequest.findUnique({
      where: { id: requestId },
    });

    if (!request) {
      throw new NotFoundException('Service request not found');
    }

    if (request.userId !== userId) {
      throw new ForbiddenException('This request is not yours');
    }

    logStep('load_payment_record', {
      serviceRequestId: requestId,
      orderId,
    });
    const paymentRecord = await this.prisma.servicePayment.findUnique({
      where: { orderId },
    });

    if (!paymentRecord || paymentRecord.requestId !== requestId) {
      throw new BadRequestException(
        'Payment order does not belong to this booking',
      );
    }

    // Razorpay retries callbacks; return the paid booking instead of failing.
    if (
      paymentRecord.status === ServicePaymentStatus.PAID ||
      paymentRecord.status === ServicePaymentStatus.RELEASED ||
      request.paymentStatus === PaymentStatus.PAID
    ) {
      logStep('payment_already_processed', {
        serviceRequestId: requestId,
        orderId,
        paymentStatus: paymentRecord.status,
      });
      return this.mapToDetail(request, userId);
    }

    if (paymentRecord.status === ServicePaymentStatus.REFUNDED) {
      throw new BadRequestException('This payment has already been refunded');
    }

    const secret = this.config.get<string>(ENV.RAZORPAY_KEY_SECRET);
    if (!secret) {
      throw new BadRequestException(
        'Online payments are not configured. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.',
      );
    }

    logStep('verify_payment_signature', {
      serviceRequestId: requestId,
      orderId,
    });
    const expected = createHmac('sha256', secret)
      .update(`${orderId}|${razorpayPaymentId}`)
      .digest('hex');
    const received = Buffer.from(razorpaySignature ?? '');
    const expectedBuffer = Buffer.from(expected);

    if (
      received.length !== expectedBuffer.length ||
      !timingSafeEqual(received, expectedBuffer)
    ) {
      throw new BadRequestException('Invalid payment signature');
    }

    logStep('fetch_provider_payment', {
      serviceRequestId: requestId,
      orderId,
      razorpayPaymentId,
    });
    const payment = await runExternalCall(
      {
        provider: 'razorpay',
        operation: 'payments.fetch',
        logger: this.logger,
        context: ServiceRequestsService.name,
        meta: { serviceRequestId: requestId, orderId },
      },
      () => this.razorpay.payments.fetch(razorpayPaymentId),
      (fetched) => ({
        paymentStatus: fetched.status,
        amount: fetched.amount,
        method: fetched.method,
      }),
    );

    logStep('validate_provider_payment', {
      serviceRequestId: requestId,
      paymentStatus: payment.status,
      amount: payment.amount,
    });
    if (payment.order_id !== orderId) {
      throw new BadRequestException('Payment does not belong to this order');
    }

    if (payment.status !== 'captured') {
      throw new BadRequestException('Payment is not captured yet');
    }

    if (Number(payment.amount) !== Number(paymentRecord.amount)) {
      throw new BadRequestException(
        'Payment amount does not match the booking order',
      );
    }

    logStep('mark_payment_paid', {
      serviceRequestId: requestId,
      orderId,
      razorpayPaymentId,
    });
    await this.markPaymentPaid(
      paymentRecord.orderId,
      razorpayPaymentId,
      payment.method,
      razorpaySignature,
    );

    logStep('reload_service_request', { serviceRequestId: requestId });
    const updated = await this.prisma.serviceRequest.findUniqueOrThrow({
      where: { id: requestId },
      include: { profession: true },
    });

    logSuccess(
      'Booking payment verified',
      {
        serviceRequestId: requestId,
        orderId,
        razorpayPaymentId,
        amount: payment.amount,
        method: payment.method,
      },
      'info',
    );

    return this.mapToDetail(updated, userId);
  }

  /**
   * Public Razorpay webhook for booking payments. This is the source of truth
   * when the app is closed before the checkout callback returns.
   */
  @Trace('Handling the payment webhook of the job')
  async handlePaymentWebhook(
    body: string | Record<string, unknown>,
    signature: string,
  ): Promise<{ success: boolean }> {
    logStep('validate_webhook_config');
    const secret = this.config.get<string>(ENV.RAZORPAY_WEBHOOK_SECRET);
    if (!secret) {
      if (this.config.get(ENV.NODE_ENV) === 'production') {
        throw new BadRequestException(
          'Razorpay webhook secret is not configured',
        );
      }
      this.logger.warn(
        'RAZORPAY_WEBHOOK_SECRET is not configured; skipping booking webhook',
      );
      return { success: true };
    }

    logStep('verify_webhook_signature');
    const rawBody = typeof body === 'string' ? body : JSON.stringify(body);
    const expected = createHmac('sha256', secret).update(rawBody).digest('hex');
    const received = Buffer.from(signature ?? '');
    const expectedBuffer = Buffer.from(expected);
    if (
      received.length !== expectedBuffer.length ||
      !timingSafeEqual(received, expectedBuffer)
    ) {
      throw new BadRequestException('Invalid webhook signature');
    }

    let payload: any;
    try {
      payload = typeof body === 'string' ? JSON.parse(body) : body;
    } catch {
      throw new BadRequestException('Invalid webhook payload');
    }

    const event = payload?.event;
    logStep('handle_webhook_event', { providerEvent: event });

    switch (event) {
      case 'payment.captured':
      case 'order.paid': {
        const paymentEntity = payload?.payload?.payment?.entity;
        const orderId =
          paymentEntity?.order_id ?? payload?.payload?.order?.entity?.id;
        if (orderId) {
          logStep('mark_webhook_payment_paid', {
            orderId,
            razorpayPaymentId: paymentEntity?.id,
          });
          await this.markPaymentPaid(
            orderId,
            paymentEntity?.id,
            paymentEntity?.method,
            undefined,
          );
        } else {
          logStep('webhook_missing_order_id', { providerEvent: event });
        }
        break;
      }
      case 'payment.failed': {
        const paymentEntity = payload?.payload?.payment?.entity;
        if (paymentEntity?.order_id) {
          await this.prisma.servicePayment.updateMany({
            where: {
              orderId: paymentEntity.order_id,
              status: ServicePaymentStatus.CREATED,
            },
            data: {
              status: ServicePaymentStatus.FAILED,
              providerPaymentId: paymentEntity.id ?? null,
              failureReason:
                paymentEntity?.error_description ||
                paymentEntity?.error_reason ||
                'Payment failed',
            },
          });
        }
        break;
      }
      case 'refund.created':
      case 'refund.processed': {
        const refundEntity = payload?.payload?.refund?.entity;
        const paymentId = refundEntity?.payment_id;
        if (paymentId) {
          await this.markPaymentRefunded(
            paymentId,
            refundEntity?.id,
            Number(refundEntity?.amount) || undefined,
          );
        }
        break;
      }
      default:
        this.logger.log(`Unhandled booking webhook event: ${event}`);
    }

    return { success: true };
  }

  /**
   * Refund the latest captured online payment for a booking. Used by customer
   * cancellations and dispute resolutions.
   */
  @Trace('Refunding the online payment of the job')
  async refundBookingPayment(requestId: string, amountRupees?: number) {
    logStep('load_refundable_payment', {
      serviceRequestId: requestId,
      amountRupees,
    });
    const paymentRecord = await this.prisma.servicePayment.findFirst({
      where: {
        requestId,
        status: {
          in: [ServicePaymentStatus.PAID, ServicePaymentStatus.RELEASED],
        },
        providerPaymentId: { not: null },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!paymentRecord?.providerPaymentId) {
      logStep('no_refundable_payment', { serviceRequestId: requestId });
      return null;
    }

    logStep('create_provider_refund', {
      serviceRequestId: requestId,
      providerPaymentId: paymentRecord.providerPaymentId,
    });
    try {
      const refund = await runExternalCall(
        {
          provider: 'razorpay',
          operation: 'payments.refund',
          logger: this.logger,
          context: ServiceRequestsService.name,
          meta: { serviceRequestId: requestId },
        },
        () =>
          this.razorpay.payments.refund(paymentRecord.providerPaymentId!, {
            ...(amountRupees !== undefined && {
              amount: Math.round(amountRupees * 100),
            }),
            notes: { requestId },
          }),
        (created) => ({
          refundId: created.id,
          amount: created.amount,
          status: created.status,
        }),
      );

      logStep('mark_payment_refunded', {
        serviceRequestId: requestId,
        refundId: refund.id,
      });
      await this.markPaymentRefunded(
        paymentRecord.providerPaymentId,
        refund.id,
        Number(refund.amount) || undefined,
      );

      logSuccess(
        'Booking payment refunded',
        {
          serviceRequestId: requestId,
          refundId: refund.id,
          amount: Number(refund.amount) / 100,
        },
        'info',
      );

      return { id: refund.id, amount: Number(refund.amount) / 100 };
    } catch (error) {
      // Keep the public error contract while preserving the provider cause.
      const wrapped = new BadRequestException(
        'The refund could not be completed. Please contact support.',
      );
      (wrapped as { cause?: unknown }).cause = error;
      throw wrapped;
    }
  }

  private async markPaymentPaid(
    orderId: string,
    providerPaymentId?: string,
    method?: string,
    signature?: string,
  ) {
    const paymentRecord = await this.prisma.servicePayment.findUnique({
      where: { orderId },
    });

    if (!paymentRecord) {
      this.logger.warn(`Webhook received for unknown payment order ${orderId}`);
      return null;
    }

    if (
      paymentRecord.status === ServicePaymentStatus.PAID ||
      paymentRecord.status === ServicePaymentStatus.RELEASED
    ) {
      return paymentRecord;
    }

    if (paymentRecord.status === ServicePaymentStatus.REFUNDED) {
      this.logger.warn(`Ignoring payment for refunded order ${orderId}`);
      return paymentRecord;
    }

    const request = await this.prisma.serviceRequest.findUnique({
      where: { id: paymentRecord.requestId },
    });
    if (!request) {
      return null;
    }

    const providerId =
      providerPaymentId ?? paymentRecord.providerPaymentId ?? undefined;
    const paidAt = new Date();

    const claimed = await this.prisma.$transaction(async (tx) => {
      // Conditional update makes simultaneous verify + webhook callbacks
      // idempotent: only the first caller may mark this order paid.
      const updated = await tx.servicePayment.updateMany({
        where: {
          id: paymentRecord.id,
          status: {
            in: [
              ServicePaymentStatus.CREATED,
              ServicePaymentStatus.FAILED,
              ServicePaymentStatus.CANCELLED,
            ],
          },
        },
        data: {
          status: ServicePaymentStatus.PAID,
          providerPaymentId: providerId,
          providerSignature: signature ?? paymentRecord.providerSignature,
          method: method ?? paymentRecord.method,
          failureReason: null,
        },
      });

      if (updated.count === 0) {
        return false;
      }

      // Re-read inside the transaction so the appended history is based on the
      // committed state, not on a value read before the transaction started.
      const currentRequest = await tx.serviceRequest.findUnique({
        where: { id: paymentRecord.requestId },
      });
      if (!currentRequest) {
        throw new BadRequestException('Service request not found');
      }

      // Guard against marking the same booking paid twice across two orders.
      const reqUpdated = await tx.serviceRequest.updateMany({
        where: {
          id: paymentRecord.requestId,
          paymentStatus: { not: PaymentStatus.PAID },
        },
        data: {
          paymentStatus: PaymentStatus.PAID,
          paymentMethod: 'ONLINE',
          paidAt,
          paymentReference: providerId ?? paymentRecord.orderId,
          statusHistory: this.addStatusHistory(
            currentRequest.statusHistory as any[],
            'PAYMENT_RECEIVED',
            `Paid online via Razorpay${providerId ? ` (${providerId})` : ''}`,
          ),
        },
      });

      if (reqUpdated.count === 0) {
        throw new BadRequestException('This booking is already marked as paid');
      }

      return true;
    });

    if (!claimed) {
      return this.prisma.servicePayment.findUnique({
        where: { id: paymentRecord.id },
      });
    }

    const updatedPayment = await this.prisma.servicePayment.findUniqueOrThrow({
      where: { id: paymentRecord.id },
    });

    if (request.workerId) {
      await this.notifications.notify({
        userId: request.workerId,
        type: NotificationType.SYSTEM,
        title: 'Payment received',
        message: `The customer paid ₹${
          paymentRecord.amount / 100
        } online for "${request.title}".`,
        data: {
          requestId: request.id,
          paymentReference: providerId,
        },
      });
    }

    this.logger.log(
      `Online payment recorded for request ${request.requestNumber} (order ${orderId})`,
    );

    return updatedPayment;
  }

  private async markPaymentRefunded(
    providerPaymentId: string,
    refundId?: string,
    refundAmount?: number,
  ) {
    const existingPayment = await this.prisma.servicePayment.findFirst({
      where: { providerPaymentId },
      select: { id: true },
    });
    if (!existingPayment) {
      this.logger.warn(
        `Refund received for unknown payment ${providerPaymentId}`,
      );
      return null;
    }

    // The ledger row and the booking history must move together, and provider
    // webhooks retry: a refund id that was already recorded must never be
    // counted twice. The optimistic guard on `updatedAt` also makes two
    // concurrent refund callbacks resolve to a single ledger update.
    const outcome = await this.prisma.$transaction(async (tx) => {
      const paymentRecord = await tx.servicePayment.findUnique({
        where: { id: existingPayment.id },
      });
      if (!paymentRecord) {
        return { payment: null, request: null };
      }

      if (paymentRecord.status === ServicePaymentStatus.REFUNDED) {
        return { payment: paymentRecord, request: null };
      }

      const metadata =
        paymentRecord.metadata &&
        typeof paymentRecord.metadata === 'object' &&
        !Array.isArray(paymentRecord.metadata)
          ? (paymentRecord.metadata as Record<string, unknown>)
          : {};
      const recordedRefunds = Array.isArray(metadata.refunds)
        ? (metadata.refunds as Array<{ id?: string | null }>)
        : [];

      if (refundId && recordedRefunds.some((entry) => entry?.id === refundId)) {
        return { payment: paymentRecord, request: null };
      }

      const request = await tx.serviceRequest.findUnique({
        where: { id: paymentRecord.requestId },
      });
      if (!request) {
        return { payment: null, request: null };
      }

      const refundedNow = refundAmount ?? paymentRecord.amount;
      const totalRefunded = (paymentRecord.refundAmount ?? 0) + refundedNow;
      const isFullRefund = totalRefunded >= paymentRecord.amount;
      const refundedAt = new Date();

      const claimed = await tx.servicePayment.updateMany({
        where: {
          id: paymentRecord.id,
          updatedAt: paymentRecord.updatedAt,
          status: { not: ServicePaymentStatus.REFUNDED },
        },
        data: {
          status: isFullRefund
            ? ServicePaymentStatus.REFUNDED
            : paymentRecord.status,
          refundId: refundId ?? paymentRecord.refundId,
          refundAmount: Math.min(paymentRecord.amount, totalRefunded),
          refundedAt,
          metadata: {
            ...metadata,
            refunds: [
              ...recordedRefunds,
              {
                id: refundId ?? null,
                amount: refundedNow,
                at: refundedAt.toISOString(),
              },
            ],
          } as Prisma.InputJsonValue,
        },
      });
      if (claimed.count === 0) {
        return {
          payment: await tx.servicePayment.findUniqueOrThrow({
            where: { id: paymentRecord.id },
          }),
          request: null,
        };
      }

      await tx.serviceRequest.update({
        where: { id: request.id },
        data: {
          ...(isFullRefund
            ? {
                paymentStatus: PaymentStatus.UNPAID,
                paidAt: null,
                paymentReference: null,
              }
            : {}),
          statusHistory: this.addStatusHistory(
            request.statusHistory as any[],
            'PAYMENT_REFUNDED',
            `Online payment refunded${
              refundAmount ? ` (₹${(refundAmount / 100).toFixed(0)})` : ''
            }${refundId ? ` (${refundId})` : ''}`,
          ),
        },
      });

      return {
        payment: await tx.servicePayment.findUniqueOrThrow({
          where: { id: paymentRecord.id },
        }),
        request,
      };
    });

    if (outcome?.request?.workerId) {
      await this.notifications.notify({
        userId: outcome.request.workerId,
        type: NotificationType.SYSTEM,
        title: 'Payment refunded',
        message: `The online payment for "${outcome.request.title}" was refunded to the customer.`,
        data: { requestId: outcome.request.id },
      });
    }

    return outcome?.payment ?? null;
  }

  /**
   * Release a captured payment to the worker after the customer confirms the
   * job. This is a ledger release; actual bank settlement is performed by the
   * configured Razorpay Route account.
   */
  @Trace('Releasing the payment to the worker')
  async settleBookingPayment(requestId: string) {
    const paymentRecord = await this.prisma.servicePayment.findFirst({
      where: { requestId, status: ServicePaymentStatus.PAID },
      orderBy: { createdAt: 'desc' },
    });
    if (!paymentRecord) {
      return null;
    }

    const routeAccountId = this.config.get<string>(
      ENV.RAZORPAY_ROUTE_ACCOUNT_ID,
    );
    if (!routeAccountId && this.config.get(ENV.NODE_ENV) === 'production') {
      throw new BadRequestException(
        'Razorpay Route is not configured for settlement',
      );
    }

    // Route transfers are created only after customer confirmation. The
    // payment remains in the platform account until this point.
    if (routeAccountId && paymentRecord.providerPaymentId) {
      const transfer = await (this.razorpay.payments as any).transfer(
        paymentRecord.providerPaymentId,
        {
          transfers: [
            {
              account: routeAccountId,
              amount: paymentRecord.amount,
              currency: paymentRecord.currency,
              on_hold: 0,
              notes: { requestId },
            },
          ],
        },
      );

      const metadata =
        paymentRecord.metadata &&
        typeof paymentRecord.metadata === 'object' &&
        !Array.isArray(paymentRecord.metadata)
          ? (paymentRecord.metadata as Record<string, unknown>)
          : {};

      // Only a still-PAID row may be released, so a concurrent refund or a
      // duplicate confirmation cannot overwrite the payment status.
      const released = await this.prisma.servicePayment.updateMany({
        where: {
          id: paymentRecord.id,
          status: ServicePaymentStatus.PAID,
        },
        data: {
          status: ServicePaymentStatus.RELEASED,
          releasedAt: new Date(),
          metadata: {
            ...metadata,
            routeTransferId: transfer?.items?.[0]?.id ?? transfer?.id ?? null,
          } as Prisma.InputJsonValue,
        },
      });
      if (released.count === 0) {
        this.logger.warn(
          `Settlement was not recorded for payment ${paymentRecord.id}: it is no longer PAID`,
        );
      }

      return this.prisma.servicePayment.findUnique({
        where: { id: paymentRecord.id },
      });
    }

    const released = await this.prisma.servicePayment.updateMany({
      where: { id: paymentRecord.id, status: ServicePaymentStatus.PAID },
      data: {
        status: ServicePaymentStatus.RELEASED,
        releasedAt: new Date(),
      },
    });
    if (released.count === 0) {
      this.logger.warn(
        `Settlement was not recorded for payment ${paymentRecord.id}: it is no longer PAID`,
      );
    }

    return this.prisma.servicePayment.findUnique({
      where: { id: paymentRecord.id },
    });
  }

  /**
   * SOS remains available independently from OTP verification mode. It creates
   * a durable incident record and notifies every currently active admin.
   */
  @Trace('Creating an SOS incident and alerting the admins')
  async createSosIncident(requestId: string, userId: string, dto: SosAlertDto) {
    const request = await this.prisma.serviceRequest.findUnique({
      where: { id: requestId },
      include: { worker: { select: { firstName: true, lastName: true } } },
    });
    if (!request) throw new NotFoundException('Service request not found');
    if (request.userId !== userId && request.workerId !== userId) {
      throw new ForbiddenException('You are not a participant in this booking');
    }
    if (request.status !== ServiceRequestStatus.IN_PROGRESS) {
      throw new BadRequestException(
        'SOS is available only while a service is active',
      );
    }

    // Avoid flooding support with duplicate taps for the same active booking.
    const recentIncident = await this.prisma.serviceSafetyIncident.findFirst({
      where: {
        serviceRequestId: request.id,
        reportedByUserId: userId,
        status: { in: ['OPEN', 'ACKNOWLEDGED'] },
        createdAt: { gte: new Date(Date.now() - 5 * 60 * 1000) },
      },
    });
    if (recentIncident) {
      return {
        id: recentIncident.id,
        status: recentIncident.status,
        createdAt: recentIncident.createdAt,
        location: {
          latitude: recentIncident.latitude,
          longitude: recentIncident.longitude,
          address: recentIncident.locationAddress,
        },
        emergencyNumber: '112',
        alreadyOpen: true,
      };
    }

    const incident = await this.prisma.serviceSafetyIncident.create({
      data: {
        serviceRequestId: request.id,
        reportedByUserId: userId,
        latitude: dto.latitude,
        longitude: dto.longitude,
        locationAccuracy: dto.accuracy,
        locationAddress: dto.address,
        message: dto.message,
        actions: [
          {
            action: 'CREATED',
            timestamp: new Date().toISOString(),
            note:
              userId === request.userId
                ? 'Customer triggered SOS'
                : 'Professional triggered SOS',
          },
        ],
      },
    });

    const admins = await this.prisma.user.findMany({
      where: { role: UserRole.ADMIN, isActive: true, isBlocked: false },
      select: { id: true },
    });
    if (admins.length === 0) {
      this.logger.error(
        `SOS incident ${incident.id} has no active admin to notify. Immediate manual monitoring is required.`,
      );
    }
    await Promise.all(
      admins.map((admin) =>
        this.notifications.notify({
          userId: admin.id,
          type: NotificationType.SYSTEM,
          title: `SOS alert · ${request.requestNumber}`,
          message: `A participant requested emergency assistance during "${request.title}". Call emergency services (112) directly when required.`,
          data: {
            incidentId: incident.id,
            requestId: request.id,
            requestNumber: request.requestNumber,
            latitude: dto.latitude,
            longitude: dto.longitude,
            locationAddress: dto.address,
          },
        }),
      ),
    );

    this.logger.warn(
      `SOS incident ${incident.id} created for request ${request.requestNumber} by ${userId}`,
    );

    return {
      id: incident.id,
      status: incident.status,
      createdAt: incident.createdAt,
      location: {
        latitude: incident.latitude,
        longitude: incident.longitude,
        address: incident.locationAddress,
      },
      emergencyNumber: '112',
    };
  }

  @Trace('Listing the safety incidents for the admin')
  async listSafetyIncidents(
    page = 1,
    limit = 20,
    status?: string,
    search?: string,
  ) {
    const safePage = Number.isFinite(page) ? Math.max(1, Math.floor(page)) : 1;
    const safeLimit = Number.isFinite(limit)
      ? Math.min(100, Math.max(1, Math.floor(limit)))
      : 20;
    const normalizedSearch = search?.trim();
    const where: Prisma.ServiceSafetyIncidentWhereInput = {};
    if (status && ['OPEN', 'ACKNOWLEDGED', 'RESOLVED'].includes(status)) {
      where.status = status;
    }
    if (normalizedSearch) {
      where.OR = [
        { message: { contains: normalizedSearch, mode: 'insensitive' } },
        {
          locationAddress: { contains: normalizedSearch, mode: 'insensitive' },
        },
        {
          serviceRequest: {
            is: {
              OR: [
                {
                  requestNumber: {
                    contains: normalizedSearch,
                    mode: 'insensitive',
                  },
                },
                { title: { contains: normalizedSearch, mode: 'insensitive' } },
                {
                  user: {
                    firstName: {
                      contains: normalizedSearch,
                      mode: 'insensitive',
                    },
                  },
                },
                {
                  user: {
                    lastName: {
                      contains: normalizedSearch,
                      mode: 'insensitive',
                    },
                  },
                },
                {
                  user: {
                    phone: { contains: normalizedSearch, mode: 'insensitive' },
                  },
                },
                {
                  worker: {
                    is: {
                      firstName: {
                        contains: normalizedSearch,
                        mode: 'insensitive',
                      },
                    },
                  },
                },
                {
                  worker: {
                    is: {
                      lastName: {
                        contains: normalizedSearch,
                        mode: 'insensitive',
                      },
                    },
                  },
                },
                {
                  worker: {
                    is: {
                      phone: {
                        contains: normalizedSearch,
                        mode: 'insensitive',
                      },
                    },
                  },
                },
              ],
            },
          },
        },
        {
          reportedBy: {
            firstName: { contains: normalizedSearch, mode: 'insensitive' },
          },
        },
        {
          reportedBy: {
            lastName: { contains: normalizedSearch, mode: 'insensitive' },
          },
        },
        {
          reportedBy: {
            phone: { contains: normalizedSearch, mode: 'insensitive' },
          },
        },
      ];
    }

    const [incidents, total] = await Promise.all([
      this.prisma.serviceSafetyIncident.findMany({
        where,
        orderBy: [{ status: 'asc' }, { createdAt: 'asc' }],
        skip: (safePage - 1) * safeLimit,
        take: safeLimit,
        include: {
          serviceRequest: {
            select: {
              id: true,
              requestNumber: true,
              title: true,
              status: true,
              user: {
                select: {
                  id: true,
                  firstName: true,
                  lastName: true,
                  phone: true,
                },
              },
              worker: {
                select: {
                  id: true,
                  firstName: true,
                  lastName: true,
                  phone: true,
                },
              },
            },
          },
          reportedBy: {
            select: { id: true, firstName: true, lastName: true, phone: true },
          },
        },
      }),
      this.prisma.serviceSafetyIncident.count({ where }),
    ]);
    return {
      success: true,
      ...createPaginatedResponse(incidents, safePage, safeLimit, total),
    };
  }

  @Trace('Acknowledging or resolving a safety incident')
  async updateSafetyIncident(
    incidentId: string,
    adminId: string,
    dto: SafetyIncidentActionDto,
  ) {
    const incident = await this.prisma.serviceSafetyIncident.findUnique({
      where: { id: incidentId },
    });
    if (!incident) throw new NotFoundException('Safety incident not found');
    if (incident.status === 'RESOLVED') {
      throw new BadRequestException('This safety incident is already resolved');
    }

    const now = new Date();
    const actions = Array.isArray(incident.actions)
      ? (incident.actions as any[])
      : [];
    actions.push({
      action: dto.action,
      timestamp: now.toISOString(),
      performedById: adminId,
      note: dto.note,
    });
    const updated = await this.prisma.serviceSafetyIncident.update({
      where: { id: incidentId },
      data: {
        status: dto.action === 'RESOLVE' ? 'RESOLVED' : 'ACKNOWLEDGED',
        actions,
        ...(dto.action === 'ACKNOWLEDGE' && {
          acknowledgedById: adminId,
          acknowledgedAt: now,
        }),
        ...(dto.action === 'RESOLVE' && {
          resolvedById: adminId,
          resolvedAt: now,
        }),
      },
    });
    return { success: true, data: updated };
  }

  /**
   * Cancel request (by user or worker)
   */
  @Trace('Cancelling a service request')
  async cancelRequest(
    requestId: string,
    userId: string,
    userRole: UserRole,
    dto: CancelRequestDto,
  ) {
    const request = await this.prisma.serviceRequest.findUnique({
      where: { id: requestId },
    });

    if (!request) {
      throw new NotFoundException('Service request not found');
    }

    // Check access
    const isUser = request.userId === userId;
    const isWorker = request.workerId === userId;
    const isAdmin = userRole === UserRole.ADMIN;

    if (!isUser && !isWorker && !isAdmin) {
      throw new ForbiddenException('You cannot cancel this request');
    }

    this.validateStatusTransition(
      request.status,
      ServiceRequestStatus.CANCELLED,
    );

    const cancelledBy = isUser ? 'USER' : isWorker ? 'WORKER' : 'ADMIN';

    // Policy: free while pending/accepted; a customer cancelling once work has
    // started owes a share of the quoted price (recorded, not yet collected).
    const cancellationFee =
      isUser &&
      request.status === ServiceRequestStatus.IN_PROGRESS &&
      request.estimatedPrice
        ? Number(
            (
              Number(request.estimatedPrice) * LATE_CANCELLATION_FEE_RATE
            ).toFixed(2),
          )
        : null;

    // Cancel the booking and update the worker's counters in one transaction so
    // a failed counter update cannot leave a half-cancelled booking behind.
    const claimed = await this.prisma.$transaction(async (tx) => {
      const result = await tx.serviceRequest.updateMany({
        where: {
          id: requestId,
          deletedAt: null,
          status: request.status,
        },
        data: {
          status: ServiceRequestStatus.CANCELLED,
          cancelledAt: new Date(),
          cancellationReason: dto.reason,
          cancelledBy,
          ...(cancellationFee !== null && { cancellationFee }),
          statusHistory: this.addStatusHistory(
            request.statusHistory as any[],
            'CANCELLED',
            `Cancelled by ${cancelledBy.toLowerCase()}: ${dto.reason}`,
          ),
        },
      });
      if (result.count === 0) return false;

      // Only increment worker's cancelled job counter when the worker cancels.
      if (request.workerId && cancelledBy === 'WORKER') {
        await tx.workerProfile.update({
          where: { userId: request.workerId },
          data: {
            cancelledJobs: { increment: 1 },
            totalJobs: { increment: 1 },
          },
        });
      }
      return true;
    });
    if (!claimed) {
      throw new BadRequestException('This request can no longer be cancelled');
    }
    const updated = { status: ServiceRequestStatus.CANCELLED };

    // Refund a captured online payment (net of any applicable late cancellation fee).
    let refund: { id: string; amount: number } | null = null;
    let refundError: string | null = null;
    if (
      request.paymentStatus === PaymentStatus.PAID &&
      request.paymentMethod === 'ONLINE'
    ) {
      try {
        let refundRupees: number | undefined;
        if (cancellationFee !== null && cancellationFee > 0) {
          const paidPayment = await this.prisma.servicePayment.findFirst({
            where: {
              requestId,
              status: {
                in: [ServicePaymentStatus.PAID, ServicePaymentStatus.RELEASED],
              },
            },
            orderBy: { createdAt: 'desc' },
            select: { amount: true },
          });
          if (paidPayment) {
            const paidRupees = paidPayment.amount / 100;
            refundRupees = Math.max(
              0,
              Number((paidRupees - cancellationFee).toFixed(2)),
            );
          }
        }
        if (refundRupees === undefined || refundRupees > 0) {
          refund = await this.refundBookingPayment(requestId, refundRupees);
        }
      } catch (error) {
        refundError =
          error instanceof Error
            ? error.message
            : 'The refund could not be processed';
        this.logger.error(
          `Cancellation refund failed for request ${request.requestNumber}`,
          refundError,
        );
      }
    }

    // Tell the other side about the cancellation.
    const counterpartId = isUser ? request.workerId : request.userId;
    if (counterpartId) {
      await this.notifications.notify({
        userId: counterpartId,
        type: NotificationType.SYSTEM,
        title: 'Request cancelled',
        message: `"${request.title}" was cancelled: ${dto.reason}${
          cancellationFee !== null
            ? ` A cancellation fee of ₹${cancellationFee} applies.`
            : ''
        }${refund ? ` ₹${refund.amount} was refunded to the customer.` : ''}${
          refundError ? ' The refund is pending support review.' : ''
        }`,
        data: { requestId: request.id },
      });
    }

    this.logger.log(
      `Request ${request.requestNumber} cancelled by ${cancelledBy}` +
        `${cancellationFee !== null ? ` (fee ₹${cancellationFee})` : ''}: ${
          dto.reason
        }`,
    );

    return {
      success: true,
      status: updated.status,
      cancellationFee,
      refund,
      refundError,
    };
  }

  // ============================================
  // HELPERS
  // ============================================
  // Transparent Digital Estimates
  // ============================================

  /**
   * Create the initial estimate for a service request when a worker provides a quote
   */
  async createEstimate(requestId: string, dto: EstimateDto, workerId: string) {
    const existing = await this.prisma.serviceRequest.findUnique({
      where: { id: requestId },
      select: {
        id: true,
        workerId: true,
        userId: true,
        status: true,
        title: true,
        estimatedPrice: true,
      },
    });
    if (!existing) {
      throw new NotFoundException('Service request not found');
    }
    if (existing.workerId !== workerId) {
      throw new ForbiddenException(
        'Only the assigned worker can provide an estimate',
      );
    }
    if (
      existing.status !== ServiceRequestStatus.ACCEPTED &&
      existing.status !== ServiceRequestStatus.IN_PROGRESS
    ) {
      throw new BadRequestException(
        'Estimates can only be updated on accepted or active bookings',
      );
    }

    const labour = dto.labourCharges ?? 0;
    const material = dto.materialCharges ?? 0;
    const visiting = dto.visitingCharges ?? 0;
    const additional = dto.additionalCharges ?? 0;
    const total = labour + material + visiting + additional;

    const updated = await this.prisma.serviceRequest.update({
      where: { id: requestId },
      data: {
        labourCharges: dto.labourCharges ?? 0,
        materialCharges: dto.materialCharges ?? 0,
        visitingCharges: dto.visitingCharges ?? 0,
        additionalCharges: dto.additionalCharges ?? 0,
        warrantyMonths: dto.warrantyMonths ?? 0,
        estimatedPrice: total > 0 ? total : existing.estimatedPrice,
        estimateApprovedByWorker: true,
        estimateApprovedByCustomer: false,
      },
      include: {
        profession: true,
        user: { select: { firstName: true, lastName: true } },
        worker: { select: { firstName: true, lastName: true } },
      },
    });

    // Notify the customer that the worker has provided an estimate
    await this.notifications
      .notify({
        userId: updated.userId,
        type: NotificationType.SYSTEM,
        title: 'New digital estimate ready',
        message: `Estimate for "${
          updated.title
        }": ₹${total} (Labour ₹${labour}, Material ₹${material}, Visiting ₹${visiting}${
          additional ? `, Additional ₹${additional}` : ''
        })${
          dto.warrantyMonths ? ` · ${dto.warrantyMonths} mo warranty` : ''
        }. Please review and approve.`,
        data: { requestId, action: 'review-estimate' },
      })
      .catch(() => undefined);

    this.logger.log(
      `Estimate created for request ${requestId} by worker ${workerId}`,
    );

    return this.mapToDetail(updated, workerId);
  }

  /**
   * Approve the estimate by the customer
   */
  async approveEstimateByCustomer(requestId: string, customerId: string) {
    const existing = await this.prisma.serviceRequest.findUnique({
      where: { id: requestId },
      select: { id: true, userId: true, workerId: true, status: true },
    });
    if (!existing) {
      throw new NotFoundException('Service request not found');
    }
    if (existing.userId !== customerId) {
      throw new ForbiddenException(
        'Only the customer can approve this estimate',
      );
    }

    const updated = await this.prisma.serviceRequest.update({
      where: { id: requestId },
      data: {
        estimateApprovedByCustomer: true,
        priceConfirmedAt: new Date(),
      },
      include: {
        profession: true,
        user: { select: { firstName: true, lastName: true } },
        worker: { select: { firstName: true, lastName: true } },
      },
    });

    // Notify the worker that the customer has approved the estimate
    if (updated.workerId) {
      await this.notifications
        .notify({
          userId: updated.workerId,
          type: NotificationType.SYSTEM,
          title: 'Estimate approved by customer',
          message: `The customer has digitally approved the estimate for "${updated.title}".`,
          data: { requestId, action: 'estimate-approved' },
        })
        .catch(() => undefined);
    }

    this.logger.log(`Estimate approved by customer for request ${requestId}`);

    return this.mapToDetail(updated, customerId);
  }

  /**
   * Approve the estimate by the worker (re-approval or confirmation)
   */
  async approveEstimateByWorker(requestId: string, workerId: string) {
    const existing = await this.prisma.serviceRequest.findUnique({
      where: { id: requestId },
      select: { id: true, workerId: true },
    });
    if (!existing) {
      throw new NotFoundException('Service request not found');
    }
    if (existing.workerId !== workerId) {
      throw new ForbiddenException(
        'Only the assigned worker can approve this estimate',
      );
    }

    const updated = await this.prisma.serviceRequest.update({
      where: { id: requestId },
      data: {
        estimateApprovedByWorker: true,
      },
      include: {
        profession: true,
        user: { select: { firstName: true, lastName: true } },
        worker: { select: { firstName: true, lastName: true } },
      },
    });

    this.logger.log(`Estimate approved by worker for request ${requestId}`);

    return this.mapToDetail(updated, workerId);
  }
  // ============================================

  /**
   * Amount for an online booking payment, in rupees. Uses the agreed quote
   * first so the customer never pays more than the worker asked for.
   */
  private async resolvePaymentAmount(
    request: {
      estimatedPrice: unknown;
      finalPrice: unknown;
      workerId: string | null;
    },
    durationHours: number,
  ): Promise<number> {
    const quoted = request.estimatedPrice ?? request.finalPrice;
    if (quoted !== null && quoted !== undefined && Number(quoted) > 0) {
      return Number(quoted);
    }

    if (!request.workerId) {
      throw new BadRequestException(
        'This request has no professional yet, so there is no amount to pay.',
      );
    }

    const profile = await this.prisma.workerProfile.findUnique({
      where: { userId: request.workerId },
      select: { hourlyRate: true },
    });
    const rate = profile?.hourlyRate ? Number(profile.hourlyRate) : 0;
    const hours = Math.min(24, Math.max(1, Math.floor(durationHours || 1)));
    const amount = Math.round(rate * hours);

    if (amount < 1) {
      throw new BadRequestException(
        'The professional has not set an hourly rate. Pay after the worker quotes a price.',
      );
    }

    return amount;
  }

  private async generateRequestNumber(): Promise<string> {
    const year = new Date().getFullYear();
    const stamp = Date.now().toString(36).toUpperCase();
    const suffix = randomBytes(2).toString('hex').toUpperCase();
    return `SR-${year}-${stamp}${suffix}`;
  }

  private async getRequestForWorkerAction(requestId: string, workerId: string) {
    const request = await this.prisma.serviceRequest.findFirst({
      where: { id: requestId, deletedAt: null },
    });

    if (!request) {
      throw new NotFoundException('Service request not found');
    }

    // For accepting, worker might not be assigned yet
    if (request.workerId && request.workerId !== workerId) {
      throw new ForbiddenException('This request is not assigned to you');
    }

    return request;
  }

  private validateStatusTransition(
    current: ServiceRequestStatus,
    next: ServiceRequestStatus,
  ) {
    const validTransitions = this.STATUS_TRANSITIONS[current];

    if (!validTransitions.includes(next)) {
      throw new BadRequestException(
        `Cannot transition from ${current} to ${next}. Valid transitions: ${
          validTransitions.join(', ') || 'none'
        }`,
      );
    }
  }

  private addStatusHistory(
    history: any[],
    status: string,
    note: string,
  ): any[] {
    return [
      ...(history || []),
      {
        status,
        timestamp: new Date().toISOString(),
        note,
      },
    ];
  }

  private generateOtp(): string {
    return String(randomInt(0, 10_000)).padStart(4, '0');
  }

  private encryptionKey(): Buffer {
    const secret =
      this.config.get<string>(ENV.JWT_SECRET_KEY) ??
      process.env[ENV.JWT_SECRET_KEY];
    if (!secret || secret.length < 32) {
      throw new BadRequestException(
        'Service OTP encryption key is not properly configured',
      );
    }
    return createHash('sha256').update(secret).digest();
  }

  private encryptOtp(otp: string): string {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.encryptionKey(), iv);
    const encrypted = Buffer.concat([
      cipher.update(otp, 'utf8'),
      cipher.final(),
    ]);
    return `${iv.toString('base64url')}.${cipher
      .getAuthTag()
      .toString('base64url')}.${encrypted.toString('base64url')}`;
  }

  private decryptOtp(value: string | null): string | undefined {
    if (!value) return undefined;
    const [ivText, tagText, encryptedText] = value.split('.');
    if (!ivText || !tagText || !encryptedText) return undefined;
    const decipher = createDecipheriv(
      'aes-256-gcm',
      this.encryptionKey(),
      Buffer.from(ivText, 'base64url'),
    );
    decipher.setAuthTag(Buffer.from(tagText, 'base64url'));
    return Buffer.concat([
      decipher.update(Buffer.from(encryptedText, 'base64url')),
      decipher.final(),
    ]).toString('utf8');
  }

  private async verifyServiceOtp(
    requestId: string,
    entered: string | undefined,
    encrypted: string | null,
    stage: 'check-in' | 'check-out',
  ) {
    if (!entered)
      throw new BadRequestException(`Customer ${stage} OTP is required`);
    const expected = this.decryptOtp(encrypted);
    if (!expected || entered !== expected) {
      const updated = await this.prisma.serviceRequest.updateMany({
        where: {
          id: requestId,
          ...(stage === 'check-in'
            ? { checkInOtpAttempts: { lt: 5 } }
            : { checkOutOtpAttempts: { lt: 5 } }),
        },
        data:
          stage === 'check-in'
            ? { checkInOtpAttempts: { increment: 1 } }
            : { checkOutOtpAttempts: { increment: 1 } },
      });
      if (updated.count === 0) {
        throw new BadRequestException(
          `Too many incorrect ${stage} codes. Contact the customer or support.`,
        );
      }
      throw new BadRequestException(`Incorrect customer ${stage} OTP`);
    }

    // Even if the correct OTP is entered, refuse if already locked out (>= 5 attempts).
    const allowed = await this.prisma.serviceRequest.count({
      where: {
        id: requestId,
        ...(stage === 'check-in'
          ? { checkInOtpAttempts: { lt: 5 } }
          : { checkOutOtpAttempts: { lt: 5 } }),
      },
    });
    if (allowed === 0) {
      throw new BadRequestException(
        `Too many incorrect ${stage} codes. Contact the customer or support.`,
      );
    }
  }

  private mapToListItem(
    request: any,
    viewerUserId?: string,
  ): ServiceRequestListItem {
    const isCustomer = viewerUserId === request.userId;
    const isActive = [
      ServiceRequestStatus.ACCEPTED,
      ServiceRequestStatus.IN_PROGRESS,
    ].includes(request.status);
    return {
      id: request.id,
      requestNumber: request.requestNumber,
      title: request.title,
      description: request.description,
      status: request.status,
      urgency: request.urgency,
      profession: {
        id: request.profession.id,
        name: request.profession.name,
        slug: request.profession.slug,
      },
      user: request.user
        ? {
            id: request.user.id,
            firstName: request.user.firstName,
            lastName: request.user.lastName,
            avatarUrl: request.user.avatarUrl ?? undefined,
            // Share contact details only after the worker accepts the request.
            phone: isActive ? request.user.phone : undefined,
          }
        : undefined,
      worker: request.worker
        ? {
            id: request.worker.id,
            firstName: request.worker.firstName,
            lastName: request.worker.lastName,
            phone: isActive ? request.worker.phone : undefined,
            professions: request.worker.workerProfile?.professions?.map(
              (entry: any) => ({
                name: entry.profession?.name,
                isPrimary: entry.isPrimary,
              }),
            ),
          }
        : undefined,
      estimatedPrice: request.estimatedPrice
        ? parseFloat(request.estimatedPrice)
        : undefined,
      finalPrice:
        request.finalPrice != null ? parseFloat(request.finalPrice) : undefined,
      priceConfirmedAt: request.priceConfirmedAt,
      paymentStatus: request.paymentStatus,
      paymentMethod: request.paymentMethod,
      paidAt: request.paidAt,
      paymentReference: request.paymentReference,
      preferredDate: request.preferredDate,
      preferredTimeSlot: request.preferredTimeSlot,
      // Pending leads show the job summary but not the customer's exact address.
      serviceAddress:
        isCustomer || isActive ? request.serviceAddress : undefined,
      serviceLatitude:
        isCustomer || isActive ? request.serviceLatitude : undefined,
      serviceLongitude:
        isCustomer || isActive ? request.serviceLongitude : undefined,
      createdAt: request.createdAt,
      acceptedAt: request.acceptedAt,
      enRouteAt: request.enRouteAt,
      etaMinutes: request.etaMinutes,
      estimatedArrivalAt: request.estimatedArrivalAt,
      workerLatitude: request.workerLatitude,
      workerLongitude: request.workerLongitude,
      workerLocationUpdatedAt: request.workerLocationUpdatedAt,
      workerIdentity: request.workerIdentity,
      vehicleDetails: request.vehicleDetails,
      arrivalNotifiedAt: request.arrivalNotifiedAt,
      trackingSharedWith: request.trackingSharedWith ?? [],
      sitePhotos: request.sitePhotos ?? [],
      // Completion evidence is visible only to the customer and the worker
      // assigned to this booking. Other workers browsing a lead never receive
      // private job photos.
      completionPhotos:
        Boolean(viewerUserId) &&
        (isCustomer || request.workerId === viewerUserId)
          ? request.completionPhotos ?? []
          : [],
      labourCharges:
        request.labourCharges != null
          ? parseFloat(request.labourCharges)
          : undefined,
      materialCharges:
        request.materialCharges != null
          ? parseFloat(request.materialCharges)
          : undefined,
      visitingCharges:
        request.visitingCharges != null
          ? parseFloat(request.visitingCharges)
          : undefined,
      additionalCharges:
        request.additionalCharges != null
          ? parseFloat(request.additionalCharges)
          : undefined,
      warrantyMonths: request.warrantyMonths ?? undefined,
      estimateApprovedByWorker: request.estimateApprovedByWorker ?? false,
      estimateApprovedByCustomer: request.estimateApprovedByCustomer ?? false,
      startedAt: request.startedAt,
      completedAt: request.completedAt,
      statusHistory: request.statusHistory,
      responseTimedOut:
        Array.isArray(request.statusHistory) &&
        (request.statusHistory as Array<{ reason?: string }>).some(
          (entry) => entry.reason === 'WORKER_RESPONSE_TIMEOUT',
        ),
      verificationMode: request.verificationMode,
      checkInOtp:
        isCustomer && isActive && !request.checkInOtpVerified
          ? this.decryptOtp(request.checkInOtpCiphertext)
          : undefined,
      checkOutOtp:
        isCustomer &&
        request.status === ServiceRequestStatus.IN_PROGRESS &&
        !request.checkOutOtpVerified
          ? this.decryptOtp(request.checkOutOtpCiphertext)
          : undefined,
      checkInOtpVerified: request.checkInOtpVerified,
      checkOutOtpVerified: request.checkOutOtpVerified,
      checkedInAt: request.checkedInAt,
      checkedOutAt: request.checkedOutAt,
      serviceDurationMinutes: request.serviceDurationMinutes,
      sosIncidents: request.safetyIncidents?.map((incident: any) => ({
        id: incident.id,
        status: incident.status,
        createdAt: incident.createdAt,
      })),
      disputes: request.disputes?.map((dispute: any) => ({
        id: dispute.id,
        status: dispute.status,
        reason: dispute.reason,
        createdAt: dispute.createdAt,
      })),
    };
  }

  private mapToDetail(
    request: any,
    viewerUserId?: string,
  ): ServiceRequestDetail {
    const base = this.mapToListItem(request, viewerUserId);
    return {
      ...base,
      description: request.description,
      preferredTimeSlot: request.preferredTimeSlot,
      serviceAddress: base.serviceAddress,
      finalPrice: request.finalPrice
        ? parseFloat(request.finalPrice)
        : undefined,
      statusHistory: request.statusHistory,
      acceptedAt: request.acceptedAt,
      startedAt: request.startedAt,
      completedAt: request.completedAt,
      customerConfirmedAt: request.customerConfirmedAt,
      completionPhotos: request.completionPhotos,
      cancelledAt: request.cancelledAt,
      cancellationReason: request.cancellationReason,
      cancellationFee: request.cancellationFee
        ? parseFloat(request.cancellationFee)
        : undefined,
      paymentStatus: request.paymentStatus,
      paymentMethod: request.paymentMethod,
      paidAt: request.paidAt,
      paymentReference: request.paymentReference,
      review: request.review,
      sosIncidents: request.safetyIncidents?.map((incident: any) => ({
        id: incident.id,
        status: incident.status,
        createdAt: incident.createdAt,
        latitude: incident.latitude,
        longitude: incident.longitude,
        locationAddress: incident.locationAddress,
      })),
    };
  }

  async submitQuote(
    requestId: string,
    workerId: string,
    body: {
      amount: number;
      estimatedHours?: number;
      bidType?: string;
      note?: string;
    },
  ) {
    const amount = Number(body.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new BadRequestException('Quote amount must be greater than zero');
    }
    const estimatedHours = body.estimatedHours
      ? Math.min(24, Math.max(1, Math.round(body.estimatedHours)))
      : 2;
    const bidType = this.normalizeBidType(body.bidType);
    if (!bidType) {
      throw new BadRequestException('Bid type must be FIXED, HOURLY or VISIT');
    }
    const note = body.note?.trim().slice(0, 500) || null;

    const request = await this.prisma.serviceRequest.findUnique({
      where: { id: requestId },
      select: {
        id: true,
        userId: true,
        workerId: true,
        status: true,
        title: true,
      },
    });
    if (!request) {
      throw new NotFoundException('Service request not found');
    }
    if (request.status !== ServiceRequestStatus.PENDING || request.workerId) {
      throw new BadRequestException(
        'This request is no longer open for quotes',
      );
    }

    const quote = await this.prisma.serviceQuote.upsert({
      where: { requestId_workerId: { requestId, workerId } },
      update: { amount, estimatedHours, bidType, note, status: 'PENDING' },
      create: { requestId, workerId, amount, estimatedHours, bidType, note },
    });

    await this.prisma.notification
      .create({
        data: {
          userId: request.userId,
          type: 'REQUEST_ACCEPTED',
          title: 'New quote received',
          message: `A pro quoted ₹${Math.round(amount)} for "${request.title}"`,
          data: { requestId, quoteId: quote.id },
        },
      })
      .catch(() => undefined);

    return {
      ...quote,
      amount: parseFloat(quote.amount.toString()),
    };
  }

  /** Keep the bid type to the three supported values. */
  private normalizeBidType(
    value?: string,
  ): 'FIXED' | 'HOURLY' | 'VISIT' | null {
    const type = (value ?? 'FIXED').toUpperCase();
    return type === 'FIXED' || type === 'HOURLY' || type === 'VISIT'
      ? type
      : null;
  }

  async getQuotes(requestId: string, requesterId: string) {
    const request = await this.prisma.serviceRequest.findUnique({
      where: { id: requestId },
      select: { id: true, userId: true, workerId: true },
    });
    if (!request) {
      throw new NotFoundException('Service request not found');
    }

    const isOwner =
      request.userId === requesterId || request.workerId === requesterId;
    const quotes = await this.prisma.serviceQuote.findMany({
      where: isOwner ? { requestId } : { requestId, workerId: requesterId },
      orderBy: { amount: 'asc' },
      include: {
        worker: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            avatarUrl: true,
            workerProfile: {
              select: {
                id: true,
                averageRating: true,
                totalReviews: true,
                completedJobs: true,
                verificationStatus: true,
              },
            },
          },
        },
      },
    });

    return quotes.map((q) => ({
      id: q.id,
      requestId: q.requestId,
      workerId: q.workerId,
      amount: parseFloat(q.amount.toString()),
      estimatedHours: q.estimatedHours,
      bidType: q.bidType,
      note: q.note,
      status: q.status,
      createdAt: q.createdAt,
      worker: q.worker,
    }));
  }

  /**
   * Customer quote feed: every pro bid and every direct pro quote across the
   * customer's open bookings, in one list. This is what the customer scrolls
   * to compare offers.
   */
  async getQuotesFeed(userId: string) {
    const requests = await this.prisma.serviceRequest.findMany({
      where: {
        userId,
        deletedAt: null,
        status: {
          in: [ServiceRequestStatus.PENDING, ServiceRequestStatus.ACCEPTED],
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: {
        profession: { select: { name: true, slug: true } },
        worker: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            avatarUrl: true,
            workerProfile: {
              select: {
                averageRating: true,
                totalReviews: true,
                completedJobs: true,
                verificationStatus: true,
                hourlyRate: true,
              },
            },
          },
        },
        quotes: {
          where: { status: { in: ['PENDING', 'ACCEPTED'] } },
          orderBy: { amount: 'asc' },
          include: {
            worker: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                avatarUrl: true,
                workerProfile: {
                  select: {
                    averageRating: true,
                    totalReviews: true,
                    completedJobs: true,
                    verificationStatus: true,
                    hourlyRate: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    type FeedWorker = {
      id: string;
      firstName: string;
      lastName: string | null;
      avatarUrl: string | null;
      workerProfile: {
        averageRating: number;
        totalReviews: number;
        completedJobs: number;
        verificationStatus: string;
        hourlyRate: unknown;
      } | null;
    } | null;

    const mapWorker = (worker: FeedWorker) =>
      worker
        ? {
            id: worker.id,
            name:
              `${worker.firstName ?? ''} ${worker.lastName ?? ''}`.trim() ||
              'Professional',
            avatarUrl: worker.avatarUrl ?? null,
            rating: worker.workerProfile?.averageRating ?? 0,
            totalReviews: worker.workerProfile?.totalReviews ?? 0,
            completedJobs: worker.workerProfile?.completedJobs ?? 0,
            verificationStatus:
              worker.workerProfile?.verificationStatus ?? null,
            hourlyRate:
              worker.workerProfile?.hourlyRate != null
                ? Number(worker.workerProfile.hourlyRate)
                : null,
          }
        : null;

    const requestSummary = (request: (typeof requests)[number]) => ({
      requestId: request.id,
      requestNumber: request.requestNumber,
      requestTitle: request.title,
      requestStatus: request.status,
      profession: request.profession?.name ?? null,
      urgency: request.urgency,
      preferredDate: request.preferredDate,
      preferredTimeSlot: request.preferredTimeSlot,
      serviceAddress: request.serviceAddress,
      requestCreatedAt: request.createdAt,
    });

    const items: Array<Record<string, any>> = [];

    for (const request of requests) {
      const pendingBids = request.quotes.filter(
        (quote) => quote.status === 'PENDING',
      );
      const lowestBid = pendingBids.length
        ? Math.min(...pendingBids.map((quote) => Number(quote.amount)))
        : null;

      for (const quote of request.quotes) {
        const amount = Number(quote.amount);
        const isPending = quote.status === 'PENDING';
        items.push({
          id: `quote_${quote.id}`,
          kind: 'BID',
          quoteId: quote.id,
          ...requestSummary(request),
          amount,
          estimatedHours: quote.estimatedHours,
          bidType: quote.bidType ?? 'FIXED',
          note: quote.note,
          quoteStatus: quote.status,
          createdAt: quote.createdAt,
          worker: mapWorker(quote.worker),
          isLowestBid: isPending && lowestBid !== null && amount === lowestBid,
          canAccept:
            isPending &&
            request.status === ServiceRequestStatus.PENDING &&
            !request.workerId,
          canConfirmPrice: false,
        });
      }

      // The pro the customer booked directly also sends a price. Show it in
      // the same feed until the customer confirms it.
      if (
        request.workerId &&
        request.estimatedPrice != null &&
        request.priceConfirmedAt == null
      ) {
        items.push({
          id: `direct_${request.id}`,
          kind: 'DIRECT_QUOTE',
          quoteId: null,
          ...requestSummary(request),
          amount: Number(request.estimatedPrice),
          estimatedHours: null,
          bidType: 'FIXED',
          note: 'Price sent by the professional you booked.',
          quoteStatus: 'PENDING',
          createdAt: request.acceptedAt ?? request.updatedAt,
          worker: mapWorker(request.worker),
          isLowestBid: false,
          canAccept: false,
          canConfirmPrice: true,
        });
      }
    }

    items.sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );

    // An open job with no bid may simply have no pro in range. Check coverage
    // so the customer is told instead of waiting for quotes that cannot come.
    const uncovered = requests.filter(
      (request) =>
        request.status === ServiceRequestStatus.PENDING &&
        !request.workerId &&
        request.quotes.filter((quote) => quote.status === 'PENDING').length ===
          0,
    );

    const uncoveredProfessionIds = Array.from(
      new Set(uncovered.map((request) => request.professionId).filter(Boolean)),
    ) as string[];

    const professionals = uncoveredProfessionIds.length
      ? await this.prisma.workerProfile.findMany({
          where: {
            professions: {
              some: { professionId: { in: uncoveredProfessionIds } },
            },
          },
          select: {
            serviceRadius: true,
            professions: { select: { professionId: true } },
            user: {
              select: {
                location: { select: { latitude: true, longitude: true } },
              },
            },
          },
          take: 2000,
        })
      : [];

    const uncoveredRequests = uncovered.map((request) => {
      const lat = request.serviceLatitude;
      const lng = request.serviceLongitude;
      const inTrade = professionals.filter((pro) =>
        pro.professions.some((p) => p.professionId === request.professionId),
      );
      let prosInRadius = 0;
      let nearestKm: number | null = null;
      for (const pro of inTrade) {
        const location = pro.user?.location;
        if (!location || lat == null || lng == null) continue;
        const km = this.kmBetween(
          lat,
          lng,
          location.latitude,
          location.longitude,
        );
        if (nearestKm === null || km < nearestKm) nearestKm = km;
        if (km <= (pro.serviceRadius || 10)) prosInRadius += 1;
      }
      return {
        requestId: request.id,
        requestNumber: request.requestNumber,
        requestTitle: request.title,
        profession: request.profession?.name ?? null,
        serviceAddress: request.serviceAddress,
        prosInRadius,
        nearestProKm: nearestKm != null ? Math.round(nearestKm) : null,
      };
    });

    const bids = items.filter((item) => item.kind === 'BID');
    // Direct quotes are for a different job, so they must not change the bid
    // comparison numbers.
    const pendingAmounts = bids
      .filter((item) => item.quoteStatus === 'PENDING')
      .map((item) => item.amount as number);

    return {
      items,
      uncoveredRequests,
      stats: {
        bids: bids.length,
        openRequests: requests.filter(
          (request) =>
            request.status === ServiceRequestStatus.PENDING &&
            !request.workerId,
        ).length,
        requestsWithQuotes: new Set(
          bids
            .filter((item) => item.quoteStatus === 'PENDING')
            .map((item) => item.requestId),
        ).size,
        totalRequests: requests.length,
        bestBid: pendingAmounts.length ? Math.min(...pendingAmounts) : null,
        averageBid: pendingAmounts.length
          ? Math.round(
              pendingAmounts.reduce((sum, amount) => sum + amount, 0) /
                pendingAmounts.length,
            )
          : null,
      },
    };
  }

  async acceptQuote(requestId: string, quoteId: string, userId: string) {
    const updated = await this.prisma.$transaction(async (tx) => {
      const request = await tx.serviceRequest.findUnique({
        where: { id: requestId },
      });
      if (!request) {
        throw new NotFoundException('Service request not found');
      }
      if (request.userId !== userId) {
        throw new ForbiddenException('Only the customer can accept a quote');
      }
      if (request.status !== ServiceRequestStatus.PENDING || request.workerId) {
        throw new BadRequestException('This request has already been assigned');
      }

      const quote = await tx.serviceQuote.findFirst({
        where: { id: quoteId, requestId },
      });
      if (!quote) {
        throw new NotFoundException('Quote not found');
      }

      const acceptedAt = new Date();
      // Conditional claim inside the transaction prevents two concurrent quote
      // accepts from both assigning a worker.
      const claimed = await tx.serviceRequest.updateMany({
        where: {
          id: requestId,
          status: ServiceRequestStatus.PENDING,
          workerId: null,
        },
        data: {
          workerId: quote.workerId,
          status: ServiceRequestStatus.ACCEPTED,
          estimatedPrice: quote.amount,
          priceConfirmedAt: acceptedAt,
          acceptedAt,
        },
      });
      if (claimed.count === 0) {
        throw new BadRequestException('This request has already been assigned');
      }

      await tx.serviceQuote.update({
        where: { id: quote.id },
        data: { status: 'ACCEPTED' },
      });
      await tx.serviceQuote.updateMany({
        where: { requestId, id: { not: quote.id } },
        data: { status: 'REJECTED' },
      });

      return tx.serviceRequest.findUniqueOrThrow({ where: { id: requestId } });
    });

    await this.prisma.notification
      .create({
        data: {
          userId: updated.workerId!,
          type: 'REQUEST_ACCEPTED',
          title: 'Your quote was accepted!',
          message: `Customer booked you for "${updated.title}".`,
          data: { requestId: updated.id },
        },
      })
      .catch(() => undefined);

    return updated;
  }

  async notifyOnMyWay(requestId: string, workerId: string, etaInput?: number) {
    const request = await this.prisma.serviceRequest.findUnique({
      where: { id: requestId },
      include: { worker: { select: { firstName: true } } },
    });
    if (!request) {
      throw new NotFoundException('Service request not found');
    }
    if (request.workerId !== workerId) {
      throw new ForbiddenException(
        'Only the assigned worker can send an arrival alert',
      );
    }
    if (request.status !== ServiceRequestStatus.ACCEPTED) {
      throw new BadRequestException(
        'ETA alert can only be sent before starting work',
      );
    }

    const etaMinutes = etaInput
      ? Math.min(120, Math.max(5, Math.round(etaInput)))
      : 15;
    const updated = await this.prisma.serviceRequest.update({
      where: { id: requestId },
      data: {
        enRouteAt: new Date(),
        etaMinutes,
      },
      select: { id: true, enRouteAt: true, etaMinutes: true },
    });

    const proName = request.worker?.firstName || 'Your professional';
    await this.prisma.notification
      .create({
        data: {
          userId: request.userId,
          type: 'REQUEST_ACCEPTED',
          title: `${proName} is on the way`,
          message: `Estimated arrival in ~${etaMinutes} mins for "${request.title}".`,
          data: { requestId: request.id, etaMinutes },
        },
      })
      .catch(() => undefined);

    return updated;
  }

  // ============================================
  // LIVE WORKER TRACKING
  // ============================================

  private getTrackingSecret(): string {
    const secret =
      this.config.get<string>(ENV.TRACKING_SECRET) ||
      this.config.get<string>(ENV.JWT_SECRET_KEY);
    if (!secret) {
      if (this.config.get<string>(ENV.NODE_ENV) === 'production') {
        throw new Error(
          'TRACKING_SECRET or JWT_SECRET_KEY must be set in production',
        );
      }
      return 'mistripe-live-tracking-secret';
    }
    return secret;
  }

  private generateTrackingShareToken(
    requestId: string,
    userId: string,
  ): string {
    return createHmac('sha256', this.getTrackingSecret())
      .update(AppKeys.trackingShareSeed(requestId, userId))
      .digest('hex')
      .slice(0, 32);
  }

  private verifyTrackingShareToken(
    requestId: string,
    userId: string,
    token: string,
  ): boolean {
    if (!token) return false;
    const expected = this.generateTrackingShareToken(requestId, userId);
    const a = Buffer.from(expected, 'utf8');
    const b = Buffer.from(token, 'utf8');
    return a.length === b.length && timingSafeEqual(a, b);
  }

  async startTracking(
    requestId: string,
    workerId: string,
    dto: StartTrackingDto,
  ) {
    const request = await this.prisma.serviceRequest.findUnique({
      where: { id: requestId },
      include: {
        worker: {
          select: {
            firstName: true,
            lastName: true,
            workerProfile: { select: { verificationStatus: true, id: true } },
          },
        },
      },
    });
    if (!request) {
      throw new NotFoundException('Service request not found');
    }
    if (request.workerId !== workerId) {
      throw new ForbiddenException(
        'Only the assigned worker can start live tracking',
      );
    }
    if (request.status !== ServiceRequestStatus.ACCEPTED) {
      throw new BadRequestException(
        'Live tracking can only be started before starting work',
      );
    }

    const now = new Date();
    const etaMinutes = dto.etaMinutes
      ? Math.min(180, Math.max(1, Math.round(dto.etaMinutes)))
      : 15;
    const estimatedArrivalAt = new Date(now.getTime() + etaMinutes * 60_000);
    const fullName = `${request.worker?.firstName ?? ''} ${
      request.worker?.lastName ?? ''
    }`.trim();
    const verifiedLabel =
      request.worker?.workerProfile?.verificationStatus === 'VERIFIED'
        ? ' · Aadhaar Verified'
        : '';
    const workerIdentity =
      dto.workerIdentity?.trim() ||
      request.workerIdentity ||
      `${fullName || 'Service Pro'}${verifiedLabel}`;

    const updated = await this.prisma.serviceRequest.update({
      where: { id: requestId },
      data: {
        enRouteAt: request.enRouteAt ?? now,
        etaMinutes,
        estimatedArrivalAt,
        workerLatitude: dto.latitude ?? request.workerLatitude,
        workerLongitude: dto.longitude ?? request.workerLongitude,
        workerLocationUpdatedAt:
          dto.latitude != null && dto.longitude != null
            ? now
            : request.workerLocationUpdatedAt,
        workerIdentity,
        vehicleDetails:
          dto.vehicleDetails?.trim() || request.vehicleDetails || null,
        arrivalNotifiedAt: null,
      },
      select: {
        id: true,
        enRouteAt: true,
        etaMinutes: true,
        estimatedArrivalAt: true,
        workerLatitude: true,
        workerLongitude: true,
        workerLocationUpdatedAt: true,
        workerIdentity: true,
        vehicleDetails: true,
        arrivalNotifiedAt: true,
      },
    });

    const proName = request.worker?.firstName || 'Your professional';
    await this.notifications
      .notify({
        userId: request.userId,
        type: NotificationType.REQUEST_ACCEPTED,
        title: `${proName} started travelling`,
        message: `Live tracking is active · ETA ~${etaMinutes} mins for "${request.title}".`,
        data: { requestId: request.id, etaMinutes, action: 'live-tracking' },
      })
      .catch(() => undefined);

    this.realtimeEvents.emitToUser(request.userId, 'booking_update', {
      requestId: request.id,
      type: 'tracking_started',
      ...updated,
    });

    return updated;
  }

  async updateTrackingLocation(
    requestId: string,
    workerId: string,
    dto: UpdateTrackingLocationDto,
  ) {
    const request = await this.prisma.serviceRequest.findUnique({
      where: { id: requestId },
      select: {
        id: true,
        userId: true,
        workerId: true,
        status: true,
        etaMinutes: true,
      },
    });
    if (!request) {
      throw new NotFoundException('Service request not found');
    }
    if (request.workerId !== workerId) {
      throw new ForbiddenException(
        'Only the assigned worker can update live location',
      );
    }
    if (request.status !== ServiceRequestStatus.ACCEPTED) {
      throw new BadRequestException(
        'Live location can only be updated while travelling',
      );
    }

    const now = new Date();
    const etaMinutes = dto.etaMinutes ?? request.etaMinutes ?? 15;
    const estimatedArrivalAt = new Date(now.getTime() + etaMinutes * 60_000);

    const updated = await this.prisma.serviceRequest.update({
      where: { id: requestId },
      data: {
        enRouteAt: request.etaMinutes ? undefined : now,
        workerLatitude: dto.latitude,
        workerLongitude: dto.longitude,
        workerLocationUpdatedAt: now,
        etaMinutes,
        estimatedArrivalAt,
      },
      select: {
        id: true,
        workerLatitude: true,
        workerLongitude: true,
        workerLocationUpdatedAt: true,
        etaMinutes: true,
        estimatedArrivalAt: true,
      },
    });

    this.realtimeEvents.emitToUser(request.userId, 'booking_update', {
      requestId: request.id,
      type: 'tracking_location',
      ...updated,
    });

    return updated;
  }

  async markArrived(requestId: string, workerId: string) {
    const request = await this.prisma.serviceRequest.findUnique({
      where: { id: requestId },
      include: { worker: { select: { firstName: true } } },
    });
    if (!request) {
      throw new NotFoundException('Service request not found');
    }
    if (request.workerId !== workerId) {
      throw new ForbiddenException(
        'Only the assigned worker can send arrival notification',
      );
    }
    if (request.status !== ServiceRequestStatus.ACCEPTED) {
      throw new BadRequestException(
        'Arrival alert can only be sent before starting work',
      );
    }

    const now = new Date();
    const updated = await this.prisma.serviceRequest.update({
      where: { id: requestId },
      data: {
        arrivalNotifiedAt: now,
        etaMinutes: 0,
        estimatedArrivalAt: now,
      },
      select: {
        id: true,
        arrivalNotifiedAt: true,
        etaMinutes: true,
        estimatedArrivalAt: true,
      },
    });

    const proName = request.worker?.firstName || 'Your professional';
    await this.notifications
      .notify({
        userId: request.userId,
        type: NotificationType.REQUEST_ACCEPTED,
        title: `${proName} has arrived!`,
        message: `${proName} is at your location for "${request.title}".`,
        data: { requestId: request.id, arrived: true, action: 'live-tracking' },
      })
      .catch(() => undefined);

    this.realtimeEvents.emitToUser(request.userId, 'booking_update', {
      requestId: request.id,
      type: 'worker_arrived',
      ...updated,
    });

    return updated;
  }

  async shareTracking(
    requestId: string,
    customerId: string,
    dto: ShareTrackingDto,
  ) {
    const request = await this.prisma.serviceRequest.findUnique({
      where: { id: requestId },
      select: { id: true, userId: true },
    });
    if (!request) {
      throw new NotFoundException('Service request not found');
    }
    if (request.userId !== customerId) {
      throw new ForbiddenException(
        'Only the customer can share tracking with family members',
      );
    }

    const contacts = Array.from(
      new Set(dto.contacts.map((c) => c.trim()).filter(Boolean)),
    );
    const updated = await this.prisma.serviceRequest.update({
      where: { id: requestId },
      data: { trackingSharedWith: contacts },
      select: { id: true, trackingSharedWith: true },
    });

    const shareToken = this.generateTrackingShareToken(requestId, customerId);
    return {
      ...updated,
      shareToken,
      sharePath: `/track/${requestId}?token=${shareToken}`,
    };
  }

  async getTrackingInfo(requestId: string, viewerUserId: string) {
    const request = await this.prisma.serviceRequest.findUnique({
      where: { id: requestId },
      include: {
        profession: { select: { name: true } },
        worker: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            avatarUrl: true,
            phone: true,
            workerProfile: { select: { verificationStatus: true } },
          },
        },
      },
    });
    if (!request) {
      throw new NotFoundException('Service request not found');
    }
    if (request.userId !== viewerUserId && request.workerId !== viewerUserId) {
      throw new ForbiddenException(
        'You do not have access to tracking for this booking',
      );
    }

    const shareToken =
      request.userId === viewerUserId
        ? this.generateTrackingShareToken(request.id, request.userId)
        : undefined;

    return {
      id: request.id,
      requestNumber: request.requestNumber,
      title: request.title,
      status: request.status,
      professionName: request.profession?.name,
      serviceAddress: request.serviceAddress,
      serviceLatitude: request.serviceLatitude,
      serviceLongitude: request.serviceLongitude,
      enRouteAt: request.enRouteAt,
      etaMinutes: request.etaMinutes,
      estimatedArrivalAt: request.estimatedArrivalAt,
      workerLatitude: request.workerLatitude,
      workerLongitude: request.workerLongitude,
      workerLocationUpdatedAt: request.workerLocationUpdatedAt,
      workerIdentity: request.workerIdentity,
      vehicleDetails: request.vehicleDetails,
      arrivalNotifiedAt: request.arrivalNotifiedAt,
      trackingSharedWith: request.trackingSharedWith ?? [],
      sitePhotos: request.sitePhotos ?? [],
      shareToken,
      sharePath: shareToken
        ? `/track/${request.id}?token=${shareToken}`
        : undefined,
      worker: request.worker
        ? {
            id: request.worker.id,
            firstName: request.worker.firstName,
            lastName: request.worker.lastName,
            avatarUrl: request.worker.avatarUrl,
            phone: request.worker.phone,
            isVerified:
              request.worker.workerProfile?.verificationStatus === 'VERIFIED',
          }
        : null,
    };
  }

  async getPublicTrackingInfo(requestId: string, token: string) {
    const request = await this.prisma.serviceRequest.findUnique({
      where: { id: requestId },
      include: {
        profession: { select: { name: true } },
        worker: {
          select: {
            firstName: true,
            lastName: true,
            avatarUrl: true,
            workerProfile: { select: { verificationStatus: true } },
          },
        },
      },
    });
    if (!request) {
      throw new NotFoundException('Service request not found');
    }
    if (!this.verifyTrackingShareToken(request.id, request.userId, token)) {
      throw new ForbiddenException('Invalid or expired tracking share link');
    }

    return {
      id: request.id,
      requestNumber: request.requestNumber,
      title: request.title,
      status: request.status,
      professionName: request.profession?.name,
      serviceLatitude: request.serviceLatitude,
      serviceLongitude: request.serviceLongitude,
      enRouteAt: request.enRouteAt,
      etaMinutes: request.etaMinutes,
      estimatedArrivalAt: request.estimatedArrivalAt,
      workerLatitude: request.workerLatitude,
      workerLongitude: request.workerLongitude,
      workerLocationUpdatedAt: request.workerLocationUpdatedAt,
      workerIdentity: request.workerIdentity,
      vehicleDetails: request.vehicleDetails,
      arrivalNotifiedAt: request.arrivalNotifiedAt,
      worker: request.worker
        ? {
            firstName: request.worker.firstName,
            lastName: request.worker.lastName,
            avatarUrl: request.worker.avatarUrl,
            isVerified:
              request.worker.workerProfile?.verificationStatus === 'VERIFIED',
          }
        : null,
    };
  }

  // ============================================
  // MISTRIPE LETTERHEAD QUOTATION PDF & WHATSAPP
  // ============================================

  private generateQuotationToken(requestId: string, userId: string): string {
    return createHmac('sha256', this.getTrackingSecret())
      .update(AppKeys.quotationPdfSeed(requestId, userId))
      .digest('hex')
      .slice(0, 32);
  }

  private verifyQuotationToken(
    requestId: string,
    userId: string,
    token: string,
  ): boolean {
    if (!token) return false;
    const expected = this.generateQuotationToken(requestId, userId);
    const a = Buffer.from(expected, 'utf8');
    const b = Buffer.from(token, 'utf8');
    return a.length === b.length && timingSafeEqual(a, b);
  }

  async getQuotationPdf(
    requestId: string,
    opts: { viewerUserId?: string; token?: string },
  ): Promise<{ buffer: Buffer; filename: string }> {
    const request = await this.prisma.serviceRequest.findUnique({
      where: { id: requestId },
      include: {
        profession: { select: { name: true } },
        user: {
          select: { id: true, firstName: true, lastName: true, phone: true },
        },
        worker: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            phone: true,
            workerProfile: { select: { verificationStatus: true } },
          },
        },
      },
    });
    if (!request) {
      throw new NotFoundException('Service request not found');
    }

    const authorizedByUser =
      opts.viewerUserId &&
      (request.userId === opts.viewerUserId ||
        request.workerId === opts.viewerUserId);
    const authorizedByToken =
      opts.token &&
      this.verifyQuotationToken(request.id, request.userId, opts.token);

    if (!authorizedByUser && !authorizedByToken) {
      throw new ForbiddenException(
        'You do not have access to this quotation PDF',
      );
    }

    const labour =
      request.labourCharges != null ? Number(request.labourCharges) : 0;
    const material =
      request.materialCharges != null ? Number(request.materialCharges) : 0;
    const visiting =
      request.visitingCharges != null ? Number(request.visitingCharges) : 0;
    const additional =
      request.additionalCharges != null ? Number(request.additionalCharges) : 0;
    const itemizedSum = labour + material + visiting + additional;
    const fallbackAmount =
      request.finalPrice != null
        ? Number(request.finalPrice)
        : request.estimatedPrice != null
        ? Number(request.estimatedPrice)
        : 0;
    const totalAmount =
      request.status === ServiceRequestStatus.COMPLETED &&
      request.finalPrice != null
        ? Number(request.finalPrice)
        : itemizedSum > 0
        ? itemizedSum
        : fallbackAmount;

    const buffer = await buildQuotationPdf({
      requestNumber: request.requestNumber,
      title: request.title,
      description: request.description,
      professionName: request.profession?.name || 'Service',
      status: request.status,
      createdAt: request.createdAt,
      completedAt: request.completedAt,
      customerName:
        `${request.user?.firstName ?? ''} ${
          request.user?.lastName ?? ''
        }`.trim() || 'Customer',
      customerPhone: request.user?.phone,
      serviceAddress: request.serviceAddress,
      workerName:
        `${request.worker?.firstName ?? ''} ${
          request.worker?.lastName ?? ''
        }`.trim() || 'Assigned Pro',
      workerPhone: request.worker?.phone,
      workerVerified:
        request.worker?.workerProfile?.verificationStatus === 'VERIFIED',
      labourCharges:
        itemizedSum === 0 && fallbackAmount > 0 ? fallbackAmount : labour,
      materialCharges: material,
      visitingCharges: visiting,
      additionalCharges: additional,
      totalAmount,
      warrantyMonths: request.warrantyMonths ?? 0,
      estimateApprovedByWorker: request.estimateApprovedByWorker ?? false,
      estimateApprovedByCustomer: request.estimateApprovedByCustomer ?? false,
      paymentStatus: request.paymentStatus,
      paymentMethod: request.paymentMethod,
    });

    return {
      buffer,
      filename: `MistriPe-${request.requestNumber}.pdf`,
    };
  }

  async shareQuotationWhatsApp(requestId: string, actorUserId: string) {
    const request = await this.prisma.serviceRequest.findUnique({
      where: { id: requestId },
      include: {
        user: { select: { id: true, firstName: true, phone: true } },
        worker: { select: { id: true, firstName: true, lastName: true } },
      },
    });
    if (!request) {
      throw new NotFoundException('Service request not found');
    }
    if (request.userId !== actorUserId && request.workerId !== actorUserId) {
      throw new ForbiddenException('You cannot share this quotation');
    }

    const token = this.generateQuotationToken(request.id, request.userId);
    const apiBase = (
      this.config.get<string>(ENV.BACKEND_URL) || 'http://localhost:3001'
    ).replace(/\/$/, '');
    const pdfPath = `/api/v1/service-requests/${request.id}/quotation/pdf/public?token=${token}`;
    const pdfUrl = `${apiBase}${pdfPath}`;

    const total =
      request.finalPrice != null
        ? Number(request.finalPrice)
        : request.estimatedPrice != null
        ? Number(request.estimatedPrice)
        : Number(request.labourCharges ?? 0) +
          Number(request.materialCharges ?? 0) +
          Number(request.visitingCharges ?? 0) +
          Number(request.additionalCharges ?? 0);

    const label =
      request.status === ServiceRequestStatus.COMPLETED
        ? 'Final Bill & Warranty'
        : 'Digital Quotation';
    const message = `MistriPe ${label} (#${request.requestNumber}) for "${
      request.title
    }" — Total: Rs. ${total}${
      request.warrantyMonths
        ? ` | Warranty: ${request.warrantyMonths} months`
        : ''
    }. Download PDF: ${pdfUrl}`;

    const rawPhone = (request.user?.phone || '').replace(/\D/g, '');
    const waPhone = rawPhone.length === 10 ? `91${rawPhone}` : rawPhone;
    const whatsappUrl = waPhone
      ? `https://wa.me/${waPhone}?text=${encodeURIComponent(message)}`
      : `https://wa.me/?text=${encodeURIComponent(message)}`;

    if (request.user?.phone) {
      await this.notificationChannels
        .sendWhatsApp({
          phone: request.user.phone,
          templateName: 'quotation_summary',
          params: [
            request.user.firstName || 'Customer',
            request.requestNumber,
            String(total),
            pdfUrl,
          ],
          type: 'BOOKING',
        })
        .catch(() => undefined);
    }

    return {
      pdfPath,
      pdfUrl,
      whatsappUrl,
      message,
    };
  }
}
