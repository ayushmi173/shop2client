import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma';
import { CacheStore } from '../redis';
import { z } from 'zod';
import { createPaginatedResponse } from '../common';
import { createLogger } from '../common/logger/app-logger';
import { Trace } from '../common/logger/trace.decorator';

// ============================================
// DTOs
// ============================================

export const AddFavoriteSchema = z.object({
  workerId: z.string().uuid(),
  note: z.string().max(200).optional(),
});

export const UpdateFavoriteSchema = z.object({
  note: z.string().max(200).optional(),
});

export type AddFavoriteDto = z.infer<typeof AddFavoriteSchema>;
export type UpdateFavoriteDto = z.infer<typeof UpdateFavoriteSchema>;

@Injectable()
export class FavoritesService {
  private readonly logger = createLogger(FavoritesService.name);

  constructor(
    private prisma: PrismaService,
    private cacheStore: CacheStore,
  ) {}

  /**
   * Accept either the worker's User.id or WorkerProfile.id and return the User.id.
   */
  private async resolveWorkerUserId(
    workerIdOrProfileId: string,
  ): Promise<string | null> {
    const user = await this.prisma.user.findFirst({
      where: {
        id: workerIdOrProfileId,
        role: 'WORKER',
        isActive: true,
        isBlocked: false,
        deletedAt: null,
      },
      select: { id: true },
    });
    if (user) return user.id;

    const profile = await this.prisma.workerProfile.findFirst({
      where: {
        id: workerIdOrProfileId,
        deletedAt: null,
        user: { isActive: true, isBlocked: false, deletedAt: null },
      },
      select: { userId: true },
    });
    return profile?.userId ?? null;
  }

  /**
   * Add worker to favorites
   */
  @Trace('Adding a worker to the favorites')
  async addFavorite(userId: string, dto: AddFavoriteDto) {
    const targetWorkerUserId = await this.resolveWorkerUserId(dto.workerId);
    if (!targetWorkerUserId) {
      throw new NotFoundException('Worker not found');
    }

    // Check if already favorited
    const existing = await this.prisma.favorite.findUnique({
      where: {
        userId_workerId: {
          userId,
          workerId: targetWorkerUserId,
        },
      },
    });

    if (existing) {
      throw new BadRequestException('Worker is already in your favorites');
    }

    const favorite = await this.prisma.favorite.create({
      data: {
        userId,
        workerId: targetWorkerUserId,
        note: dto.note,
      },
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
                verificationStatus: true,
                professions: {
                  include: {
                    profession: {
                      select: { name: true, slug: true },
                    },
                  },
                  take: 3,
                },
              },
            },
          },
        },
      },
    });

    await this.invalidateFavorites(userId);
    this.logger.log(`User ${userId} favorited worker ${targetWorkerUserId}`);

    return this.mapFavorite(favorite);
  }

  /**
   * Remove worker from favorites
   */
  @Trace('Removing a worker from the favorites')
  async removeFavorite(userId: string, workerId: string) {
    const resolved = (await this.resolveWorkerUserId(workerId)) ?? workerId;
    const favorite = await this.prisma.favorite.findFirst({
      where: {
        userId,
        OR: [{ workerId: resolved }, { workerId }, { id: workerId }],
      },
    });

    if (!favorite) {
      throw new NotFoundException('Favorite not found');
    }

    await this.prisma.favorite.delete({
      where: { id: favorite.id },
    });

    await this.invalidateFavorites(userId);
    this.logger.log(
      `User ${userId} removed worker ${favorite.workerId} from favorites`,
    );

    return { success: true };
  }

  /**
   * Update favorite note
   */
  @Trace('Updating a favorite of the user')
  async updateFavorite(
    userId: string,
    workerId: string,
    dto: UpdateFavoriteDto,
  ) {
    const favorite = await this.prisma.favorite.findUnique({
      where: {
        userId_workerId: { userId, workerId },
      },
    });

    if (!favorite) {
      throw new NotFoundException('Favorite not found');
    }

    const updated = await this.prisma.favorite.update({
      where: { id: favorite.id },
      data: { note: dto.note },
    });

    await this.invalidateFavorites(userId);
    return updated;
  }

  /**
   * Get user's favorites
   */
  @Trace('Listing the favorite workers of the user')
  async getFavorites(userId: string, page = 1, limit = 20) {
    return this.cacheStore.rememberFavorites(
      userId,
      page,
      limit,
      120,
      async () => {
        const skip = (page - 1) * limit;

        const [favorites, total] = await Promise.all([
          this.prisma.favorite.findMany({
            where: { userId },
            orderBy: { createdAt: 'desc' },
            skip,
            take: limit,
            include: {
              worker: {
                select: {
                  id: true,
                  firstName: true,
                  lastName: true,
                  avatarUrl: true,
                  phone: true,
                  location: {
                    select: { city: true, state: true },
                  },
                  workerProfile: {
                    select: {
                      id: true,
                      averageRating: true,
                      totalReviews: true,
                      verificationStatus: true,
                      isAvailable: true,
                      professions: {
                        include: {
                          profession: {
                            select: { name: true, slug: true },
                          },
                        },
                        take: 3,
                      },
                    },
                  },
                },
              },
            },
          }),
          this.prisma.favorite.count({ where: { userId } }),
        ]);

        return createPaginatedResponse(
          favorites.map(this.mapFavorite),
          page,
          limit,
          total,
        );
      },
    );
  }

  /**
   * Check if worker is favorited
   */
  @Trace('Checking if a worker is a favorite')
  async isFavorite(userId: string, workerId: string): Promise<boolean> {
    const resolved = (await this.resolveWorkerUserId(workerId)) ?? workerId;
    const favorite = await this.prisma.favorite.findUnique({
      where: {
        userId_workerId: { userId, workerId: resolved },
      },
    });

    return !!favorite;
  }

  /**
   * Sync favorites (for offline-first)
   */
  @Trace('Syncing the favorites with the device list')
  async syncFavorites(userId: string, workerIds: string[]) {
    // Get current favorites
    const currentFavorites = await this.prisma.favorite.findMany({
      where: { userId },
      select: { workerId: true },
    });

    const currentIds = currentFavorites.map((f) => f.workerId);

    // Find new favorites to add
    const toAdd = workerIds.filter((id) => !currentIds.includes(id));

    // Verify candidate worker IDs exist before creating favorites.
    const validWorkers = await this.prisma.user.findMany({
      where: {
        id: { in: toAdd },
        role: 'WORKER',
        isActive: true,
        isBlocked: false,
        deletedAt: null,
      },
      select: { id: true },
    });
    const validIds = validWorkers.map((w) => w.id);

    // Add new favorites
    if (validIds.length > 0) {
      await this.prisma.favorite.createMany({
        data: validIds.map((workerId) => ({ userId, workerId })),
        skipDuplicates: true,
      });
    }

    this.logger.log(
      `Favorites synced for user ${userId} (added=${toAdd.length}, total=${workerIds.length})`,
    );

    await this.invalidateFavorites(userId);

    // Return updated favorites
    return this.getFavorites(userId, 1, 100);
  }

  private async invalidateFavorites(userId: string) {
    await this.cacheStore.invalidateFavorites(userId);
  }

  private mapFavorite(favorite: any) {
    const worker = favorite.worker;
    const profile = worker.workerProfile;

    return {
      id: favorite.id,
      note: favorite.note,
      createdAt: favorite.createdAt,
      worker: {
        id: worker.id,
        profileId: profile?.id ?? null,
        firstName: worker.firstName,
        lastName: worker.lastName,
        avatarUrl: worker.avatarUrl,
        phone: worker.phone,
        location: worker.location,
        averageRating: profile?.averageRating || 0,
        totalReviews: profile?.totalReviews || 0,
        verificationStatus: profile?.verificationStatus || 'PENDING',
        isAvailable: profile?.isAvailable ?? true,
        professions:
          profile?.professions?.map((wp: any) => ({
            name: wp.profession.name,
            slug: wp.profession.slug,
          })) || [],
      },
    };
  }
}
