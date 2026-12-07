import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma';

@Injectable()
export class PushTokenService {
  constructor(private readonly prisma: PrismaService) {}

  async register(userId: string, token: string, platform: string) {
    const existing = await this.prisma.pushToken.findFirst({
      where: { userId, platform },
    });

    if (existing) {
      return this.prisma.pushToken.update({
        where: { id: existing.id },
        data: { token, isActive: true, updatedAt: new Date() },
      });
    } else {
      return this.prisma.pushToken.create({
        data: { userId, token, platform, isActive: true },
      });
    }
  }

  async revoke(id: string) {
    return this.prisma.pushToken.update({
      where: { id },
      data: { isActive: false },
    });
  }

  async getActiveTokens() {
    return this.prisma.pushToken.findMany({
      where: { isActive: true },
    });
  }
}
