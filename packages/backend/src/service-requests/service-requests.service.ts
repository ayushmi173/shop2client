import { Injectable, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma';
import { WorkersService } from '../workers';
import { ServiceRequestStatus, PaymentStatus, Prisma, UserRole, NotificationType } from '@prisma/client';
import {
  CreateServiceRequestDto,
  WorkerActionDto,
  CompleteRequestDto,
  CancelRequestDto,
  ServiceRequestQueryDto,
  ServiceRequestListItem,
  ServiceRequestDetail,
} from './dto';
import { createPaginatedResponse } from '../common';
import { NotificationsService } from '../notifications';
import { optimizeDataUrlImages } from '../common/images/image-optimizer';
import { NotificationQueue } from '../jobs';
import { createCipheriv, createDecipheriv, createHash, randomBytes, randomInt } from 'crypto';
import {
  SafetyIncidentActionDto,
  SosAlertDto,
  WorkStageOtpDto,
} from './dto';
import { createLogger } from '../common/logger/app-logger';
import { Trace } from '../common/logger/trace.decorator';

/** Share of the quoted price charged when a customer cancels mid-job. */
const LATE_CANCELLATION_FEE_RATE = 0.1;

@Injectable()
export class ServiceRequestsService {
  private readonly logger = createLogger(ServiceRequestsService.name);

  // Valid status transitions
  private readonly STATUS_TRANSITIONS: Record<ServiceRequestStatus, ServiceRequestStatus[]> = {
    [ServiceRequestStatus.PENDING]: [ServiceRequestStatus.ACCEPTED, ServiceRequestStatus.REJECTED, ServiceRequestStatus.CANCELLED],
    [ServiceRequestStatus.ACCEPTED]: [ServiceRequestStatus.IN_PROGRESS, ServiceRequestStatus.CANCELLED],
    [ServiceRequestStatus.IN_PROGRESS]: [ServiceRequestStatus.COMPLETED, ServiceRequestStatus.CANCELLED],
    [ServiceRequestStatus.COMPLETED]: [],
    [ServiceRequestStatus.CANCELLED]: [],
    [ServiceRequestStatus.REJECTED]: [],
  };

  constructor(
    private prisma: PrismaService,
    private workersService: WorkersService,
    private notifications: NotificationsService,
    private notificationQueue: NotificationQueue,
  ) {}

  // ============================================
  // CREATE & READ
  // ============================================

  /**
   * Create a new service request
   */
  @Trace()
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
        throw new BadRequestException('Worker not found or does not offer this service');
      }
    }

    // Generate request number
    const requestNumber = await this.generateRequestNumber();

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
        message: `Your request for ${request.title} has been sent to ${request.worker?.firstName ?? 'the worker'}.`,
        data: { requestId: request.id, requestNumber: request.requestNumber },
      });

      // Enqueue background job for WhatsApp + SMS + Push notifications
      await this.notificationQueue.addBookingNotification({
        requestId: request.id,
        userId,
        workerId: dto.workerId,
        userPhone: request.user.phone ?? '',
        workerPhone: request.worker?.phone || '',
        userName: `${request.user.firstName} ${request.user.lastName || ''}`.trim(),
        workerName: `${request.worker?.firstName} ${request.worker?.lastName || ''}`.trim(),
        requestTitle: request.title,
        requestDescription: request.description,
        requestNumber: request.requestNumber,
      });
    }

    this.logger.log(
      `Request ${request.requestNumber} created by ${userId}` +
        `${dto.workerId ? ` for worker ${dto.workerId}` : ' (open to workers)'}`,
    );

    return this.mapToListItem(request, userId);
  }

  /**
   * Get user's service requests
   */
  @Trace()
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
            select: { firstName: true, lastName: true },
          },
          safetyIncidents: {
            select: { id: true, status: true, createdAt: true },
            orderBy: { createdAt: 'desc' },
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
  @Trace()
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
            select: { id: true, firstName: true, lastName: true, phone: true, avatarUrl: true },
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

  /**
   * Get service request by ID
   */
  @Trace()
  async getRequestById(requestId: string, userId: string, userRole: UserRole): Promise<ServiceRequestDetail> {
    const request = await this.prisma.serviceRequest.findUnique({
      where: { id: requestId },
      include: {
        profession: true,
        user: {
          select: { id: true, firstName: true, lastName: true, phone: true },
        },
        worker: {
          select: { id: true, firstName: true, lastName: true, phone: true },
        },
        review: {
          select: { id: true, rating: true, comment: true },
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
    if (userRole === UserRole.WORKER && request.status === ServiceRequestStatus.PENDING) {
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
  @Trace()
  async acceptRequest(requestId: string, workerId: string, dto: WorkerActionDto) {
    const request = await this.getRequestForWorkerAction(requestId, workerId);

    this.validateStatusTransition(request.status, ServiceRequestStatus.ACCEPTED);
    const now = new Date();
    const checkInOtp = request.verificationMode === 'VERIFIED' ? this.generateOtp() : null;
    const history = this.addStatusHistory(
      request.statusHistory as any[],
      'ACCEPTED',
      dto.note || 'Request accepted by worker',
    );
    history.push({
      event: 'CHECK_IN_OTP_GENERATED',
      timestamp: now.toISOString(),
      note: checkInOtp ? 'Customer check-in code generated' : 'Quick mode selected; no OTP required',
    });

    const updated = await this.prisma.serviceRequest.update({
      where: { id: requestId },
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
      include: {
        profession: true,
        user: { select: { firstName: true, lastName: true } },
        worker: { select: { firstName: true, lastName: true } },
      },
    });

    await this.notifications.notify({
      userId: updated.userId,
      type: NotificationType.REQUEST_ACCEPTED,
      title: 'Request accepted',
      message: `${updated.worker?.firstName || 'Your worker'} accepted "${updated.title}"${dto.estimatedPrice ? ` at ₹${dto.estimatedPrice}` : ''}.`,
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
  @Trace()
  async rejectRequest(requestId: string, workerId: string, note?: string) {
    const request = await this.getRequestForWorkerAction(requestId, workerId);

    this.validateStatusTransition(request.status, ServiceRequestStatus.REJECTED);

    const updated = await this.prisma.serviceRequest.update({
      where: { id: requestId },
      data: {
        status: ServiceRequestStatus.REJECTED,
        statusHistory: this.addStatusHistory(
          request.statusHistory as any[],
          'REJECTED',
          note || 'Request rejected by worker',
        ),
      },
    });

    await this.notifications.notify({
      userId: request.userId,
      type: NotificationType.REQUEST_REJECTED,
      title: 'Request declined',
      message: `Your request "${request.title}" was declined${note ? `: ${note}` : '.'}`,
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
  @Trace()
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
      throw new BadRequestException('The request must be accepted before confirming a price');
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
        message: `The customer accepted your quote of ₹${Number(request.estimatedPrice)} for "${request.title}".`,
        data: { requestId: request.id },
      });
    }

    return { success: true, priceConfirmedAt: confirmedAt };
  }

  /**
   * Customer confirms the job was actually done (the other half of completion
   * proof). This is what disputes and any future guarantee hang off.
   */
  @Trace()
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
      throw new BadRequestException('Only a completed request can be confirmed');
    }

    if (request.customerConfirmedAt) {
      return { success: true, customerConfirmedAt: request.customerConfirmedAt };
    }

    const confirmedAt = new Date();

    await this.prisma.serviceRequest.update({
      where: { id: requestId },
      data: {
        customerConfirmedAt: confirmedAt,
        statusHistory: this.addStatusHistory(
          request.statusHistory as any[],
          'COMPLETED',
          'Customer confirmed the work was completed',
        ),
      },
    });

    if (request.workerId) {
      await this.notifications.notify({
        userId: request.workerId,
        type: NotificationType.SYSTEM,
        title: 'Completion confirmed',
        message: `The customer confirmed "${request.title}" is done.`,
        data: { requestId: request.id },
      });
    }

    return { success: true, customerConfirmedAt: confirmedAt };
  }

  /**
   * Book the same worker again with the same details, one tap.
   */
  @Trace()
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
      throw new BadRequestException('Only completed requests can be booked again');
    }

    if (!request.workerId) {
      throw new BadRequestException('No worker is assigned to this request');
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
        worker: { select: { firstName: true, lastName: true } },
      },
    });

    await this.notifications.notify({
      userId: request.workerId,
      type: NotificationType.SERVICE_REQUEST,
      title: 'Repeat booking',
      message: `A returning customer booked you again for "${created.title}".`,
      data: { requestId: created.id },
    });

    return this.mapToListItem(created, userId);
  }

  @Trace()
  async startWork(requestId: string, workerId: string, dto: WorkStageOtpDto) {
    const request = await this.getRequestForWorkerAction(requestId, workerId);

    this.validateStatusTransition(request.status, ServiceRequestStatus.IN_PROGRESS);

    if (request.verificationMode === 'VERIFIED') {
      await this.verifyServiceOtp(
        requestId,
        dto.otp,
        request.checkInOtpCiphertext,
        request.checkInOtpAttempts,
        'check-in',
      );
    }
    const now = new Date();
    const checkOutOtp = request.verificationMode === 'VERIFIED' ? this.generateOtp() : null;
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
      note: checkOutOtp ? 'Customer check-out code generated' : 'Quick mode; no OTP required',
    });

    const updated = await this.prisma.serviceRequest.update({
      where: { id: requestId },
      data: {
        status: ServiceRequestStatus.IN_PROGRESS,
        startedAt: now,
        checkedInAt: now,
        checkInOtpVerified: request.verificationMode === 'VERIFIED',
        checkOutOtpCiphertext: checkOutOtp ? this.encryptOtp(checkOutOtp) : null,
        checkOutOtpAttempts: 0,
        statusHistory: history,
      },
    });

    await this.notifications.notify({
      userId: request.userId,
      type: NotificationType.SERVICE_REQUEST,
      title: 'Work started',
      message: `Your worker has started "${request.title}".`,
      data: { requestId: request.id },
    });

    this.logger.log(`Request ${request.requestNumber} started by worker ${workerId}`);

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
  @Trace()
  async completeWork(requestId: string, workerId: string, dto: CompleteRequestDto) {
    const request = await this.getRequestForWorkerAction(requestId, workerId);

    this.validateStatusTransition(request.status, ServiceRequestStatus.COMPLETED);
    if (request.verificationMode === 'VERIFIED') {
      await this.verifyServiceOtp(
        requestId,
        dto.otp,
        request.checkOutOtpCiphertext,
        request.checkOutOtpAttempts,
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
      ? Math.max(0, Math.floor((checkedOutAt.getTime() - request.checkedInAt.getTime()) / 60_000))
      : null;
    const history = this.addStatusHistory(
      request.statusHistory as any[],
      'COMPLETED',
      dto.note || 'Work completed',
    );
    history.push({
      event: 'CHECK_OUT',
      timestamp: checkedOutAt.toISOString(),
      note: request.verificationMode === 'VERIFIED'
        ? 'Worker checked out; customer OTP verified'
        : 'Worker checked out in Quick mode (no OTP)',
      verificationMode: request.verificationMode,
      durationMinutes: duration,
    });

    const updated = await this.prisma.serviceRequest.update({
      where: { id: requestId },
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

    // Update worker stats
    const workerProfile = await this.prisma.workerProfile.findUnique({
      where: { userId: workerId },
    });
    if (workerProfile) {
      await this.workersService.updateWorkerStats(workerProfile.id);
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

    return { success: true, status: updated.status };
  }

  /**
   * Record a payment for a service request. Booking never requires payment
   * (requests start as UNPAID); use this when the customer chooses to pay,
   * either online or directly to the worker.
   */
  @Trace()
  async recordPayment(requestId: string, userId: string, paymentReference?: string) {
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
      throw new BadRequestException('This request is already marked as paid');
    }

    const updated = await this.prisma.serviceRequest.update({
      where: { id: requestId },
      data: {
        paymentStatus: PaymentStatus.PAID,
        paidAt: new Date(),
        paymentMethod: request.paymentMethod ?? 'ONLINE',
        paymentReference: paymentReference ?? null,
        statusHistory: this.addStatusHistory(
          request.statusHistory as any[],
          'PAYMENT_RECORDED',
          `Payment recorded${paymentReference ? ` (reference: ${paymentReference})` : ''}`,
        ),
      },
      include: { profession: true },
    });

    if (request.workerId) {
      await this.notifications.notify({
        userId: request.workerId,
        type: NotificationType.SYSTEM,
        title: 'Payment received',
        message: `Payment recorded for "${request.title}"${paymentReference ? ` (${paymentReference})` : ''}.`,
        data: { requestId: request.id },
      });
    }

    return this.mapToDetail(updated);
  }

  /**
   * SOS remains available independently from OTP verification mode. It creates
   * a durable incident record and notifies every currently active admin.
   */
  @Trace()
  async createSosIncident(requestId: string, userId: string, dto: SosAlertDto) {
    const request = await this.prisma.serviceRequest.findUnique({
      where: { id: requestId },
      include: { worker: { select: { firstName: true, lastName: true } } },
    });
    if (!request) throw new NotFoundException('Service request not found');
    if (request.userId !== userId) throw new ForbiddenException('This request is not yours');
    if (request.status !== ServiceRequestStatus.IN_PROGRESS) {
      throw new BadRequestException('SOS is available only while a service is active');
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
        actions: [{
          action: 'CREATED',
          timestamp: new Date().toISOString(),
          note: 'Customer triggered SOS',
        }],
      },
    });

    const admins = await this.prisma.user.findMany({
      where: { role: UserRole.ADMIN, isActive: true, isBlocked: false },
      select: { id: true },
    });
    await Promise.all(admins.map((admin) => this.notifications.notify({
      userId: admin.id,
      type: NotificationType.SYSTEM,
      title: `SOS alert · ${request.requestNumber}`,
      message: `A customer requested emergency assistance during "${request.title}". Call emergency services (112) directly when required.`,
      data: {
        incidentId: incident.id,
        requestId: request.id,
        requestNumber: request.requestNumber,
        latitude: dto.latitude,
        longitude: dto.longitude,
        locationAddress: dto.address,
      },
    })));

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

  @Trace()
  async listSafetyIncidents(page = 1, limit = 20, status?: string, search?: string) {
    const safePage = Number.isFinite(page) ? Math.max(1, Math.floor(page)) : 1;
    const safeLimit = Number.isFinite(limit) ? Math.min(100, Math.max(1, Math.floor(limit))) : 20;
    const normalizedSearch = search?.trim();
    const where: Prisma.ServiceSafetyIncidentWhereInput = {};
    if (status && ['OPEN', 'ACKNOWLEDGED', 'RESOLVED'].includes(status)) {
      where.status = status;
    }
    if (normalizedSearch) {
      where.OR = [
        { message: { contains: normalizedSearch, mode: 'insensitive' } },
        { locationAddress: { contains: normalizedSearch, mode: 'insensitive' } },
        {
          serviceRequest: {
            is: {
              OR: [
                { requestNumber: { contains: normalizedSearch, mode: 'insensitive' } },
                { title: { contains: normalizedSearch, mode: 'insensitive' } },
                { user: { firstName: { contains: normalizedSearch, mode: 'insensitive' } } },
                { user: { lastName: { contains: normalizedSearch, mode: 'insensitive' } } },
                { user: { phone: { contains: normalizedSearch, mode: 'insensitive' } } },
                { worker: { is: { firstName: { contains: normalizedSearch, mode: 'insensitive' } } } },
                { worker: { is: { lastName: { contains: normalizedSearch, mode: 'insensitive' } } } },
                { worker: { is: { phone: { contains: normalizedSearch, mode: 'insensitive' } } } },
              ],
            },
          },
        },
        { reportedBy: { firstName: { contains: normalizedSearch, mode: 'insensitive' } } },
        { reportedBy: { lastName: { contains: normalizedSearch, mode: 'insensitive' } } },
        { reportedBy: { phone: { contains: normalizedSearch, mode: 'insensitive' } } },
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
            user: { select: { id: true, firstName: true, lastName: true, phone: true } },
            worker: { select: { id: true, firstName: true, lastName: true, phone: true } },
          },
        },
        reportedBy: { select: { id: true, firstName: true, lastName: true, phone: true } },
      },
      }),
      this.prisma.serviceSafetyIncident.count({ where }),
    ]);
    return {
      success: true,
      ...createPaginatedResponse(incidents, safePage, safeLimit, total),
    };
  }

  @Trace()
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
    const actions = Array.isArray(incident.actions) ? incident.actions as any[] : [];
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
        ...(dto.action === 'ACKNOWLEDGE' && { acknowledgedById: adminId, acknowledgedAt: now }),
        ...(dto.action === 'RESOLVE' && { resolvedById: adminId, resolvedAt: now }),
      },
    });
    return { success: true, data: updated };
  }

  /**
   * Cancel request (by user or worker)
   */
  @Trace()
  async cancelRequest(requestId: string, userId: string, userRole: UserRole, dto: CancelRequestDto) {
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

    this.validateStatusTransition(request.status, ServiceRequestStatus.CANCELLED);

    const cancelledBy = isUser ? 'USER' : isWorker ? 'WORKER' : 'ADMIN';

    // Policy: free while pending/accepted; a customer cancelling once work has
    // started owes a share of the quoted price (recorded, not yet collected).
    const cancellationFee =
      isUser && request.status === ServiceRequestStatus.IN_PROGRESS && request.estimatedPrice
        ? Number((Number(request.estimatedPrice) * LATE_CANCELLATION_FEE_RATE).toFixed(2))
        : null;

    const updated = await this.prisma.serviceRequest.update({
      where: { id: requestId },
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

    // Update worker stats (increment cancelled)
    if (request.workerId) {
      await this.prisma.workerProfile.update({
        where: { userId: request.workerId },
        data: {
          cancelledJobs: { increment: 1 },
          totalJobs: { increment: 1 },
        },
      });
    }

    // Tell the other side about the cancellation.
    const counterpartId = isUser ? request.workerId : request.userId;
    if (counterpartId) {
      await this.notifications.notify({
        userId: counterpartId,
        type: NotificationType.SYSTEM,
        title: 'Request cancelled',
        message: `"${request.title}" was cancelled: ${dto.reason}${
          cancellationFee !== null ? ` A cancellation fee of ₹${cancellationFee} applies.` : ''
        }`,
        data: { requestId: request.id },
      });
    }

    this.logger.log(
      `Request ${request.requestNumber} cancelled by ${cancelledBy}` +
        `${cancellationFee !== null ? ` (fee ₹${cancellationFee})` : ''}: ${dto.reason}`,
    );

    return { success: true, status: updated.status, cancellationFee };
  }

  // ============================================
  // HELPERS
  // ============================================

  private async generateRequestNumber(): Promise<string> {
    const year = new Date().getFullYear();
    const count = await this.prisma.serviceRequest.count({
      where: {
        createdAt: {
          gte: new Date(`${year}-01-01`),
        },
      },
    });
    return `SR-${year}-${String(count + 1).padStart(6, '0')}`;
  }

  private async getRequestForWorkerAction(requestId: string, workerId: string) {
    const request = await this.prisma.serviceRequest.findUnique({
      where: { id: requestId },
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

  private validateStatusTransition(current: ServiceRequestStatus, next: ServiceRequestStatus) {
    const validTransitions = this.STATUS_TRANSITIONS[current];
    
    if (!validTransitions.includes(next)) {
      throw new BadRequestException(
        `Cannot transition from ${current} to ${next}. Valid transitions: ${validTransitions.join(', ') || 'none'}`,
      );
    }
  }

  private addStatusHistory(history: any[], status: string, note: string): any[] {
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
    const secret = process.env.JWT_SECRET_KEY;
    if (!secret || secret.length < 32) {
      throw new Error('JWT_SECRET_KEY must be configured with at least 32 characters to protect service OTPs');
    }
    return createHash('sha256').update(secret).digest();
  }

  private encryptOtp(otp: string): string {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.encryptionKey(), iv);
    const encrypted = Buffer.concat([cipher.update(otp, 'utf8'), cipher.final()]);
    return `${iv.toString('base64url')}.${cipher.getAuthTag().toString('base64url')}.${encrypted.toString('base64url')}`;
  }

  private decryptOtp(value: string | null): string | undefined {
    if (!value) return undefined;
    const [ivText, tagText, encryptedText] = value.split('.');
    if (!ivText || !tagText || !encryptedText) return undefined;
    const decipher = createDecipheriv('aes-256-gcm', this.encryptionKey(), Buffer.from(ivText, 'base64url'));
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
    attempts: number,
    stage: 'check-in' | 'check-out',
  ) {
    if (attempts >= 5) {
      throw new BadRequestException(`Too many incorrect ${stage} codes. Contact the customer or support.`);
    }
    if (!entered) throw new BadRequestException(`Customer ${stage} OTP is required`);
    const expected = this.decryptOtp(encrypted);
    if (!expected || entered !== expected) {
      await this.prisma.serviceRequest.update({
        where: { id: requestId },
        data: stage === 'check-in'
          ? { checkInOtpAttempts: { increment: 1 } }
          : { checkOutOtpAttempts: { increment: 1 } },
      });
      throw new BadRequestException(`Incorrect customer ${stage} OTP`);
    }
  }

  private mapToListItem(request: any, viewerUserId?: string): ServiceRequestListItem {
    const isCustomer = viewerUserId === request.userId;
    const isActive = [ServiceRequestStatus.ACCEPTED, ServiceRequestStatus.IN_PROGRESS].includes(request.status);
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
      user: request.user ? {
        id: request.user.id,
        firstName: request.user.firstName,
        lastName: request.user.lastName,
        avatarUrl: request.user.avatarUrl ?? undefined,
        // Share contact details only after the worker accepts the request.
        phone: isActive ? request.user.phone : undefined,
      } : undefined,
      worker: request.worker ? {
        firstName: request.worker.firstName,
        lastName: request.worker.lastName,
      } : undefined,
      estimatedPrice: request.estimatedPrice ? parseFloat(request.estimatedPrice) : undefined,
      priceConfirmedAt: request.priceConfirmedAt,
      paymentStatus: request.paymentStatus,
      paymentMethod: request.paymentMethod,
      paidAt: request.paidAt,
      paymentReference: request.paymentReference,
      preferredDate: request.preferredDate,
      preferredTimeSlot: request.preferredTimeSlot,
      // Pending leads show the job summary but not the customer's exact address.
      serviceAddress: isCustomer || isActive ? request.serviceAddress : undefined,
      createdAt: request.createdAt,
      acceptedAt: request.acceptedAt,
      startedAt: request.startedAt,
      completedAt: request.completedAt,
      statusHistory: request.statusHistory,
      verificationMode: request.verificationMode,
      checkInOtp: isCustomer && isActive && !request.checkInOtpVerified
        ? this.decryptOtp(request.checkInOtpCiphertext)
        : undefined,
      checkOutOtp: isCustomer && request.status === ServiceRequestStatus.IN_PROGRESS && !request.checkOutOtpVerified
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
    };
  }

  private mapToDetail(request: any, viewerUserId?: string): ServiceRequestDetail {
    return {
      ...this.mapToListItem(request, viewerUserId),
      description: request.description,
      preferredTimeSlot: request.preferredTimeSlot,
      serviceAddress: request.serviceAddress,
      finalPrice: request.finalPrice ? parseFloat(request.finalPrice) : undefined,
      statusHistory: request.statusHistory,
      acceptedAt: request.acceptedAt,
      startedAt: request.startedAt,
      completedAt: request.completedAt,
      customerConfirmedAt: request.customerConfirmedAt,
      completionPhotos: request.completionPhotos,
      cancelledAt: request.cancelledAt,
      cancellationReason: request.cancellationReason,
      cancellationFee: request.cancellationFee ? parseFloat(request.cancellationFee) : undefined,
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
}
