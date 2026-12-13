import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma';
import { RedisService } from '../redis';
import { createLogger } from '../common/logger/app-logger';
import { Trace } from '../common/logger/trace.decorator';

@Injectable()
export class ProfessionsService {
  private readonly logger = createLogger(ProfessionsService.name);
  private readonly CACHE_TTL = 3600; // 1 hour

  constructor(private prisma: PrismaService, private redis: RedisService) {}

  /**
   * Get all active professions
   */
  @Trace('Listing every profession')
  async getAllProfessions() {
    const cacheKey = 'professions:all';

    // Try cache
    const cached = await this.redis.getJson<any[]>(cacheKey);
    if (cached) {
      this.logger.debug(
        `Profession list served from cache (${cached.length} items)`,
      );
      return cached;
    }

    const professions = await this.prisma.profession.findMany({
      where: { isActive: true },
      orderBy: { displayOrder: 'asc' },
      select: {
        id: true,
        name: true,
        slug: true,
        description: true,
        iconUrl: true,
        categoryGroup: true,
        _count: {
          select: {
            workerProfessions: true,
          },
        },
      },
    });

    const result = professions.map((p) => ({
      id: p.id,
      name: p.name,
      slug: p.slug,
      description: p.description,
      iconUrl: p.iconUrl,
      categoryGroup: p.categoryGroup,
      workerCount: p._count.workerProfessions,
    }));

    // Cache for 1 hour
    await this.redis.setJson(cacheKey, result, this.CACHE_TTL);

    this.logger.debug(
      `Profession list loaded from database (${result.length} items)`,
    );

    return result;
  }

  /**
   * Get professions grouped by category
   */
  @Trace('Grouping the professions by category')
  async getProfessionsByCategory() {
    const professions = await this.getAllProfessions();

    const grouped = professions.reduce((acc, profession) => {
      const group = profession.categoryGroup || 'Other';
      if (!acc[group]) {
        acc[group] = [];
      }
      acc[group].push(profession);
      return acc;
    }, {} as Record<string, typeof professions>);

    return grouped;
  }

  /**
   * Get profession by slug
   */
  @Trace('Getting a profession by its slug')
  async getProfessionBySlug(slug: string) {
    const profession = await this.prisma.profession.findUnique({
      where: { slug },
      include: {
        _count: {
          select: {
            workerProfessions: true,
          },
        },
      },
    });

    if (!profession) {
      this.logger.warn(`Profession not found for slug "${slug}"`);
      throw new NotFoundException('Profession not found');
    }

    return {
      ...profession,
      workerCount: profession._count.workerProfessions,
    };
  }

  /**
   * Get popular professions (most workers)
   */
  @Trace('Listing the most popular professions')
  async getPopularProfessions(limit = 10) {
    const cacheKey = `professions:popular:${limit}`;

    const cached = await this.redis.getJson<any[]>(cacheKey);
    if (cached) {
      this.logger.debug(
        `Popular professions served from cache (limit=${limit})`,
      );
      return cached;
    }

    const professions = await this.prisma.profession.findMany({
      where: { isActive: true },
      select: {
        id: true,
        name: true,
        slug: true,
        iconUrl: true,
        categoryGroup: true,
        _count: {
          select: {
            workerProfessions: true,
          },
        },
      },
      orderBy: {
        workerProfessions: {
          _count: 'desc',
        },
      },
      take: limit,
    });

    const result = professions.map((p) => ({
      id: p.id,
      name: p.name,
      slug: p.slug,
      iconUrl: p.iconUrl,
      categoryGroup: p.categoryGroup,
      workerCount: p._count.workerProfessions,
    }));

    await this.redis.setJson(cacheKey, result, this.CACHE_TTL);

    return result;
  }
}
