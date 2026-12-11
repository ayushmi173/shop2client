import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { NotificationType, UserRole } from '@prisma/client';
import { z } from 'zod';
import { Public } from '../common/decorators';
import { ZodValidate } from '../common/pipes';
import { PrismaService } from '../prisma';
import { NotificationsService } from './notifications.service';

const CreateSupportTicketSchema = z.object({
  name: z.string().trim().min(2, 'Enter your name').max(100),
  contact: z.string().trim().min(5, 'Enter a phone number or email').max(120),
  topic: z.string().trim().min(2).max(80).default('General'),
  message: z
    .string()
    .trim()
    .min(10, 'Describe your issue in at least 10 characters')
    .max(2000),
  requestNumber: z.string().trim().max(40).optional(),
});

type CreateSupportTicketDto = z.infer<typeof CreateSupportTicketSchema>;

@ApiTags('support')
@Controller('api/v1/support')
export class SupportController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  @Public()
  @Post('tickets')
  @HttpCode(HttpStatus.CREATED)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOperation({ summary: 'Submit a customer/worker support ticket' })
  @ApiResponse({ status: 201, description: 'Support ticket created' })
  async createTicket(
    @Body(ZodValidate(CreateSupportTicketSchema)) dto: CreateSupportTicketDto,
  ) {
    const ticketId = `SUP-${Date.now().toString(36).toUpperCase()}`;

    await this.prisma.auditLog.create({
      data: {
        action: 'CREATE',
        entityType: 'SupportTicket',
        entityId: ticketId,
        newValue: {
          ticketId,
          name: dto.name,
          contact: dto.contact,
          topic: dto.topic,
          message: dto.message,
          requestNumber: dto.requestNumber ?? null,
        },
      },
    });

    const admins = await this.prisma.user.findMany({
      where: { role: UserRole.ADMIN, isActive: true, isBlocked: false },
      select: { id: true },
    });

    await Promise.all(
      admins.map((admin) =>
        this.notifications.notify({
          userId: admin.id,
          type: NotificationType.SYSTEM,
          title: `Support ticket ${ticketId} · ${dto.topic}`,
          message: `${dto.name} (${dto.contact}): ${dto.message}`,
          data: {
            kind: 'SUPPORT_TICKET',
            ticketId,
            topic: dto.topic,
            requestNumber: dto.requestNumber ?? null,
          },
        }),
      ),
    );

    return {
      success: true,
      message:
        'Support request received. Our team will get back to you shortly.',
      data: { ticketId, createdAt: new Date().toISOString() },
    };
  }
}
