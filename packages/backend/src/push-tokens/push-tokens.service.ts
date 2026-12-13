import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma';
import { createLogger } from '../common/logger/app-logger';
import { Trace } from '../common/logger/trace.decorator';

@Injectable()
export class PushTokenService {
  private readonly logger = createLogger(PushTokenService.name);

  constructor(private readonly prisma: PrismaService) {}

  @Trace('Saving the push token of a device')
  async register(userId: string, token: string, platform: string) {
    // Upsert by unique token so a different user logging in on the same device
    // re-associates the token cleanly instead of hitting a P2002 unique violation.
    const record = await this.prisma.pushToken.upsert({
      where: { token },
      update: { userId, platform, isActive: true, updatedAt: new Date() },
      create: { userId, token, platform, isActive: true },
    });
    this.logger.log(
      `Push token registered/refreshed for user ${userId} (${platform})`,
    );
    return record;
  }

  @Trace('Revoking the push token of a device')
  async revoke(id: string, userId: string) {
    const existing = await this.prisma.pushToken.findUnique({
      where: { id },
      select: { id: true, userId: true },
    });
    if (!existing) {
      throw new NotFoundException('Push token not found');
    }
    if (existing.userId !== userId) {
      throw new ForbiddenException('You can only revoke your own push tokens');
    }

    const revoked = await this.prisma.pushToken.update({
      where: { id },
      data: { isActive: false },
    });
    this.logger.log(`Push token ${id} revoked by user ${userId}`);
    return revoked;
  }

  @Trace('Listing the active push tokens')
  async getActiveTokens() {
    return this.prisma.pushToken.findMany({
      where: { isActive: true },
    });
  }
}
