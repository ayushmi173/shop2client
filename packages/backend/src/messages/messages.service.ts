import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma';
import { ServiceRequestStatus, UserRole } from '@prisma/client';
import { createLogger } from '../common/logger/app-logger';
import { Trace } from '../common/logger/trace.decorator';

const MAX_BODY_LENGTH = 2000;

export interface Participant {
  id: string;
  firstName: string;
  lastName: string | null;
  avatarUrl: string | null;
  phone: string | null;
}

@Injectable()
export class MessagesService {
  private readonly logger = createLogger(MessagesService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Opens (or creates) the thread between the signed-in customer and a worker.
   * `workerId` accepts either the worker profile id used in URLs or the user id.
   */
  @Trace()
  async startConversation(userId: string, workerId: string, role: UserRole, customerId?: string) {
    if (role === UserRole.WORKER) {
      if (!customerId) throw new BadRequestException('customerId is required');
      const worker = await this.prisma.workerProfile.findUnique({
        where: { userId },
        select: { id: true },
      });
      if (!worker) throw new NotFoundException('Worker profile not found');
      const hasJobTogether = await this.prisma.serviceRequest.findFirst({
        where: {
          workerId: worker.id,
          userId: customerId,
          status: {
            in: [
              ServiceRequestStatus.ACCEPTED,
              ServiceRequestStatus.IN_PROGRESS,
              ServiceRequestStatus.COMPLETED,
            ],
          },
        },
        select: { id: true },
      });
      if (!hasJobTogether) {
        throw new ForbiddenException('You can message customers only for an accepted or completed job');
      }
      const conversation = await this.prisma.conversation.upsert({
        where: { customerId_workerUserId: { customerId, workerUserId: userId } },
        update: {},
        create: { customerId, workerUserId: userId },
        select: { id: true },
      });
      return this.getConversation(userId, conversation.id);
    }

    if (!workerId) throw new BadRequestException('workerId is required');

    // Existing threads can be opened by either participant. Worker accounts
    // pass the customer's user ID here, which does not have a worker profile.
    const existing = await this.prisma.conversation.findFirst({
      where: {
        OR: [
          { customerId: userId, workerUserId: workerId },
          { customerId: workerId, workerUserId: userId },
        ],
      },
      select: { id: true },
    });
    if (existing) return this.getConversation(userId, existing.id);

    const worker = await this.prisma.workerProfile.findFirst({
      where: { OR: [{ id: workerId }, { userId: workerId }] },
      select: { userId: true },
    });

    if (!worker) throw new NotFoundException('Worker not found');
    if (worker.userId === userId) {
      throw new BadRequestException('You cannot message your own profile');
    }

    const conversation = await this.prisma.conversation.upsert({
      where: {
        customerId_workerUserId: { customerId: userId, workerUserId: worker.userId },
      },
      update: {},
      create: { customerId: userId, workerUserId: worker.userId },
      select: { id: true },
    });

    return this.getConversation(userId, conversation.id);
  }

  @Trace()
  async listConversations(userId: string) {
    const conversations = await this.prisma.conversation.findMany({
      where: {
        OR: [{ customerId: userId }, { workerUserId: userId }],
      },
      orderBy: { lastMessageAt: 'desc' },
      take: 50,
      include: {
        customer: {
          select: { id: true, firstName: true, lastName: true, avatarUrl: true, phone: true },
        },
        worker: {
          select: { id: true, firstName: true, lastName: true, avatarUrl: true, phone: true },
        },
        messages: { orderBy: { createdAt: 'desc' }, take: 1 },
        _count: {
          select: {
            messages: { where: { readAt: null, senderId: { not: userId } } },
          },
        },
      },
    });

    return conversations.map((conversation) => {
      const other = this.otherParticipant(conversation, userId);
      const last = conversation.messages[0];
      return {
        id: conversation.id,
        participant: other,
        lastMessage: last
          ? { body: last.body, senderId: last.senderId, createdAt: last.createdAt }
          : null,
        unreadCount: conversation._count.messages,
        lastMessageAt: conversation.lastMessageAt,
      };
    });
  }

  @Trace()
  async getConversation(userId: string, conversationId: string) {
    const conversation = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
      include: {
        customer: {
          select: { id: true, firstName: true, lastName: true, avatarUrl: true, phone: true },
        },
        worker: {
          select: { id: true, firstName: true, lastName: true, avatarUrl: true, phone: true },
        },
        messages: { orderBy: { createdAt: 'desc' }, take: 1 },
        _count: {
          select: {
            messages: { where: { readAt: null, senderId: { not: userId } } },
          },
        },
      },
    });

    if (!conversation) throw new NotFoundException('Conversation not found');
    if (conversation.customerId !== userId && conversation.workerUserId !== userId) {
      throw new ForbiddenException('You do not have access to this conversation');
    }

    const last = conversation.messages[0];
    return {
      id: conversation.id,
      participant: this.otherParticipant(conversation, userId),
      lastMessage: last
        ? { body: last.body, senderId: last.senderId, createdAt: last.createdAt }
        : null,
      unreadCount: conversation._count.messages,
      lastMessageAt: conversation.lastMessageAt,
    };
  }

  @Trace()
  async listMessages(userId: string, conversationId: string, page = 1, limit = 50) {
    await this.assertMember(userId, conversationId);
    const safeLimit = Math.min(Math.max(limit, 1), 100);
    const safePage = Math.max(page, 1);

    const [messages, total] = await Promise.all([
      this.prisma.message.findMany({
        where: { conversationId },
        orderBy: { createdAt: 'asc' },
        skip: (safePage - 1) * safeLimit,
        take: safeLimit,
      }),
      this.prisma.message.count({ where: { conversationId } }),
    ]);

    return {
      data: messages.map((message) => ({
        id: message.id,
        body: message.body,
        senderId: message.senderId,
        createdAt: message.createdAt,
        readAt: message.readAt,
        mine: message.senderId === userId,
      })),
      meta: {
        page: safePage,
        limit: safeLimit,
        totalItems: total,
        totalPages: Math.ceil(total / safeLimit) || 1,
        hasNextPage: safePage * safeLimit < total,
      },
    };
  }

  @Trace()
  async sendMessage(userId: string, conversationId: string, rawBody: string) {
    const body = (rawBody ?? '').trim();
    if (!body) throw new BadRequestException('Message cannot be empty');
    if (body.length > MAX_BODY_LENGTH) {
      throw new BadRequestException(`Message cannot exceed ${MAX_BODY_LENGTH} characters`);
    }

    const conversation = await this.assertMember(userId, conversationId);

    const message = await this.prisma.message.create({
      data: { conversationId, senderId: userId, body },
    });

    await this.prisma.conversation.update({
      where: { id: conversationId },
      data: { lastMessageAt: message.createdAt },
    });

    const recipientId =
      conversation.customerId === userId ? conversation.workerUserId : conversation.customerId;

    // In-app notification for the recipient; a delivery failure must not lose the message.
    try {
      const sender = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { firstName: true },
      });
      await this.prisma.notification.create({
        data: {
          userId: recipientId,
          type: 'NEW_MESSAGE',
          title: `New message from ${sender?.firstName ?? 'someone'}`,
          message: body,
          data: { conversationId },
        },
      });
    } catch {
      // Notification is best-effort.
    }

    this.logger.log(
      `Message ${message.id} sent in conversation ${conversationId} by ${userId}`,
    );

    return {
      id: message.id,
      body: message.body,
      senderId: message.senderId,
      createdAt: message.createdAt,
      readAt: message.readAt,
      mine: true,
    };
  }

  @Trace()
  async markRead(userId: string, conversationId: string) {
    await this.assertMember(userId, conversationId);
    const result = await this.prisma.message.updateMany({
      where: { conversationId, senderId: { not: userId }, readAt: null },
      data: { readAt: new Date() },
    });
    this.logger.debug(
      `Conversation ${conversationId} marked read by ${userId} (${result.count} messages)`,
    );
    return { updated: result.count };
  }

  private async assertMember(userId: string, conversationId: string) {
    const conversation = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
      select: { id: true, customerId: true, workerUserId: true },
    });

    if (!conversation) throw new NotFoundException('Conversation not found');
    if (conversation.customerId !== userId && conversation.workerUserId !== userId) {
      throw new ForbiddenException('You do not have access to this conversation');
    }
    return conversation;
  }

  private otherParticipant(
    conversation: { customerId: string; customer: Participant; worker: Participant },
    userId: string,
  ): Participant {
    return conversation.customerId === userId ? conversation.worker : conversation.customer;
  }
}
