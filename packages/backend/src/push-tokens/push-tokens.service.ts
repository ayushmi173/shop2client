import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma';
import { createLogger } from '../common/logger/app-logger';
import { Trace } from '../common/logger/trace.decorator';

@Injectable()
export class PushTokenService {
  private readonly logger = createLogger(PushTokenService.name);

  constructor(private readonly prisma: PrismaService) {}

  @Trace()
  async register(userId: string, token: string, platform: string) {
    const existing = await this.prisma.pushToken.findFirst({
      where: { userId, platform },
    });

    if (existing) {
      const updated = await this.prisma.pushToken.update({
        where: { id: existing.id },
        data: { token, isActive: true, updatedAt: new Date() },
      });
      this.logger.log(`Push token refreshed for user ${userId} (${platform})`);
      return updated;
    }

    const created = await this.prisma.pushToken.create({
      data: { userId, token, platform, isActive: true },
    });
    this.logger.log(`Push token registered for user ${userId} (${platform})`);
    return created;
  }

  @Trace()
  async revoke(id: string) {
    const revoked = await this.prisma.pushToken.update({
      where: { id },
      data: { isActive: false },
    });
    this.logger.log(`Push token ${id} revoked`);
    return revoked;
  }

  @Trace()
  async getActiveTokens() {
    return this.prisma.pushToken.findMany({
      where: { isActive: true },
    });
  }
}
