import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma';
import { CacheStore } from '../redis';
import { WorkersService } from '../workers';
import {
  AuditAction,
  NotificationType,
  ServiceRequestStatus,
  ReviewStatus,
} from '@prisma/client';
import { z } from 'zod';
import { createPaginatedResponse } from '../common';
import { NotificationsService } from '../notifications';
import { createLogger } from '../common/logger/app-logger';
import { Trace } from '../common/logger/trace.decorator';

/** How long after completion a customer may leave a review */
const REVIEW_WINDOW_DAYS = 30;

// ============================================
// DTOs
// ============================================

export const CreateReviewSchema = z.object({
  serviceRequestId: z.string().uuid(),
  rating: z.coerce
    .number()
    .int()
    .min(1, 'Rating must be between 1 and 5')
    .max(5, 'Rating must be between 1 and 5'),
  title: z.string().trim().max(100).optional(),
  comment: z.string().trim().max(1000).optional(),
});

export const WorkerResponseSchema = z.object({
  response: z
    .string()
    .trim()
    .min(10, 'Response must be at least 10 characters')
    .max(500),
});

export const ModerateReviewSchema = z.object({
  action: z.enum(['approve', 'remove', 'restore']),
  note: z.string().trim().max(500).optional(),
});

export type CreateReviewDto = z.infer<typeof CreateReviewSchema>;
export type WorkerResponseDto = z.infer<typeof WorkerResponseSchema>;
export type ModerateReviewDto = z.infer<typeof ModerateReviewSchema>;

export interface ReviewSummary {
  averageRating: number;
  totalReviews: number;
  distribution: Record<'1' | '2' | '3' | '4' | '5', number>;
}

const emptyDistribution = (): ReviewSummary['distribution'] => ({
  '1': 0,
  '2': 0,
  '3': 0,
  '4': 0,
  '5': 0,
});

/**
 * Cheap text heuristics so obvious spam/spam-like reviews are flagged for
 * moderation instead of being published straight away.
 */
const looksLikeSpam = (comment?: string): boolean => {
  if (!comment) return false;

  const linkCount = (comment.match(/https?:\/\/|www\./gi) || []).length;
  const hasEmail = /[\w.+-]+@[\w-]+\.[\w.]+/.test(comment);
  const hasLongPhone = /(?:\+?\d[\s-]?){10,}/.test(comment);

  const letters = comment.replace(/[^a-zA-Z]/g, '');
  const upper = comment.replace(/[^A-Z]/g, '');
  const isShouty = letters.length > 12 && upper.length / letters.length > 0.6;

  return linkCount > 2 || hasEmail || hasLongPhone || isShouty;
};

@Injectable()
export class ReviewsService {
  private readonly logger = createLogger(ReviewsService.name);

  constructor(
    private prisma: PrismaService,
    private cacheStore: CacheStore,
    private workersService: WorkersService,
    private notifications: NotificationsService,
  ) {}

  // ============================================
  // READ
  // ============================================

  /**
   * Reviews for a worker, addressed by worker profile id or user id.
   */
  @Trace('Listing the reviews of a worker')
  async getWorkerReviews(
    workerIdOrUserId: string,
    page = 1,
    limit = 10,
    sort: 'recent' | 'highest' | 'lowest' = 'recent',
    rating?: number,
  ) {
    const worker = await this.resolveWorker(workerIdOrUserId);
    return this.cacheStore.rememberWorkerReviews(
      worker.id,
      { page, limit, sort, rating: rating ?? null },
      300,
      async () => {
        const safeLimit = Math.min(Math.max(limit, 1), 50);
        const skip = (Math.max(page, 1) - 1) * safeLimit;

        const where = {
          targetId: worker.userId,
          status: ReviewStatus.APPROVED,
          deletedAt: null,
          ...(rating ? { rating } : {}),
        };

        const orderBy =
          sort === 'highest'
            ? [{ rating: 'desc' as const }, { createdAt: 'desc' as const }]
            : sort === 'lowest'
              ? [{ rating: 'asc' as const }, { createdAt: 'desc' as const }]
              : [{ createdAt: 'desc' as const }];

        const [reviews, total, grouped] = await Promise.all([
          this.prisma.review.findMany({
            where,
            orderBy,
            skip,
            take: safeLimit,
            include: {
              author: { select: { firstName: true, lastName: true } },
              serviceRequest: {
                include: { profession: { select: { name: true } } },
              },
            },
          }),
          this.prisma.review.count({ where }),
          this.prisma.review.groupBy({
            by: ['rating'],
            where: {
              targetId: worker.userId,
              status: ReviewStatus.APPROVED,
              deletedAt: null,
            },
            _count: { _all: true },
          }),
        ]);

        const summary = this.buildSummary(grouped);

        const paginated = createPaginatedResponse(
          reviews.map((review) => ({
            id: review.id,
            rating: review.rating,
            title: review.title,
            comment: review.comment,
            authorName: this.abbreviateName(
              review.author.firstName,
              review.author.lastName,
            ),
            professionName: review.serviceRequest.profession?.name,
            workerResponse: review.workerResponse,
            workerRespondedAt: review.workerRespondedAt,
            helpfulCount: review.helpfulCount,
            createdAt: review.createdAt,
          })),
          Math.max(page, 1),
          safeLimit,
          total,
        );

        return { ...paginated, summary };
      },
    );
  }

  /**
   * Reviews written by the signed-in customer.
   */
  @Trace('Listing the reviews that the user wrote')
  async getAuthoredReviews(userId: string) {
    const reviews = await this.prisma.review.findMany({
      where: { authorId: userId, deletedAt: null },
      orderBy: { createdAt: 'desc' },
      include: {
        target: { select: { firstName: true, lastName: true } },
        serviceRequest: { select: { title: true, requestNumber: true } },
      },
    });

    return reviews.map((review) => ({
      id: review.id,
      rating: review.rating,
      title: review.title,
      comment: review.comment,
      status: review.status,
      workerName: this.abbreviateName(
        review.target.firstName,
        review.target.lastName,
      ),
      requestTitle: review.serviceRequest.title,
      requestNumber: review.serviceRequest.requestNumber,
      workerResponse: review.workerResponse,
      createdAt: review.createdAt,
    }));
  }

  /**
   * Reviews received by the signed-in worker, including ones awaiting
   * moderation so the worker knows what is pending.
   */
  @Trace('Listing the reviews that the worker received')
  async getReceivedReviews(workerUserId: string, page = 1, limit = 20) {
    const safeLimit = Math.min(Math.max(limit, 1), 50);
    const where = { targetId: workerUserId, deletedAt: null };

    const [reviews, total] = await Promise.all([
      this.prisma.review.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (Math.max(page, 1) - 1) * safeLimit,
        take: safeLimit,
        include: {
          author: { select: { firstName: true, lastName: true } },
          serviceRequest: {
            include: { profession: { select: { name: true } } },
          },
        },
      }),
      this.prisma.review.count({ where }),
    ]);

    const paginated = createPaginatedResponse(
      reviews.map((review) => ({
        id: review.id,
        rating: review.rating,
        title: review.title,
        comment: review.comment,
        status: review.status,
        authorName: this.abbreviateName(
          review.author.firstName,
          review.author.lastName,
        ),
        professionName: review.serviceRequest.profession?.name,
        workerResponse: review.workerResponse,
        createdAt: review.createdAt,
      })),
      Math.max(page, 1),
      safeLimit,
      total,
    );

    return paginated;
  }

  /**
   * Moderation queue for admins.
   */
  @Trace('Listing reviews for the admin')
  async listReviewsForAdmin(
    status?: string,
    page = 1,
    limit = 20,
    search?: string,
  ) {
    const validStatuses = Object.values(ReviewStatus) as string[];
    const safePage = Number.isFinite(page) ? Math.max(1, Math.floor(page)) : 1;
    const safeLimit = Number.isFinite(limit)
      ? Math.min(100, Math.max(1, Math.floor(limit)))
      : 20;
    const normalizedSearch = search?.trim();
    const where: any = { deletedAt: null };

    if (status && validStatuses.includes(status)) {
      where.status = status;
    }
    if (normalizedSearch) {
      where.OR = [
        { title: { contains: normalizedSearch, mode: 'insensitive' } },
        { comment: { contains: normalizedSearch, mode: 'insensitive' } },
        {
          author: {
            firstName: { contains: normalizedSearch, mode: 'insensitive' },
          },
        },
        {
          author: {
            lastName: { contains: normalizedSearch, mode: 'insensitive' },
          },
        },
        {
          author: {
            phone: { contains: normalizedSearch, mode: 'insensitive' },
          },
        },
        {
          target: {
            firstName: { contains: normalizedSearch, mode: 'insensitive' },
          },
        },
        {
          target: {
            lastName: { contains: normalizedSearch, mode: 'insensitive' },
          },
        },
        {
          target: {
            phone: { contains: normalizedSearch, mode: 'insensitive' },
          },
        },
        {
          serviceRequest: {
            requestNumber: { contains: normalizedSearch, mode: 'insensitive' },
          },
        },
        {
          serviceRequest: {
            title: { contains: normalizedSearch, mode: 'insensitive' },
          },
        },
      ];
    }

    const [reviews, total] = await Promise.all([
      this.prisma.review.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (safePage - 1) * safeLimit,
        take: safeLimit,
        include: {
          author: { select: { firstName: true, lastName: true, phone: true } },
          target: { select: { firstName: true, lastName: true, phone: true } },
          serviceRequest: { select: { title: true, requestNumber: true } },
        },
      }),
      this.prisma.review.count({ where }),
    ]);

    const paginated = createPaginatedResponse(
      reviews.map((review) => ({
        id: review.id,
        rating: review.rating,
        title: review.title,
        comment: review.comment,
        status: review.status,
        reportCount: review.reportCount,
        moderationNote: review.moderationNote,
        authorName: `${review.author.firstName} ${
          review.author.lastName || ''
        }`.trim(),
        authorPhone: review.author.phone,
        workerName: `${review.target.firstName} ${
          review.target.lastName || ''
        }`.trim(),
        workerPhone: review.target.phone,
        requestTitle: review.serviceRequest.title,
        requestNumber: review.serviceRequest.requestNumber,
        createdAt: review.createdAt,
      })),
      safePage,
      safeLimit,
      total,
    );

    return paginated;
  }

  /**
   * Can the signed-in customer review this request?
   */
  @Trace('Checking if the user can review this job')
  async getEligibility(serviceRequestId: string, userId: string) {
    const request = await this.prisma.serviceRequest.findUnique({
      where: { id: serviceRequestId },
      include: { review: true },
    });

    if (!request) {
      throw new NotFoundException('Service request not found');
    }

    if (request.userId !== userId) {
      return { canReview: false, reason: 'This request is not yours' };
    }

    if (request.status !== ServiceRequestStatus.COMPLETED) {
      return { canReview: false, reason: 'The job must be completed first' };
    }

    if (request.review) {
      return { canReview: false, reason: 'You already reviewed this request' };
    }

    if (!request.workerId) {
      return { canReview: false, reason: 'No worker assigned to this request' };
    }

    if (this.isOutsideWindow(request.completedAt)) {
      return {
        canReview: false,
        reason: `Reviews are accepted within ${REVIEW_WINDOW_DAYS} days of completion`,
      };
    }

    return { canReview: true, reason: null };
  }

  // ============================================
  // WRITE
  // ============================================

  /**
   * Create a review for a completed service request.
   */
  @Trace('Saving a new review')
  async createReview(userId: string, dto: CreateReviewDto) {
    const serviceRequest = await this.prisma.serviceRequest.findUnique({
      where: { id: dto.serviceRequestId },
      include: { review: true },
    });

    if (!serviceRequest) {
      throw new NotFoundException('Service request not found');
    }

    if (serviceRequest.userId !== userId) {
      throw new ForbiddenException(
        'You can only review your own service requests',
      );
    }

    if (serviceRequest.status !== ServiceRequestStatus.COMPLETED) {
      throw new BadRequestException(
        'Can only review completed service requests',
      );
    }

    if (serviceRequest.review) {
      throw new ConflictException(
        'You have already reviewed this service request',
      );
    }

    if (!serviceRequest.workerId) {
      throw new BadRequestException('No worker assigned to this request');
    }

    if (serviceRequest.workerId === userId) {
      throw new ForbiddenException('You cannot review yourself');
    }

    if (this.isOutsideWindow(serviceRequest.completedAt)) {
      throw new BadRequestException(
        `Reviews are accepted within ${REVIEW_WINDOW_DAYS} days of completion`,
      );
    }

    const comment = dto.comment?.trim() || undefined;
    const title = dto.title?.trim() || undefined;

    if (comment && looksLikeSpam(comment)) {
      throw new BadRequestException(
        'Your review looks like spam (links or contact details). Please remove them and try again.',
      );
    }

    // Clean reviews publish immediately; reports move them to FLAGGED later.
    const status = ReviewStatus.APPROVED;

    const review = await this.prisma.review.create({
      data: {
        serviceRequestId: serviceRequest.id,
        authorId: userId,
        targetId: serviceRequest.workerId,
        rating: dto.rating,
        title,
        comment,
        status,
        isVerifiedPurchase: true,
      },
      include: {
        author: { select: { firstName: true, lastName: true } },
      },
    });

    // Cached rating aggregates are always derived from APPROVED reviews.
    await this.workersService.recomputeRatingAggregates(
      serviceRequest.workerId,
    );
    await this.invalidateReviewCache();

    await this.notifications.notify({
      userId: serviceRequest.workerId,
      type: NotificationType.NEW_REVIEW,
      title: `New ${dto.rating}-star review`,
      message: `${review.author.firstName} reviewed "${serviceRequest.title}". Reply to build trust.`,
      data: {
        reviewId: review.id,
        requestId: serviceRequest.id,
        rating: dto.rating,
      },
    });

    this.logger.log(
      `Review ${review.id} created by ${userId} for worker ${serviceRequest.workerId} ` +
        `(rating=${dto.rating}, request=${serviceRequest.requestNumber})`,
    );

    return review;
  }

  /**
   * Worker responds to a review they received.
   */
  @Trace('Saving the worker answer to a review')
  async respondToReview(
    reviewId: string,
    workerUserId: string,
    dto: WorkerResponseDto,
  ) {
    const review = await this.prisma.review.findUnique({
      where: { id: reviewId },
    });

    if (!review) {
      throw new NotFoundException('Review not found');
    }

    if (review.targetId !== workerUserId) {
      throw new ForbiddenException('You can only respond to your own reviews');
    }

    if (review.status !== ReviewStatus.APPROVED) {
      throw new BadRequestException(
        'You can only respond to published reviews',
      );
    }

    if (review.workerResponse) {
      throw new ConflictException('You have already responded to this review');
    }

    const updated = await this.prisma.review.update({
      where: { id: reviewId },
      data: {
        workerResponse: dto.response,
        workerRespondedAt: new Date(),
      },
    });

    await this.invalidateReviewCache();
    this.logger.log(`Worker ${workerUserId} responded to review ${reviewId}`);

    return updated;
  }

  /**
   * Mark a review helpful (one row per user, so counts cannot be inflated).
   */
  @Trace('Marking a review as helpful')
  async markHelpful(reviewId: string, userId: string) {
    const review = await this.prisma.review.findUnique({
      where: { id: reviewId },
    });

    if (!review) {
      throw new NotFoundException('Review not found');
    }

    // The helpful row and the counter are one unit: if the counter increment
    // failed, a retry would be rejected as a duplicate while the count stayed
    // wrong.
    try {
      await this.prisma.$transaction(async (tx) => {
        await tx.reviewHelpful.create({ data: { reviewId, userId } });
        await tx.review.update({
          where: { id: reviewId },
          data: { helpfulCount: { increment: 1 } },
        });
      });
    } catch (error: any) {
      if (error?.code === 'P2002') {
        throw new ConflictException(
          'You have already marked this review as helpful',
        );
      }
      throw error;
    }

    await this.invalidateReviewCache();
    return { success: true };
  }

  /**
   * Report a review. Two distinct reporters flag it for moderation.
   */
  @Trace('Reporting a review to the admin')
  async reportReview(reviewId: string, userId: string, reason?: string) {
    const review = await this.prisma.review.findUnique({
      where: { id: reviewId },
    });

    if (!review) {
      throw new NotFoundException('Review not found');
    }

    // Record the report, recount and (maybe) flag the review in one unit so the
    // report count can never drift from the stored reports.
    const { reportCount, shouldFlag } = await this.prisma.$transaction(
      async (tx) => {
        try {
          await tx.reviewReport.create({
            data: { reviewId, reporterId: userId, reason },
          });
        } catch (error: any) {
          if (error?.code === 'P2002') {
            throw new ConflictException(
              'You have already reported this review',
            );
          }
          throw error;
        }

        const nextReportCount = await tx.reviewReport.count({
          where: { reviewId },
        });
        const flag =
          nextReportCount >= 2 && review.status === ReviewStatus.APPROVED;

        await tx.review.update({
          where: { id: reviewId },
          data: {
            reportCount: nextReportCount,
            ...(flag ? { status: ReviewStatus.FLAGGED } : {}),
          },
        });

        return { reportCount: nextReportCount, shouldFlag: flag };
      },
    );

    if (shouldFlag) {
      await this.workersService.recomputeRatingAggregates(review.targetId);
      this.logger.warn(
        `Review ${reviewId} flagged for moderation after ${reportCount} reports`,
      );
    } else {
      this.logger.log(
        `Review ${reviewId} reported by ${userId} (count=${reportCount})`,
      );
    }

    if (shouldFlag) {
      await this.invalidateReviewCache();
    }
    return { success: true, reportCount };
  }

  /**
   * Admin moderation decision.
   */
  @Trace('Saving the moderation decision of a review')
  async moderateReview(
    reviewId: string,
    adminId: string,
    dto: ModerateReviewDto,
  ) {
    const review = await this.prisma.review.findUnique({
      where: { id: reviewId },
    });

    if (!review) {
      throw new NotFoundException('Review not found');
    }

    const nextStatus =
      dto.action === 'remove' ? ReviewStatus.REMOVED : ReviewStatus.APPROVED;

    if (nextStatus === review.status) {
      throw new BadRequestException(
        `Review is already ${review.status.toLowerCase()}`,
      );
    }

    if (dto.action === 'remove' && !dto.note) {
      throw new BadRequestException('A reason is required to remove a review');
    }

    // The moderation decision and its audit trail always go together.
    const updated = await this.prisma.$transaction(async (tx) => {
      const moderated = await tx.review.update({
        where: { id: reviewId },
        data: {
          status: nextStatus,
          moderatedById: adminId,
          moderatedAt: new Date(),
          moderationNote: dto.note ?? null,
          ...(nextStatus === ReviewStatus.APPROVED ? { reportCount: 0 } : {}),
        },
      });

      await tx.auditLog.create({
        data: {
          userId: review.targetId,
          performedById: adminId,
          action: AuditAction.MODERATE,
          entityType: 'Review',
          entityId: reviewId,
          oldValue: { status: review.status },
          newValue: { status: nextStatus, note: dto.note ?? null },
        },
      });

      return moderated;
    });

    await this.workersService.recomputeRatingAggregates(review.targetId);
    await this.invalidateReviewCache();

    this.logger.log(
      `Review ${reviewId} moderated by admin ${adminId}: ${review.status} -> ${nextStatus}` +
        `${dto.note ? ` (${dto.note})` : ''}`,
    );

    return updated;
  }

  // ============================================
  // FEATURED & AI REVIEW DIGEST
  // ============================================

  @Trace('Listing the featured reviews')
  async getFeaturedReviews(limit = 3) {
    return this.cacheStore.rememberFeaturedReviews(limit, 300, async () => {
      const reviews = await this.prisma.review.findMany({
        where: {
          status: ReviewStatus.APPROVED,
          deletedAt: null,
          rating: { gte: 4 },
          comment: { not: null },
        },
        orderBy: [{ rating: 'desc' }, { createdAt: 'desc' }],
        take: 15,
        include: {
          author: { select: { firstName: true, lastName: true } },
          serviceRequest: {
            include: { profession: { select: { name: true } } },
          },
        },
      });

      const featured = reviews
        .filter((r) => (r.comment?.trim().length ?? 0) >= 20)
        .slice(0, limit)
        .map((r) => ({
          id: r.id,
          rating: r.rating,
          comment: r.comment!.trim(),
          authorName: this.abbreviateName(
            r.author.firstName,
            r.author.lastName,
          ),
          professionName:
            r.serviceRequest.profession?.name ?? 'Local professional',
          createdAt: r.createdAt,
        }));

      return featured;
    });
  }

  @Trace('Building the review summary of a worker')
  async getWorkerReviewDigest(workerIdOrUserId: string) {
    const worker = await this.resolveWorker(workerIdOrUserId);
    return this.cacheStore.rememberReviewDigest(
      worker.id,
      6 * 3600,
      async () => {
        const reviews = await this.prisma.review.findMany({
          where: {
            targetId: worker.userId,
            status: ReviewStatus.APPROVED,
            deletedAt: null,
          },
          orderBy: { createdAt: 'desc' },
          take: 40,
          select: { rating: true, comment: true },
        });

        if (reviews.length === 0) {
          return {
            totalReviews: 0,
            averageRating: 0,
            highlights: [],
            summary: 'No verified reviews yet.',
          };
        }

        const totalReviews = reviews.length;
        const averageRating = parseFloat(
          (
            reviews.reduce((sum, r) => sum + r.rating, 0) / totalReviews
          ).toFixed(1),
        );

        const themePatterns: Array<{ label: string; regex: RegExp }> = [
          {
            label: 'On time',
            regex: /\b(on time|punctual|quick|fast|prompt|time par|jaldi)\b/i,
          },
          {
            label: 'Fair pricing',
            regex:
              /\b(fair|reasonable|affordable|honest|sahi rate|kam paisa)\b/i,
          },
          { label: 'Clean work', regex: /\b(clean|neat|tidy|saaf|safai)\b/i },
          {
            label: 'Skilled & thorough',
            regex:
              /\b(skilled|expert|professional|thorough|fixed|perfect|badiya|accha)\b/i,
          },
          {
            label: 'Polite & trustworthy',
            regex: /\b(polite|friendly|respectful|helpful|trust|courteous)\b/i,
          },
        ];

        const joined = reviews.map((r) => r.comment ?? '').join(' ');
        const highlights = themePatterns
          .filter((t) => t.regex.test(joined))
          .map((t) => t.label)
          .slice(0, 3);

        const positiveShare = Math.round(
          (reviews.filter((r) => r.rating >= 4).length / totalReviews) * 100,
        );
        const summary =
          highlights.length > 0
            ? `${positiveShare}% of ${totalReviews} customers rated ${averageRating}/5, praising: ${highlights.join(
                ', ',
              )}.`
            : `${positiveShare}% of ${totalReviews} recent customers rated this professional 4★ or above (avg ${averageRating}/5).`;

        const digest = {
          totalReviews,
          averageRating,
          highlights,
          summary,
        };
        return digest;
      },
    );
  }

  // ============================================
  // HELPERS
  // ============================================

  private async invalidateReviewCache() {
    await this.cacheStore.invalidateReviews();
  }

  private async resolveWorker(workerIdOrUserId: string) {
    const worker = await this.prisma.workerProfile.findFirst({
      where: { OR: [{ id: workerIdOrUserId }, { userId: workerIdOrUserId }] },
      select: { id: true, userId: true },
    });

    if (!worker) {
      throw new NotFoundException('Worker not found');
    }

    return worker;
  }

  private buildSummary(
    grouped: Array<{ rating: number; _count: { _all: number } }>,
  ): ReviewSummary {
    const distribution = emptyDistribution();
    let totalReviews = 0;
    let ratingSum = 0;

    for (const row of grouped) {
      const key = String(row.rating) as keyof ReviewSummary['distribution'];
      if (distribution[key] !== undefined) {
        distribution[key] = row._count._all;
      }
      totalReviews += row._count._all;
      ratingSum += row.rating * row._count._all;
    }

    return {
      averageRating:
        totalReviews > 0
          ? parseFloat((ratingSum / totalReviews).toFixed(2))
          : 0,
      totalReviews,
      distribution,
    };
  }

  /** Public reviews show an abbreviated surname: "Ramesh K." */
  private abbreviateName(firstName: string, lastName?: string | null) {
    const trimmed = `${firstName || ''} ${lastName || ''}`.trim();
    if (!lastName) return trimmed || 'Anonymous';
    return `${firstName} ${lastName.charAt(0).toUpperCase()}.`.trim();
  }

  private isOutsideWindow(completedAt?: Date | null) {
    if (!completedAt) return false;
    const days = (Date.now() - completedAt.getTime()) / (1000 * 60 * 60 * 24);
    return days > REVIEW_WINDOW_DAYS;
  }
}
