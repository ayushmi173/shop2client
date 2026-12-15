import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma';
import { CacheStore, RedisKeys, RedisService } from '../redis';
import {
  Prisma,
  VerificationStatus,
  DayOfWeek,
  ReviewStatus,
  SubscriptionStatus,
  SubscriptionTier,
  ServiceRequestStatus,
} from '@prisma/client';
import type {
  WorkerSearchDto,
  UpdateWorkerProfileDto,
  UpdateWorkerDocumentsDto,
  UpdateAvailabilityDto,
  AddProfessionDto,
  RecordWorkerCallDto,
  WorkerListItem,
  WorkerDetail,
} from './dto';
import { createPaginatedResponse, PaginatedResponse } from '../common';
import { optimizeDataUrlImages } from '../common/images/image-optimizer';
import { SubscriptionService } from '../subscription/subscription.service';
import {
  calculateLeaderboardQualityScore,
  getLeaderboardPeriodBounds,
  LEADERBOARD_MIN_COMPLETED_JOBS,
  LEADERBOARD_MIN_REVIEWS,
  LeaderboardPeriod,
} from './leaderboard.utils';
import { createLogger } from '../common/logger/app-logger';
import { Trace } from '../common/logger/trace.decorator';

@Injectable()
export class WorkersService {
  private readonly logger = createLogger(WorkersService.name);

  // Trust Score Weights
  private readonly RATING_WEIGHT = 0.6;
  private readonly JOBS_WEIGHT = 0.3;
  private readonly VERIFICATION_WEIGHT = 0.1;
  private readonly MAX_JOBS_FOR_NORMALIZATION = 100;

  constructor(
    private prisma: PrismaService,
    private redis: RedisService,
    private cacheStore: CacheStore,
    private subscription: SubscriptionService,
  ) {}

  // ============================================
  // WORKER DISCOVERY
  // ============================================

  @Trace('Recording a call event of a worker')
  async recordCallEvent(workerId: string, dto: RecordWorkerCallDto) {
    const request = await this.prisma.serviceRequest.findFirst({
      where: {
        id: dto.requestId,
        workerId,
        status: {
          in: [ServiceRequestStatus.ACCEPTED, ServiceRequestStatus.IN_PROGRESS],
        },
      },
      select: { id: true },
    });
    if (!request) {
      throw new BadRequestException(
        'Calls can only be logged for your accepted jobs',
      );
    }

    return this.prisma.workerCallEvent.create({
      data: { workerId, requestId: request.id },
      select: { id: true, requestId: true, createdAt: true },
    });
  }

  @Trace('Getting the call statistics of a worker')
  async getCallStats(workerId: string) {
    const since = new Date();
    since.setDate(since.getDate() - 7);
    const [totalCalls, callsLast7Days] = await Promise.all([
      this.prisma.workerCallEvent.count({ where: { workerId } }),
      this.prisma.workerCallEvent.count({
        where: { workerId, createdAt: { gte: since } },
      }),
    ]);
    return { totalCalls, callsLast7Days };
  }

  @Trace('Building the worker leaderboard')
  async getLeaderboard(
    period: LeaderboardPeriod,
    professionSlug?: string,
    city?: string,
  ) {
    return this.cacheStore.rememberLeaderboard(
      period,
      professionSlug,
      city,
      300,
      () => this.buildLeaderboard(period, professionSlug, city),
    );
  }

  private async buildLeaderboard(
    period: LeaderboardPeriod,
    professionSlug?: string,
    city?: string,
  ) {
    const {
      start,
      endExclusive,
      end: periodEnd,
    } = getLeaderboardPeriodBounds(period);

    const profiles = await this.prisma.workerProfile.findMany({
      where: {
        leaderboardOptIn: true,
        deletedAt: null,
        verificationStatus: VerificationStatus.VERIFIED,
        user: {
          isActive: true,
          isBlocked: false,
          deletedAt: null,
          ...(city
            ? {
                location: {
                  is: { city: { contains: city.trim(), mode: 'insensitive' } },
                },
              }
            : {}),
        },
        ...(professionSlug
          ? {
              professions: {
                some: { profession: { slug: professionSlug, isActive: true } },
              },
            }
          : {}),
      },
      select: {
        id: true,
        userId: true,
        user: {
          select: {
            firstName: true,
            lastName: true,
            avatarUrl: true,
            location: { select: { city: true, state: true } },
          },
        },
        professions: {
          where: { profession: { isActive: true } },
          select: {
            isPrimary: true,
            profession: { select: { name: true, slug: true } },
          },
        },
      },
    });
    const userIds = profiles.map((profile) => profile.userId);
    if (!userIds.length) {
      return {
        period,
        start: start.toISOString(),
        end: periodEnd.toISOString(),
        minimumCompletedJobs: LEADERBOARD_MIN_COMPLETED_JOBS,
        minimumReviews: LEADERBOARD_MIN_REVIEWS,
        entries: [],
      };
    }

    const [jobCounts, reviewStats] = await Promise.all([
      this.prisma.serviceRequest.groupBy({
        by: ['workerId'],
        where: {
          workerId: { in: userIds },
          status: ServiceRequestStatus.COMPLETED,
          deletedAt: null,
          completedAt: { gte: start, lt: endExclusive },
        },
        _count: { _all: true },
      }),
      this.prisma.review.groupBy({
        by: ['targetId'],
        where: {
          targetId: { in: userIds },
          status: ReviewStatus.APPROVED,
          deletedAt: null,
          serviceRequest: {
            status: ServiceRequestStatus.COMPLETED,
            completedAt: { gte: start, lt: endExclusive },
            deletedAt: null,
          },
        },
        _avg: { rating: true },
        _count: { _all: true },
      }),
    ]);
    const jobsByUser = new Map(
      jobCounts
        .filter((row) => row.workerId)
        .map((row) => [row.workerId!, row._count._all]),
    );
    const reviewsByUser = new Map(
      reviewStats.map((row) => [row.targetId, row]),
    );
    const entries = profiles
      .map((profile) => {
        const completedJobs = jobsByUser.get(profile.userId) ?? 0;
        const stats = reviewsByUser.get(profile.userId);
        const reviewCount = stats?._count._all ?? 0;
        if (
          completedJobs < LEADERBOARD_MIN_COMPLETED_JOBS ||
          reviewCount < LEADERBOARD_MIN_REVIEWS
        )
          return null;
        const averageRating = Number((stats?._avg.rating ?? 0).toFixed(2));
        const qualityScore = calculateLeaderboardQualityScore(
          averageRating,
          reviewCount,
        );
        const profession =
          profile.professions.find((item) => item.isPrimary) ??
          profile.professions[0];
        return {
          workerId: profile.id,
          name: [profile.user.firstName, profile.user.lastName]
            .filter(Boolean)
            .join(' '),
          avatarUrl: profile.user.avatarUrl,
          profession: profession?.profession ?? null,
          location: profile.user.location,
          completedJobs,
          averageRating,
          reviewCount,
          qualityScore,
        };
      })
      .filter((entry): entry is NonNullable<typeof entry> => entry !== null)
      .sort(
        (a, b) =>
          b.qualityScore - a.qualityScore ||
          b.averageRating - a.averageRating ||
          b.completedJobs - a.completedJobs ||
          b.reviewCount - a.reviewCount,
      )
      .slice(0, 100)
      .map((entry, index) => ({ ...entry, rank: index + 1 }));

    return {
      period,
      start: start.toISOString(),
      end: periodEnd.toISOString(),
      minimumCompletedJobs: LEADERBOARD_MIN_COMPLETED_JOBS,
      minimumReviews: LEADERBOARD_MIN_REVIEWS,
      entries,
    };
  }

  /**
   * Search workers with geo-based filtering
   */
  @Trace('Searching workers that match the filter')
  async searchWorkers(
    dto: WorkerSearchDto,
  ): Promise<PaginatedResponse<WorkerListItem>> {
    const { page, limit, sortBy, sortOrder, radiusKm } = dto;
    const skip = (page - 1) * limit;

    // Try cache for popular searches
    if (dto.city && dto.latitude === undefined) {
      const cached =
        await this.cacheStore.getWorkerSearch<
          PaginatedResponse<WorkerListItem>
        >(dto);
      if (cached) {
        this.logger.debug('Cache hit for worker search');
        return cached;
      }
    }

    // Build where clause
    const where: Prisma.WorkerProfileWhereInput = {
      deletedAt: null,
      user: {
        isActive: true,
        isBlocked: false,
        deletedAt: null,
      },
    };

    // Filter by verification status
    if (dto.isVerified !== undefined) {
      where.verificationStatus = dto.isVerified
        ? VerificationStatus.VERIFIED
        : { not: VerificationStatus.VERIFIED };
    }

    // Filter by availability
    if (dto.isAvailable !== undefined) {
      where.isAvailable = dto.isAvailable;
    }

    if (dto.emergencyAvailable !== undefined) {
      where.emergencyAvailable = dto.emergencyAvailable;
    }

    // Filter by rating
    if (dto.minRating !== undefined) {
      where.averageRating = { gte: dto.minRating };
    }

    // Filter by experience
    if (dto.minExperience !== undefined) {
      where.experience = { gte: dto.minExperience };
    }

    // Filter by hourly rate
    if (dto.maxHourlyRate !== undefined) {
      where.hourlyRate = { lte: dto.maxHourlyRate };
    }

    // Free-text search across worker name, bio, and profession
    if (dto.search) {
      where.OR = [
        { user: { firstName: { contains: dto.search, mode: 'insensitive' } } },
        { user: { lastName: { contains: dto.search, mode: 'insensitive' } } },
        { bio: { contains: dto.search, mode: 'insensitive' } },
        {
          professions: {
            some: {
              profession: {
                name: { contains: dto.search, mode: 'insensitive' },
              },
            },
          },
        },
        {
          professions: {
            some: {
              profession: {
                slug: { contains: dto.search, mode: 'insensitive' },
              },
            },
          },
        },
      ];
    }

    // Filter by profession
    if (dto.professionId || dto.professionSlug) {
      where.professions = {
        some: dto.professionId
          ? { professionId: dto.professionId }
          : { profession: { slug: dto.professionSlug } },
      };
    }

    // Filter by city (if no geo-coordinates provided)
    if (
      dto.city &&
      (dto.latitude === undefined || dto.longitude === undefined)
    ) {
      where.user = {
        ...(where.user as object),
        location: { city: { contains: dto.city, mode: 'insensitive' } },
      };
    }

    // Get worker IDs within radius if geo-coordinates provided
    const hasCoords = dto.latitude !== undefined && dto.longitude !== undefined;
    let nearbyWorkerIds: string[] | null = null;
    let useInMemoryDistanceFilter = false;
    if (hasCoords) {
      nearbyWorkerIds = await this.redis.geoRadius(
        RedisKeys.workersGeo,
        dto.longitude!,
        dto.latitude!,
        radiusKm,
        500, // Max 500 workers
      );

      if (nearbyWorkerIds.length > 0) {
        where.userId = { in: nearbyWorkerIds };
      } else {
        // Redis geo index can be empty (e.g. freshly seeded data).
        // Fall back to filtering by distance in memory instead of returning nothing.
        useInMemoryDistanceFilter = true;
      }
    }

    // Build order by
    let orderBy: Prisma.WorkerProfileOrderByWithRelationInput = {};
    switch (sortBy) {
      case 'rating':
        orderBy = { averageRating: sortOrder };
        break;
      case 'trustScore':
        orderBy = { trustScore: sortOrder };
        break;
      case 'price':
        orderBy = { hourlyRate: sortOrder };
        break;
      case 'experience':
        orderBy = { experience: sortOrder };
        break;
      case 'distance':
        orderBy = { trustScore: 'desc' };
        break;
      default:
        orderBy = { trustScore: 'desc' };
    }

    // Get total count
    let totalItems = await this.prisma.workerProfile.count({ where });

    // Get workers with subscription info for tier-based highlighting
    const workers = await this.prisma.workerProfile.findMany({
      where,
      orderBy,
      skip: useInMemoryDistanceFilter || sortBy === 'trustScore' ? 0 : skip,
      take: useInMemoryDistanceFilter || sortBy === 'trustScore' ? 500 : limit,
      include: {
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            avatarUrl: true,
            subscriptions: {
              where: { status: SubscriptionStatus.ACTIVE },
              orderBy: { createdAt: 'desc' },
              take: 1,
              select: {
                id: true,
                tier: true,
                status: true,
                endsAt: true,
              },
            },
            location: {
              select: {
                latitude: true,
                longitude: true,
                city: true,
                state: true,
              },
            },
          },
        },
        professions: {
          include: {
            profession: {
              select: {
                id: true,
                name: true,
                slug: true,
              },
            },
          },
        },
        workerTags: {
          select: { tag: true },
        },
      } as any,
    });

    // Calculate distances if geo-coordinates provided
    let workersWithDistance = workers.map((worker: any) => {
      let distance: number | undefined;

      if (hasCoords && worker.user?.location) {
        distance = this.calculateDistance(
          dto.latitude!,
          dto.longitude!,
          worker.user.location.latitude,
          worker.user.location.longitude,
        );
      }

      return this.mapToWorkerListItem(worker, distance, false);
    });

    // If the Redis geo index had no matches, apply the radius filter from
    // stored coordinates so location search still works.
    if (useInMemoryDistanceFilter) {
      workersWithDistance = workersWithDistance.filter(
        (worker) =>
          worker.distance !== undefined && worker.distance <= radiusKm,
      );
      totalItems = workersWithDistance.length;
    }

    // Sort by distance if requested
    if (sortBy === 'distance' && hasCoords) {
      workersWithDistance.sort((a, b) => {
        const distA = a.distance ?? Infinity;
        const distB = b.distance ?? Infinity;
        return sortOrder === 'asc' ? distA - distB : distB - distA;
      });
    }

    // Only prioritize paid subscription tiers when sorting by default relevance
    // (`trustScore`) so explicit sorts (`distance`, `price`, `rating`, `experience`)
    // remain accurate.
    if (sortBy === 'trustScore') {
      workersWithDistance.sort((a, b) => {
        const tierA = (a.subscriptionTier ?? null) as SubscriptionTier | null;
        const tierB = (b.subscriptionTier ?? null) as SubscriptionTier | null;
        const priorityA = this.subscription.getTierPriority(tierA);
        const priorityB = this.subscription.getTierPriority(tierB);
        if (priorityA !== priorityB) {
          return priorityB - priorityA;
        }
        return 0;
      });
    }

    const manualPagination =
      useInMemoryDistanceFilter || sortBy === 'trustScore';
    const pagedWorkers = manualPagination
      ? workersWithDistance.slice(skip, skip + limit)
      : workersWithDistance;

    const result = createPaginatedResponse(
      pagedWorkers,
      page,
      limit,
      totalItems,
    );

    this.logger.debug(
      `Worker search returned ${pagedWorkers.length}/${totalItems} results ` +
        `(page=${page}, limit=${limit}, sort=${sortBy ?? 'trustScore'})`,
    );

    // Cache popular city searches for 5 minutes
    if (dto.city && !hasCoords && totalItems > 0) {
      await this.cacheStore.setWorkerSearch(dto, result, 300);
    }

    return result;
  }

  /**
   * Get worker by ID
   */
  @Trace('Getting the profile of a worker')
  async getWorkerById(
    workerId: string,
    includePrivateContact = false,
  ): Promise<WorkerDetail> {
    // Try cache first
    const cached =
      await this.cacheStore.getWorkerDetail<WorkerDetail>(workerId);
    if (cached) {
      await this.recordProfileView(workerId);
      return includePrivateContact
        ? cached
        : { ...cached, user: { ...cached.user, phone: undefined } };
    }

    const worker = await this.prisma.workerProfile.findFirst({
      where: {
        id: workerId,
        deletedAt: null,
        user: { isActive: true, isBlocked: false, deletedAt: null },
      },
      include: {
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            avatarUrl: true,
            phone: true,
            subscriptions: {
              where: { status: SubscriptionStatus.ACTIVE },
              orderBy: { createdAt: 'desc' },
              take: 1,
              select: {
                id: true,
                tier: true,
                status: true,
                endsAt: true,
              },
            },
            location: {
              select: {
                city: true,
                state: true,
                latitude: true,
                longitude: true,
              },
            },
          },
        },
        professions: {
          include: {
            profession: {
              select: {
                id: true,
                name: true,
                slug: true,
              },
            },
          },
        },
        availabilitySlots: {
          where: { isActive: true },
          orderBy: { dayOfWeek: 'asc' },
        },
        workerTags: {
          select: { tag: true },
        },
      } as any,
    });

    if (!worker) {
      throw new NotFoundException('Worker not found');
    }

    // Get recent reviews
    const recentReviews = await this.prisma.review.findMany({
      where: {
        targetId: worker.userId,
        status: 'APPROVED',
        deletedAt: null,
      },
      orderBy: { createdAt: 'desc' },
      take: 5,
      select: {
        id: true,
        rating: true,
        comment: true,
        createdAt: true,
        author: {
          select: {
            firstName: true,
            lastName: true,
          },
        },
      },
    });

    const result = this.mapToWorkerDetail(worker, recentReviews);

    // Cache for 10 minutes
    await this.cacheStore.setWorkerDetail(workerId, result, 600);

    await Promise.all([this.recordProfileView(workerId)]);

    return includePrivateContact
      ? result
      : { ...result, user: { ...result.user, phone: undefined } };
  }

  /**
   * Return a worker's phone number only for signed-in users so unauthenticated
   * crawlers cannot scrape worker numbers from public pages.
   */
  @Trace('Getting the contact number of a worker')
  async getWorkerContact(workerId: string) {
    const worker = await this.prisma.workerProfile.findFirst({
      where: {
        OR: [{ id: workerId }, { userId: workerId }],
        deletedAt: null,
        user: { isActive: true, isBlocked: false, deletedAt: null },
      },
      select: {
        id: true,
        user: { select: { phone: true, firstName: true, lastName: true } },
      },
    });
    if (!worker) {
      throw new NotFoundException('Worker not found');
    }
    return {
      workerId: worker.id,
      phone: worker.user.phone,
      name: [worker.user.firstName, worker.user.lastName]
        .filter(Boolean)
        .join(' '),
    };
  }

  private async recordProfileView(workerId: string) {
    try {
      const client = this.redis.getClient();
      const dayKey = new Date().toISOString().slice(0, 10);
      await Promise.all([
        client.incr(RedisKeys.workerViewsTotal(workerId)),
        client.incr(RedisKeys.workerViewsDay(workerId, dayKey)),
        client.expire(
          RedisKeys.workerViewsDay(workerId, dayKey),
          60 * 60 * 24 * 14,
        ),
      ]);
    } catch {
      // View tracking is non-critical.
    }
  }

  @Trace('Getting the analytics of a worker')
  async getWorkerAnalytics(userId: string) {
    const profile = await this.prisma.workerProfile.findUnique({
      where: { userId },
      select: {
        id: true,
        completedJobs: true,
        totalJobs: true,
        cancelledJobs: true,
        trustScore: true,
      },
    });
    if (!profile) {
      throw new NotFoundException('Worker profile not found');
    }

    const client = this.redis.getClient();
    const dayKeys = Array.from({ length: 7 }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - i);
      return RedisKeys.workerViewsDay(profile.id, d.toISOString().slice(0, 10));
    });

    const [totalViewsRaw, dailyViewsRaw, callStats, requests, earningsAgg] =
      await Promise.all([
        client.get(RedisKeys.workerViewsTotal(profile.id)).catch(() => null),
        client.mget(...dayKeys).catch(() => [] as Array<string | null>),
        this.getCallStats(userId),
        this.prisma.serviceRequest.groupBy({
          by: ['status'],
          where: { workerId: userId, deletedAt: null },
          _count: { _all: true },
        }),
        this.prisma.serviceRequest.aggregate({
          where: {
            workerId: userId,
            status: ServiceRequestStatus.COMPLETED,
            deletedAt: null,
          },
          _sum: { finalPrice: true, estimatedPrice: true },
        }),
      ]);

    const profileViewsTotal = Number(totalViewsRaw ?? 0) || 0;
    const profileViewsLast7Days = (dailyViewsRaw ?? []).reduce(
      (sum, val) => sum + (Number(val ?? 0) || 0),
      0,
    );

    const statusCounts = new Map(
      requests.map((r) => [r.status, r._count._all]),
    );
    const pendingCount = statusCounts.get(ServiceRequestStatus.PENDING) ?? 0;
    const acceptedCount =
      (statusCounts.get(ServiceRequestStatus.ACCEPTED) ?? 0) +
      (statusCounts.get(ServiceRequestStatus.IN_PROGRESS) ?? 0) +
      (statusCounts.get(ServiceRequestStatus.COMPLETED) ?? 0);
    const totalReceived = Array.from(statusCounts.values()).reduce(
      (a, b) => a + b,
      0,
    );
    const acceptanceRate =
      totalReceived > 0 ? Math.round((acceptedCount / totalReceived) * 100) : 0;

    const estimatedEarnings = Number(
      earningsAgg._sum.finalPrice ?? earningsAgg._sum.estimatedPrice ?? 0,
    );

    return {
      profileViewsTotal,
      profileViewsLast7Days,
      callsTotal: callStats.totalCalls,
      callsLast7Days: callStats.callsLast7Days,
      requestsTotal: totalReceived,
      requestsPending: pendingCount,
      requestsAccepted: acceptedCount,
      requestsCompleted: profile.completedJobs,
      acceptanceRate,
      estimatedEarnings,
      trustScore: profile.trustScore,
    };
  }

  /**
   * Get worker by user ID
   */
  @Trace('Getting a worker profile by user ID')
  async getWorkerByUserId(
    userId: string,
  ): Promise<WorkerDetail & { leaderboardOptIn: boolean }> {
    const worker = await this.prisma.workerProfile.findUnique({
      where: { userId },
    });

    if (!worker) {
      throw new NotFoundException('Worker profile not found');
    }

    const details = await this.getWorkerById(worker.id, true);
    return { ...details, leaderboardOptIn: worker.leaderboardOptIn };
  }

  // ============================================
  // WORKER PROFILE MANAGEMENT
  // ============================================

  /**
   * Update worker profile
   */
  @Trace('Updating the worker profile')
  async updateProfile(userId: string, dto: UpdateWorkerProfileDto) {
    const worker = await this.prisma.workerProfile.findUnique({
      where: { userId },
    });

    if (!worker) {
      throw new NotFoundException('Worker profile not found');
    }

    const updated = await this.prisma.workerProfile.update({
      where: { id: worker.id },
      data: {
        ...dto,
        profileComplete: this.isProfileComplete({ ...worker, ...dto }),
      },
    });

    // Invalidate cache
    await this.invalidateWorkerCache(worker.id, userId);

    this.logger.log(`Worker profile ${worker.id} updated by user ${userId}`);

    return updated;
  }

  /**
   * Get the worker's own identity documents (Aadhaar, selfie)
   */
  @Trace('Getting the documents of a worker')
  async getWorkerDocuments(userId: string) {
    const worker = await this.prisma.workerProfile.findUnique({
      where: { userId },
      select: { id: true },
    });

    if (!worker) {
      throw new NotFoundException('Worker profile not found');
    }

    return this.prisma.workerDocument.findMany({
      where: { workerId: worker.id },
      select: {
        id: true,
        documentType: true,
        documentCategory: true,
        documentUrl: true,
        aadhaarNumber: true,
        panNumber: true,
        isVerified: true,
        verifiedAt: true,
        rejectionReason: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Update worker identity documents (Aadhaar, selfie)
   */
  @Trace('Updating the documents of a worker')
  async updateWorkerDocuments(userId: string, dto: UpdateWorkerDocumentsDto) {
    const worker = await this.prisma.workerProfile.findUnique({
      where: { userId },
    });

    if (!worker) {
      throw new NotFoundException('Worker profile not found');
    }

    // Re-encode images before they reach Postgres (cameras produce multi-MB base64).
    const [selfieImage, aadhaarFrontImage, aadhaarBackImage, panImage] =
      await optimizeDataUrlImages([
        { value: dto.selfieImage, kind: 'avatar' },
        { value: dto.aadhaarFrontImage, kind: 'document' },
        { value: dto.aadhaarBackImage, kind: 'document' },
        { value: dto.panImage, kind: 'document' },
      ]);

    type DocumentInput = {
      type: string;
      category: string;
      url: string | null;
      aadhaarNumber?: string;
      panNumber?: string;
    };

    const documentInputs: DocumentInput[] = [
      { type: 'SELFIE', category: 'IDENTITY', url: selfieImage ?? null },
      {
        type: 'AADHAAR_FRONT',
        category: 'IDENTITY',
        url: aadhaarFrontImage ?? null,
        aadhaarNumber: dto.aadhaarNumber,
      },
      {
        type: 'AADHAAR_BACK',
        category: 'IDENTITY',
        url: aadhaarBackImage ?? null,
      },
      {
        type: 'PAN_CARD',
        category: 'IDENTITY',
        url: panImage ?? null,
        panNumber: dto.panNumber,
      },
    ];
    const documents = documentInputs.filter(
      (doc): doc is DocumentInput & { url: string } => Boolean(doc.url),
    );

    // Documents, avatar and verification status describe one submission: if any
    // write fails the worker must not be left with half-updated documents while
    // the profile still claims VERIFIED.
    await this.prisma.$transaction(async (tx) => {
      if (documents.length > 0) {
        // Delete existing documents of these types, then recreate
        const docTypes = documents.map((d) => d.type);
        await tx.workerDocument.deleteMany({
          where: {
            workerId: worker.id,
            documentType: { in: docTypes as any },
          },
        });

        await tx.workerDocument.createMany({
          data: documents.map((doc) => ({
            workerId: worker.id,
            documentType: doc.type as any,
            documentCategory: doc.category as any,
            documentUrl: doc.url,
            aadhaarNumber: doc.aadhaarNumber,
            panNumber: doc.panNumber,
            isVerified: false, // Re-submitted documents need re-verification
            verificationAttempts: 0,
          })),
        });
      }

      // The live selfie doubles as the worker's profile photo.
      if (selfieImage) {
        await tx.user.update({
          where: { id: userId },
          data: { avatarUrl: selfieImage },
        });
      }

      // Reset verification status to PENDING since documents changed
      await tx.workerProfile.update({
        where: { id: worker.id },
        data: {
          verificationStatus: VerificationStatus.PENDING,
          verifiedAt: null,
          verifiedById: null,
        },
      });
    });

    if (selfieImage) {
      await this.cacheStore.invalidateUser(userId);
    }

    // Invalidate cache
    await this.invalidateWorkerCache(worker.id, userId);

    this.logger.log(
      `Worker ${worker.id} submitted ${documents.length} verification document(s); status reset to PENDING`,
    );

    return {
      workerId: worker.id,
      verificationStatus: VerificationStatus.PENDING,
    };
  }

  /**
   * Update availability slots
   */
  @Trace('Updating the availability of a worker')
  async updateAvailability(userId: string, dto: UpdateAvailabilityDto) {
    const worker = await this.prisma.workerProfile.findUnique({
      where: { userId },
    });

    if (!worker) {
      throw new NotFoundException('Worker profile not found');
    }

    // Replace the schedule atomically: deleting the old slots and inserting the
    // new ones in one transaction prevents an empty schedule on partial failure.
    await this.prisma.$transaction([
      this.prisma.availabilitySlot.deleteMany({
        where: { workerId: worker.id },
      }),
      this.prisma.availabilitySlot.createMany({
        data: dto.slots.map((slot) => ({
          workerId: worker.id,
          dayOfWeek: slot.dayOfWeek as DayOfWeek,
          startTime: slot.startTime,
          endTime: slot.endTime,
          isActive: slot.isActive,
        })),
      }),
    ]);

    // Invalidate cache
    await this.invalidateWorkerCache(worker.id, userId);

    this.logger.log(
      `Availability updated for worker ${worker.id} (${dto.slots.length} slots)`,
    );

    return { success: true, slotsCount: dto.slots.length };
  }

  /**
   * Add profession to worker
   */
  @Trace('Adding a profession to a worker')
  async addProfession(userId: string, dto: AddProfessionDto) {
    const worker = await this.prisma.workerProfile.findUnique({
      where: { userId },
    });

    if (!worker) {
      throw new NotFoundException('Worker profile not found');
    }

    // Check if profession exists
    const profession = await this.prisma.profession.findUnique({
      where: { id: dto.professionId },
    });

    if (!profession) {
      throw new BadRequestException('Profession not found');
    }

    // Check if already linked
    const existing = await this.prisma.workerProfession.findUnique({
      where: {
        workerId_professionId: {
          workerId: worker.id,
          professionId: dto.professionId,
        },
      },
    });

    if (existing) {
      throw new BadRequestException('Profession already added');
    }

    // Unsetting the old primary and creating the new link must be one unit so
    // the worker never loses their primary profession on a failed insert.
    const result = await this.prisma.$transaction(async (tx) => {
      if (dto.isPrimary) {
        await tx.workerProfession.updateMany({
          where: { workerId: worker.id },
          data: { isPrimary: false },
        });
      }

      return tx.workerProfession.create({
        data: {
          workerId: worker.id,
          professionId: dto.professionId,
          isPrimary: dto.isPrimary,
          yearsExperience: dto.yearsExperience,
        },
        include: {
          profession: true,
        },
      });
    });

    // Invalidate cache
    await this.invalidateWorkerCache(worker.id, userId);

    this.logger.log(
      `Profession ${profession.name} added to worker ${worker.id}` +
        `${dto.isPrimary ? ' as primary' : ''}`,
    );

    return result;
  }

  /**
   * Remove profession from worker
   */
  @Trace('Removing a profession from a worker')
  async removeProfession(userId: string, professionId: string) {
    const worker = await this.prisma.workerProfile.findUnique({
      where: { userId },
      include: { professions: true },
    });

    if (!worker) {
      throw new NotFoundException('Worker profile not found');
    }

    if (worker.professions.length <= 1) {
      throw new BadRequestException('Cannot remove last profession');
    }

    await this.prisma.workerProfession.delete({
      where: {
        workerId_professionId: {
          workerId: worker.id,
          professionId,
        },
      },
    });

    // Invalidate cache
    await this.invalidateWorkerCache(worker.id, userId);

    this.logger.log(
      `Profession ${professionId} removed from worker ${worker.id}`,
    );

    return { success: true };
  }

  // ============================================
  // TRUST SCORE ALGORITHM
  // ============================================

  /**
   * Calculate trust score for a worker
   * Formula: (rating * 0.6) + (completed_jobs_normalized * 0.3) + (verification * 0.1)
   */
  calculateTrustScore(
    averageRating: number,
    completedJobs: number,
    isVerified: boolean,
  ): number {
    // Normalize rating (0-5 scale)
    const ratingScore = averageRating;

    // Normalize completed jobs (cap at MAX_JOBS_FOR_NORMALIZATION)
    const normalizedJobs =
      Math.min(completedJobs / this.MAX_JOBS_FOR_NORMALIZATION, 1) * 5;

    // Verification score (0 or 5)
    const verificationScore = isVerified ? 5 : 0;

    // Calculate weighted score
    const trustScore =
      ratingScore * this.RATING_WEIGHT +
      normalizedJobs * this.JOBS_WEIGHT +
      verificationScore * this.VERIFICATION_WEIGHT;

    return parseFloat(trustScore.toFixed(2));
  }

  /**
   * Update trust score for a worker
   */
  @Trace('Recomputing the trust score of a worker')
  async updateTrustScore(workerId: string): Promise<number> {
    const worker = await this.prisma.workerProfile.findUnique({
      where: { id: workerId },
    });

    if (!worker) {
      throw new NotFoundException('Worker not found');
    }

    const trustScore = this.calculateTrustScore(
      worker.averageRating,
      worker.completedJobs,
      worker.verificationStatus === VerificationStatus.VERIFIED,
    );

    await this.prisma.workerProfile.update({
      where: { id: workerId },
      data: { trustScore },
    });

    // Invalidate cache
    await this.invalidateWorkerCache(workerId, worker.userId);

    return trustScore;
  }

  /**
   * Update worker stats after job completion. Job counters belong to the
   * service-request lifecycle only; ratings are derived from reviews by
   * recomputeRatingAggregates.
   */
  @Trace('Updating the job counters of a worker')
  async updateWorkerStats(workerId: string, incrementCounters = true) {
    const worker = await this.prisma.workerProfile.findUnique({
      where: { id: workerId },
    });

    if (!worker) return;

    // Callers that already incremented the counters inside their own booking
    // transaction pass `false` so completion and counters stay one unit.
    if (incrementCounters) {
      await this.prisma.workerProfile.update({
        where: { id: workerId },
        data: {
          completedJobs: { increment: 1 },
          totalJobs: { increment: 1 },
        },
      });
    }

    await this.recomputeRatingAggregates(worker.userId);
    await this.updateTrustScore(workerId);
    await this.updateWorkerTags(workerId);
  }

  /**
   * Recompute rating aggregates from APPROVED reviews. This is the only writer
   * of averageRating/totalReviews, so the cached values always match the
   * reviews that are actually visible. `userId` is the worker's user id, which
   * is what reviews store in `targetId`.
   */
  @Trace('Recomputing the rating of a worker from the reviews')
  async recomputeRatingAggregates(userId: string) {
    const worker = await this.prisma.workerProfile.findUnique({
      where: { userId },
      select: { id: true },
    });

    if (!worker) return null;

    const aggregate = await this.prisma.review.aggregate({
      where: {
        targetId: userId,
        status: ReviewStatus.APPROVED,
        deletedAt: null,
      },
      _avg: { rating: true },
      _count: { _all: true },
    });

    const updated = await this.prisma.workerProfile.update({
      where: { id: worker.id },
      data: {
        averageRating: parseFloat((aggregate._avg.rating ?? 0).toFixed(2)),
        totalReviews: aggregate._count._all,
      },
    });

    await this.updateTrustScore(worker.id);
    await this.updateWorkerTags(worker.id);
    await this.invalidateWorkerCache(worker.id, userId);

    return updated;
  }

  // ============================================
  // AUTO-TAGGING
  // ============================================

  /**
   * Auto-generate tags for worker based on performance
   */
  @Trace('Regenerating the tags of a worker')
  async updateWorkerTags(workerId: string) {
    const worker = await this.prisma.workerProfile.findUnique({
      where: { id: workerId },
    });

    if (!worker) return;

    const tags: { tag: string; score: number }[] = [];

    // Top Rated (4.5+ rating with 10+ reviews)
    if (worker.averageRating >= 4.5 && worker.totalReviews >= 10) {
      tags.push({ tag: 'Top Rated', score: worker.averageRating });
    }

    // Experienced (5+ years or 50+ jobs)
    if (
      (worker.experience && worker.experience >= 5) ||
      worker.completedJobs >= 50
    ) {
      tags.push({ tag: 'Experienced', score: worker.completedJobs / 10 });
    }

    // Reliable (90%+ completion rate)
    const completionRate =
      worker.totalJobs > 0 ? worker.completedJobs / worker.totalJobs : 0;
    if (completionRate >= 0.9 && worker.completedJobs >= 20) {
      tags.push({ tag: 'Reliable', score: completionRate * 5 });
    }

    // Emergency-ready
    if (worker.emergencyAvailable) {
      tags.push({ tag: 'Emergency-ready', score: 4 });
    }

    // Verified
    if (worker.verificationStatus === VerificationStatus.VERIFIED) {
      tags.push({ tag: 'Verified', score: 5 });
    }

    // Swap the auto tags atomically: delete + recreate, or a failure in between
    // strips the worker's badges until the next refresh.
    await this.prisma.$transaction([
      this.prisma.workerTag.deleteMany({
        where: { workerId, isAutomatic: true },
      }),
      ...(tags.length > 0
        ? [
            this.prisma.workerTag.createMany({
              data: tags.map((t) => ({
                workerId,
                tag: t.tag,
                score: t.score,
                isAutomatic: true,
              })),
            }),
          ]
        : []),
    ]);
  }

  // ============================================
  // HELPERS
  // ============================================

  /**
   * Calculate distance between two points (Haversine formula)
   */
  private calculateDistance(
    lat1: number,
    lon1: number,
    lat2: number,
    lon2: number,
  ): number {
    const R = 6371; // Earth's radius in km
    const dLat = this.toRad(lat2 - lat1);
    const dLon = this.toRad(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(this.toRad(lat1)) *
        Math.cos(this.toRad(lat2)) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return parseFloat((R * c).toFixed(2));
  }

  private toRad(deg: number): number {
    return deg * (Math.PI / 180);
  }

  private isProfileComplete(worker: any): boolean {
    return !!(
      worker.bio &&
      worker.experience !== null &&
      worker.hourlyRate !== null &&
      worker.serviceRadius
    );
  }

  private async invalidateWorkerCache(workerId: string, userId: string) {
    await this.cacheStore.invalidateWorkerCaches(workerId, userId);
  }

  private mapToWorkerListItem(
    worker: any,
    distance?: number,
    includePrivateContact = true,
  ): WorkerListItem {
    return {
      id: worker.id,
      userId: worker.userId,
      user: {
        firstName: worker.user.firstName,
        lastName: worker.user.lastName,
        avatarUrl: worker.user.avatarUrl,
        ...(includePrivateContact && worker.user.phone
          ? { phone: worker.user.phone }
          : {}),
      },
      professions: worker.professions.map((wp: any) => ({
        id: wp.profession.id,
        name: wp.profession.name,
        slug: wp.profession.slug,
        isPrimary: wp.isPrimary,
      })),
      bio: worker.bio,
      experience: worker.experience,
      serviceRadius: worker.serviceRadius,
      hourlyRate: worker.hourlyRate ? parseFloat(worker.hourlyRate) : undefined,
      verificationStatus: worker.verificationStatus,
      averageRating: worker.averageRating,
      totalReviews: worker.totalReviews,
      completedJobs: worker.completedJobs,
      trustScore: worker.trustScore,
      isAvailable: worker.isAvailable,
      emergencyAvailable: worker.emergencyAvailable,
      distance,
      tags: worker.workerTags?.map((t: any) => t.tag) || [],
      subscriptionTier: this.getEffectiveTier(worker.user?.subscriptions?.[0]),
      location: worker.user.location
        ? {
            city: worker.user.location.city,
            state: worker.user.location.state,
            ...(includePrivateContact
              ? {
                  latitude: worker.user.location.latitude,
                  longitude: worker.user.location.longitude,
                }
              : {}),
          }
        : undefined,
    };
  }

  private getEffectiveTier(
    subscription: any,
  ): 'BASIC' | 'STANDARD' | 'PREMIUM' | null {
    if (!subscription) {
      return null;
    }
    const now = new Date();
    if (subscription.status !== SubscriptionStatus.ACTIVE) {
      return null;
    }
    const graceEndsAt = new Date(
      subscription.endsAt.getTime() + 3 * 24 * 60 * 60 * 1000,
    );
    if (now > graceEndsAt) {
      return null;
    }
    return subscription.tier as 'BASIC' | 'STANDARD' | 'PREMIUM';
  }

  private mapToWorkerDetail(worker: any, recentReviews: any[]): WorkerDetail {
    return {
      ...this.mapToWorkerListItem(worker),
      minimumCharge: worker.minimumCharge
        ? parseFloat(worker.minimumCharge)
        : undefined,
      totalJobs: worker.totalJobs,
      verifiedAt: worker.verifiedAt,
      availabilitySlots: worker.availabilitySlots.map((slot: any) => ({
        dayOfWeek: slot.dayOfWeek,
        startTime: slot.startTime,
        endTime: slot.endTime,
        isActive: slot.isActive,
      })),
      recentReviews: recentReviews.map((review) => ({
        id: review.id,
        rating: review.rating,
        comment: review.comment,
        authorName: `${review.author.firstName} ${
          review.author.lastName || ''
        }`.trim(),
        createdAt: review.createdAt,
      })),
    };
  }
}
