import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma';
import { RedisService } from '../redis';
import {
  NotificationType,
  VerificationStatus,
  UserRole,
  ServicePaymentStatus,
  DisputeStatus,
} from '@prisma/client';
import type { WorkerVerificationActionDto, PendingWorkerItem } from './dto';
import { NotificationsService } from '../notifications';
import { createLogger } from '../common/logger/app-logger';
import { Trace } from '../common/logger/trace.decorator';

@Injectable()
export class AdminService {
  private readonly logger = createLogger(AdminService.name);

  constructor(
    private prisma: PrismaService,
    private redis: RedisService,
    private notifications: NotificationsService,
  ) {}

  /**
   * Operational snapshot for support: money that failed or is awaiting
   * settlement, open disputes, unresolved SOS incidents and notification
   * delivery failures.
   */
  @Trace('Summarizing the payments, disputes, SOS alerts and failed messages')
  async getOperationsSummary() {
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000);

    const [
      paymentsCaptured,
      paymentsFailed,
      paymentsHeld,
      paymentsReleased,
      openDisputes,
      openSafetyIncidents,
      failedNotifications24h,
      pendingVerifications,
    ] = await Promise.all([
      this.prisma.servicePayment.count({
        where: {
          status: {
            in: [ServicePaymentStatus.PAID, ServicePaymentStatus.RELEASED],
          },
        },
      }),
      this.prisma.servicePayment.count({
        where: { status: ServicePaymentStatus.FAILED },
      }),
      this.prisma.servicePayment.count({
        where: { status: ServicePaymentStatus.PAID },
      }),
      this.prisma.servicePayment.count({
        where: { status: ServicePaymentStatus.RELEASED },
      }),
      this.prisma.dispute.count({
        where: {
          status: { in: [DisputeStatus.OPEN, DisputeStatus.UNDER_REVIEW] },
        },
      }),
      this.prisma.serviceSafetyIncident.count({
        where: { status: { in: ['OPEN', 'ACKNOWLEDGED'] } },
      }),
      this.prisma.outboundMessage.count({
        where: { status: 'FAILED', createdAt: { gte: since } },
      }),
      this.prisma.workerProfile.count({
        where: {
          verificationStatus: VerificationStatus.PENDING,
          deletedAt: null,
        },
      }),
    ]);

    return {
      success: true,
      data: {
        generatedAt: new Date().toISOString(),
        payments: {
          held: paymentsHeld,
          released: paymentsReleased,
          failed: paymentsFailed,
          captured: paymentsCaptured,
        },
        openDisputes,
        openSafetyIncidents,
        failedNotifications24h,
        pendingVerifications,
      },
    };
  }

  /** Failed or stuck online payments for the operations queue. */
  @Trace('Listing payments for the admin')
  async listPayments(status?: string, page = 1, limit = 20) {
    const safePage = Number.isFinite(page) ? Math.max(1, Math.floor(page)) : 1;
    const safeLimit = Number.isFinite(limit)
      ? Math.min(100, Math.max(1, Math.floor(limit)))
      : 20;
    const validStatuses = Object.values(ServicePaymentStatus) as string[];

    const where =
      status && validStatuses.includes(status)
        ? { status: status as ServicePaymentStatus }
        : {
            status: {
              in: [
                ServicePaymentStatus.CREATED,
                ServicePaymentStatus.FAILED,
                ServicePaymentStatus.PAID,
                ServicePaymentStatus.REFUNDED,
              ],
            },
          };

    const [payments, total] = await Promise.all([
      this.prisma.servicePayment.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (safePage - 1) * safeLimit,
        take: safeLimit,
        include: {
          user: {
            select: { id: true, firstName: true, lastName: true, phone: true },
          },
          serviceRequest: {
            select: {
              id: true,
              requestNumber: true,
              title: true,
              status: true,
            },
          },
        },
      }),
      this.prisma.servicePayment.count({ where }),
    ]);

    return {
      success: true,
      data: payments,
      meta: {
        page: safePage,
        limit: safeLimit,
        totalItems: total,
        totalPages: Math.ceil(total / safeLimit),
      },
    };
  }

  @Trace('Listing the workers that wait for verification')
  async listPendingWorkers(page = 1, limit = 20, search?: string) {
    const safePage = Number.isFinite(page) ? Math.max(1, Math.floor(page)) : 1;
    const safeLimit = Number.isFinite(limit)
      ? Math.min(100, Math.max(1, Math.floor(limit)))
      : 20;
    const skip = (safePage - 1) * safeLimit;
    const normalizedSearch = search?.trim();
    const where: any = {
      verificationStatus: VerificationStatus.PENDING,
      deletedAt: null,
      ...(normalizedSearch && {
        OR: [
          {
            user: {
              firstName: { contains: normalizedSearch, mode: 'insensitive' },
            },
          },
          {
            user: {
              lastName: { contains: normalizedSearch, mode: 'insensitive' },
            },
          },
          {
            user: {
              phone: { contains: normalizedSearch, mode: 'insensitive' },
            },
          },
          {
            user: {
              email: { contains: normalizedSearch, mode: 'insensitive' },
            },
          },
          {
            professions: {
              some: {
                profession: {
                  name: { contains: normalizedSearch, mode: 'insensitive' },
                },
              },
            },
          },
        ],
      }),
    };

    const [workerProfiles, total] = await Promise.all([
      this.prisma.workerProfile.findMany({
        where,
        include: {
          user: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              phone: true,
              email: true,
              createdAt: true,
              location: {
                select: { city: true, state: true },
              },
            },
          },
          professions: {
            include: {
              profession: {
                select: { name: true, slug: true },
              },
            },
          },
        },
        orderBy: { createdAt: 'asc' },
        skip,
        take: safeLimit,
      }),
      this.prisma.workerProfile.count({ where }),
    ]);

    const items: PendingWorkerItem[] = workerProfiles.map((wp) => {
      const user = wp.user as any;
      return {
        id: wp.id,
        userId: wp.userId,
        firstName: user.firstName,
        lastName: user.lastName,
        phone: user.phone,
        email: user.email,
        profession:
          wp.professions.map((p) => p.profession.name).join(', ') ||
          'Not specified',
        city: user.location?.city,
        state: user.location?.state,
        experience: wp.experience ?? undefined,
        hourlyRate: wp.hourlyRate
          ? parseFloat(wp.hourlyRate.toString())
          : undefined,
        submittedAt: wp.createdAt,
        verificationStatus: wp.verificationStatus,
      };
    });

    return {
      data: items,
      meta: {
        page: safePage,
        limit: safeLimit,
        totalItems: total,
        totalPages: Math.ceil(total / safeLimit),
        hasNextPage: safePage < Math.ceil(total / safeLimit),
        hasPrevPage: safePage > 1,
      },
    };
  }

  @Trace('Listing all workers for the admin')
  async listAllWorkers(page = 1, limit = 20, status?: string, search?: string) {
    const safePage = Number.isFinite(page) ? Math.max(1, Math.floor(page)) : 1;
    const safeLimit = Number.isFinite(limit)
      ? Math.min(100, Math.max(1, Math.floor(limit)))
      : 20;
    const skip = (safePage - 1) * safeLimit;
    const normalizedSearch = search?.trim();

    const where: any = {
      deletedAt: null,
    };

    const validStatuses = Object.values(VerificationStatus) as string[];
    if (status && validStatuses.includes(status)) {
      where.verificationStatus = status;
    }
    if (normalizedSearch) {
      where.OR = [
        {
          user: {
            firstName: { contains: normalizedSearch, mode: 'insensitive' },
          },
        },
        {
          user: {
            lastName: { contains: normalizedSearch, mode: 'insensitive' },
          },
        },
        {
          user: { phone: { contains: normalizedSearch, mode: 'insensitive' } },
        },
        {
          user: { email: { contains: normalizedSearch, mode: 'insensitive' } },
        },
        {
          professions: {
            some: {
              profession: {
                name: { contains: normalizedSearch, mode: 'insensitive' },
              },
            },
          },
        },
      ];
    }

    const [workerProfiles, total] = await Promise.all([
      this.prisma.workerProfile.findMany({
        where,
        include: {
          user: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              phone: true,
              email: true,
              isActive: true,
              isBlocked: true,
              createdAt: true,
              location: {
                select: { city: true, state: true },
              },
            },
          },
          professions: {
            include: {
              profession: {
                select: { name: true, slug: true },
              },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: safeLimit,
      }),
      this.prisma.workerProfile.count({ where }),
    ]);

    const items = workerProfiles.map((wp) => {
      const user = wp.user as any;
      return {
        id: wp.id,
        userId: wp.userId,
        firstName: user.firstName,
        lastName: user.lastName,
        phone: user.phone,
        email: user.email,
        isActive: user.isActive,
        isBlocked: user.isBlocked,
        profession:
          wp.professions.map((p) => p.profession.name).join(', ') ||
          'Not specified',
        city: user.location?.city,
        state: user.location?.state,
        experience: wp.experience ?? undefined,
        hourlyRate: wp.hourlyRate
          ? parseFloat(wp.hourlyRate.toString())
          : undefined,
        verificationStatus: wp.verificationStatus,
        submittedAt: wp.createdAt,
        verifiedAt: wp.verifiedAt,
      };
    });

    return {
      data: items,
      meta: {
        page: safePage,
        limit: safeLimit,
        totalItems: total,
        totalPages: Math.ceil(total / safeLimit),
        hasNextPage: safePage < Math.ceil(total / safeLimit),
        hasPrevPage: safePage > 1,
      },
    };
  }

  /**
   * Full worker profile for admin review, including uploaded identity images.
   */
  @Trace('Getting the full worker record for the admin')
  async getWorkerDetail(workerId: string) {
    const worker = await this.prisma.workerProfile.findUnique({
      where: { id: workerId },
      include: {
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            phone: true,
            email: true,
            avatarUrl: true,
            isActive: true,
            isBlocked: true,
            createdAt: true,
            location: {
              select: {
                city: true,
                state: true,
                address: true,
                latitude: true,
                longitude: true,
              },
            },
          },
        },
        professions: {
          include: {
            profession: { select: { id: true, name: true, slug: true } },
          },
        },
        documents: { orderBy: { createdAt: 'desc' } },
        availabilitySlots: { orderBy: { dayOfWeek: 'asc' } },
        verificationLogs: { orderBy: { createdAt: 'desc' }, take: 10 },
      },
    });

    if (!worker) {
      throw new NotFoundException('Worker profile not found');
    }

    return {
      id: worker.id,
      userId: worker.userId,
      bio: worker.bio,
      experience: worker.experience,
      serviceRadius: worker.serviceRadius,
      hourlyRate:
        worker.hourlyRate != null
          ? parseFloat(worker.hourlyRate.toString())
          : null,
      minimumCharge:
        worker.minimumCharge != null
          ? parseFloat(worker.minimumCharge.toString())
          : null,
      isAvailable: worker.isAvailable,
      emergencyAvailable: worker.emergencyAvailable,
      verificationStatus: worker.verificationStatus,
      profileComplete: worker.profileComplete,
      verifiedAt: worker.verifiedAt,
      createdAt: worker.createdAt,
      completedJobs: worker.completedJobs,
      averageRating: worker.averageRating,
      totalReviews: worker.totalReviews,
      trustScore: worker.trustScore,
      user: worker.user,
      professions: worker.professions.map((p) => ({
        id: p.profession.id,
        name: p.profession.name,
        slug: p.profession.slug,
        isPrimary: p.isPrimary,
      })),
      documents: worker.documents.map((d) => ({
        id: d.id,
        documentType: d.documentType,
        documentCategory: d.documentCategory,
        documentUrl: d.documentUrl,
        aadhaarNumber: d.aadhaarNumber,
        panNumber: d.panNumber,
        isVerified: d.isVerified,
        rejectionReason: d.rejectionReason,
        createdAt: d.createdAt,
      })),
      availabilitySlots: worker.availabilitySlots.map((slot) => ({
        dayOfWeek: slot.dayOfWeek,
        startTime: slot.startTime,
        endTime: slot.endTime,
        isActive: slot.isActive,
      })),
      verificationLogs: worker.verificationLogs.map((log) => ({
        action: log.action,
        newStatus: log.newStatus,
        notes: log.notes,
        createdAt: log.createdAt,
      })),
    };
  }

  @Trace('Saving the verification decision of a worker')
  async verifyWorker(
    workerId: string,
    adminId: string,
    dto: WorkerVerificationActionDto,
  ) {
    const workerProfile = await this.prisma.workerProfile.findUnique({
      where: { id: workerId },
      include: { user: true },
    });

    if (!workerProfile) {
      throw new NotFoundException('Worker profile not found');
    }

    if (dto.action === 'approve') {
      if (workerProfile.verificationStatus === VerificationStatus.VERIFIED) {
        throw new BadRequestException('Worker is already verified');
      }

      // Recompute trust score immediately so verified badge boosts search rank.
      const updatedRating = workerProfile.averageRating;
      const normalizedJobs = Math.min(workerProfile.completedJobs / 100, 1) * 5;
      const newTrustScore = parseFloat(
        (updatedRating * 0.6 + normalizedJobs * 0.3 + 5 * 0.1).toFixed(2),
      );

      // Status, trust score, badge, documents and the audit log describe one
      // approval decision: never commit them partially.
      await this.prisma.$transaction(async (tx) => {
        await tx.workerProfile.update({
          where: { id: workerId },
          data: {
            verificationStatus: VerificationStatus.VERIFIED,
            verifiedAt: new Date(),
            verifiedById: adminId,
          },
        });

        await tx.workerProfile.update({
          where: { id: workerId },
          data: { trustScore: newTrustScore },
        });

        await tx.workerTag.upsert({
          where: { workerId_tag: { workerId, tag: 'Verified' } },
          update: { score: 5, isAutomatic: true },
          create: { workerId, tag: 'Verified', score: 5, isAutomatic: true },
        });

        // Approving the worker approves the documents that were reviewed with it.
        await tx.workerDocument.updateMany({
          where: { workerId },
          data: {
            isVerified: true,
            verifiedAt: new Date(),
            verifiedById: adminId,
            rejectionReason: null,
          },
        });

        await tx.verificationLog.create({
          data: {
            workerId,
            action: 'APPROVED',
            previousStatus: workerProfile.verificationStatus,
            newStatus: VerificationStatus.VERIFIED,
            performedById: adminId,
            notes: dto.note || 'Worker verification approved by admin',
          },
        });
      });

      await this.notifications.notify({
        userId: workerProfile.userId,
        type: NotificationType.VERIFICATION_UPDATE,
        title: 'You are verified',
        message:
          'Your documents were approved. Your profile now shows the verified badge.',
        data: { workerId },
      });

      await this.redis.del(`worker:detail:${workerId}`);
      await this.redis.del(`user:${workerProfile.userId}`);
      await this.redis.invalidatePattern('workers:search:*');

      this.logger.log(`Worker ${workerId} approved by admin ${adminId}`);

      return { workerId, status: VerificationStatus.VERIFIED };
    } else {
      if (workerProfile.verificationStatus === VerificationStatus.REJECTED) {
        throw new BadRequestException('Worker is already rejected');
      }

      // Rejection must update the profile, its documents and the audit log as a
      // single decision.
      await this.prisma.$transaction(async (tx) => {
        await tx.workerProfile.update({
          where: { id: workerId },
          data: {
            verificationStatus: VerificationStatus.REJECTED,
            verifiedAt: new Date(),
            verifiedById: adminId,
          },
        });

        await tx.workerDocument.updateMany({
          where: { workerId },
          data: {
            isVerified: false,
            verifiedAt: null,
            verifiedById: null,
            rejectionReason: dto.note || 'Rejected by admin',
          },
        });

        await tx.verificationLog.create({
          data: {
            workerId,
            action: 'REJECTED',
            previousStatus: workerProfile.verificationStatus,
            newStatus: VerificationStatus.REJECTED,
            performedById: adminId,
            notes: dto.note || 'Worker verification rejected by admin',
          },
        });
      });

      await this.notifications.notify({
        userId: workerProfile.userId,
        type: NotificationType.VERIFICATION_UPDATE,
        title: 'Verification needs attention',
        message: dto.note
          ? `Your verification was rejected: ${dto.note}. Please re-upload your documents.`
          : 'Your verification was rejected. Please re-upload clearer documents.',
        data: { workerId },
      });

      await this.redis.del(`worker:detail:${workerId}`);
      await this.redis.del(`user:${workerProfile.userId}`);
      await this.redis.invalidatePattern('workers:search:*');

      this.logger.log(
        `Worker ${workerId} rejected by admin ${adminId}${
          dto.note ? `: ${dto.note}` : ''
        }`,
      );

      return { workerId, status: VerificationStatus.REJECTED };
    }
  }

  @Trace('Blocking a user account')
  async blockUser(userId: string, adminId: string, reason: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (user.role === UserRole.ADMIN) {
      throw new ForbiddenException('Cannot block another admin');
    }

    // The block flag and its audit entry are written together so an account is
    // never blocked without a record of who did it (or vice versa).
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: userId },
        data: {
          isBlocked: true,
          blockedReason: reason,
        },
      }),
      this.prisma.auditLog.create({
        data: {
          userId,
          performedById: adminId,
          action: 'BLOCK',
          entityType: 'User',
          entityId: userId,
          newValue: { isBlocked: true, blockedReason: reason },
        },
      }),
    ]);

    await this.redis.del(`user:${userId}`);
    const workerProfile = await this.prisma.workerProfile.findUnique({
      where: { userId },
      select: { id: true },
    });
    if (workerProfile) {
      await this.redis.del(`worker:detail:${workerProfile.id}`);
    }
    await this.redis.invalidatePattern('workers:search:*');

    this.logger.warn(`User ${userId} blocked by admin ${adminId}: ${reason}`);

    return { userId, isBlocked: true, blockedReason: reason };
  }

  @Trace('Unblocking a user account')
  async unblockUser(userId: string, adminId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: userId },
        data: {
          isBlocked: false,
          blockedReason: null,
        },
      }),
      this.prisma.auditLog.create({
        data: {
          userId,
          performedById: adminId,
          action: 'UNBLOCK',
          entityType: 'User',
          entityId: userId,
          newValue: { isBlocked: false },
        },
      }),
    ]);

    await this.redis.del(`user:${userId}`);
    const workerProfile = await this.prisma.workerProfile.findUnique({
      where: { userId },
      select: { id: true },
    });
    if (workerProfile) {
      await this.redis.del(`worker:detail:${workerProfile.id}`);
    }
    await this.redis.invalidatePattern('workers:search:*');

    this.logger.log(`User ${userId} unblocked by admin ${adminId}`);

    return { userId, isBlocked: false };
  }
}
