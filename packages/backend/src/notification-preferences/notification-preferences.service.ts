import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma';
import { createLogger } from '../common/logger/app-logger';
import { Trace } from '../common/logger/trace.decorator';

@Injectable()
export class NotificationPreferenceService {
  private readonly logger = createLogger(NotificationPreferenceService.name);

  constructor(private readonly prisma: PrismaService) {}

  @Trace('Getting the notification preferences of the user')
  async getOrCreate(userId: string) {
    const preference = await this.prisma.notificationPreference.findUnique({
      where: { userId },
    });

    if (preference) {
      return preference;
    }

    return this.prisma.notificationPreference.create({
      data: {
        userId,
        sms: true,
        voiceCalls: true,
        whatsapp: true,
        push: true,
        inApp: true,
        marketing: false,
      },
    });
  }

  @Trace('Updating the notification preferences of the user')
  async update(
    userId: string,
    dto: {
      sms?: boolean;
      voiceCalls?: boolean;
      whatsapp?: boolean;
      push?: boolean;
      inApp?: boolean;
      marketing?: boolean;
    },
  ) {
    // Check if at least one field is different from default
    const hasUpdates = Object.values(dto).some((v) => v !== undefined);
    if (!hasUpdates) {
      throw new BadRequestException({
        code: 'NO_UPDATES_PROVIDED',
        message: 'At least one preference field must be updated',
      });
    }

    const updated = await this.prisma.notificationPreference.upsert({
      where: { userId },
      update: dto,
      create: {
        userId,
        sms: dto.sms ?? true,
        voiceCalls: dto.voiceCalls ?? true,
        whatsapp: dto.whatsapp ?? true,
        push: dto.push ?? true,
        inApp: dto.inApp ?? true,
        marketing: dto.marketing ?? false,
      },
    });

    this.logger.log(
      `Notification preferences updated for user ${userId}: ${Object.keys(
        dto,
      ).join(', ')}`,
    );

    return updated;
  }

  @Trace('Checking if the user allows SMS messages')
  async checkSmsAllowed(userId: string) {
    const preference = await this.getOrCreate(userId);
    return preference.sms;
  }

  @Trace('Checking if the user allows WhatsApp messages')
  async checkWhatsAppAllowed(userId: string) {
    const preference = await this.getOrCreate(userId);
    return preference.whatsapp;
  }

  @Trace('Checking if the user allows push notifications')
  async checkPushAllowed(userId: string) {
    const preference = await this.getOrCreate(userId);
    return preference.push;
  }

  @Trace('Checking if the user allows in-app notifications')
  async checkInAppAllowed(userId: string) {
    const preference = await this.getOrCreate(userId);
    return preference.inApp;
  }

  @Trace('Deleting the notification preferences of the user')
  async delete(userId: string) {
    const deleted = await this.prisma.notificationPreference.delete({
      where: { userId },
    });
    if (!deleted) {
      throw new NotFoundException('Preference not found');
    }
    this.logger.log(`Notification preferences deleted for user ${userId}`);
    return { success: true };
  }

  @Trace('Deleting the notification preferences of all users')
  async deleteAll(userId: string) {
    await this.prisma.notificationPreference.deleteMany({
      where: { userId },
    });
    this.logger.log(`All notification preferences deleted for user ${userId}`);
    return { success: true };
  }
}
