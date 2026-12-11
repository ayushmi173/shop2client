import { Injectable, NotFoundException } from '@nestjs/common';
import { NotificationType, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma';
import { createPaginatedResponse } from '../common';
import { createLogger } from '../common/logger/app-logger';
import { Trace } from '../common/logger/trace.decorator';
import { RealtimeEventsService } from './realtime-events.service';

export interface CreateNotificationInput {
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  data?: Prisma.InputJsonValue;
}

@Injectable()
export class NotificationsService {
  private readonly logger = createLogger(NotificationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeEventsService,
  ) {}

  /**
   * Persist a notification. Never throws: a notification failure must not roll
   * back or fail the business action that triggered it.
   */
  @Trace()
  async notify(input: CreateNotificationInput) {
    try {
      const notification = await this.prisma.notification.create({
        data: input,
      });
      this.realtime.emitToUser(input.userId, 'notification', {
        id: notification.id,
        type: notification.type,
        title: notification.title,
        message: notification.message,
        data: notification.data,
      });
      this.logger.debug(
        `Notification ${notification.id} created for user ${input.userId} (${input.type})`,
      );
      return notification;
    } catch (error) {
      this.logger.error(
        `Failed to create notification for ${input.userId}: ${
          (error as Error).message
        }`,
      );
      return null;
    }
  }

  @Trace()
  async list(userId: string, page = 1, limit = 20, unreadOnly = false) {
    const where: Prisma.NotificationWhereInput = {
      userId,
      ...(unreadOnly ? { isRead: false } : {}),
    };

    const [items, total, unread] = await Promise.all([
      this.prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.notification.count({ where }),
      this.prisma.notification.count({ where: { userId, isRead: false } }),
    ]);

    return {
      ...createPaginatedResponse(items, page, limit, total),
      unreadCount: unread,
    };
  }

  @Trace()
  async unreadCount(userId: string) {
    const count = await this.prisma.notification.count({
      where: { userId, isRead: false },
    });

    return { count };
  }

  @Trace()
  async markRead(userId: string, id: string) {
    const result = await this.prisma.notification.updateMany({
      where: { id, userId },
      data: { isRead: true, readAt: new Date() },
    });

    if (result.count === 0) {
      throw new NotFoundException('Notification not found');
    }

    this.logger.debug(`Notification ${id} marked read by user ${userId}`);

    return { success: true };
  }

  @Trace()
  async markAllRead(userId: string) {
    const result = await this.prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true, readAt: new Date() },
    });

    this.logger.debug(
      `All notifications marked read for user ${userId} (${result.count} updated)`,
    );

    return { success: true, updated: result.count };
  }
}
