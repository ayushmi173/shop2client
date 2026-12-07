import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma';

@Injectable()
export class NotificationPreferenceService {
  constructor(private readonly prisma: PrismaService) {}

  async getOrCreate(userId: string) {
    const preference = await this.prisma.notificationPreference.findUnique({
      where: { userId },
    });

    if (preference) {
      return preference;
    }

    return this.prisma.notificationPreference.create({
      data: { userId, sms: true, whatsapp: true, push: true, inApp: true, marketing: false },
    });
  }

  async update(userId: string, dto: { sms?: boolean; whatsapp?: boolean; push?: boolean; inApp?: boolean; marketing?: boolean }) {
    // Check if at least one field is different from default
    const hasUpdates = Object.values(dto).some((v) => v !== undefined);
    if (!hasUpdates) {
      throw new BadRequestException({
        code: 'NO_UPDATES_PROVIDED',
        message: 'At least one preference field must be updated',
      });
    }

    const updated = await this.prisma.notificationPreference.update({
      where: { userId },
      data: dto,
    });

    if (!updated) {
      throw new NotFoundException('Preference not found');
    }

    return updated;
  }

  async checkSmsAllowed(userId: string) {
    const preference = await this.getOrCreate(userId);
    return preference.sms;
  }

  async checkWhatsAppAllowed(userId: string) {
    const preference = await this.getOrCreate(userId);
    return preference.whatsapp;
  }

  async checkPushAllowed(userId: string) {
    const preference = await this.getOrCreate(userId);
    return preference.push;
  }

  async checkInAppAllowed(userId: string) {
    const preference = await this.getOrCreate(userId);
    return preference.inApp;
  }

  async delete(userId: string) {
    const deleted = await this.prisma.notificationPreference.delete({
      where: { userId },
    });
    if (!deleted) {
      throw new NotFoundException('Preference not found');
    }
    return { success: true };
  }

  async deleteAll(userId: string) {
    await this.prisma.notificationPreference.deleteMany({
      where: { userId },
    });
    return { success: true };
  }
}
