import {
  Controller,
  Get,
  MessageEvent,
  Patch,
  Post,
  Param,
  Query,
  Sse,
  UseGuards,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { User } from '@prisma/client';
import { NotificationsService } from './notifications.service';
import { RealtimeEventsService } from './realtime-events.service';
import { JwtAuthGuard } from '../common/guards';
import { CurrentUser } from '../common/decorators';

@ApiTags('notifications')
@ApiBearerAuth()
@Controller('api/v1/notifications')
@UseGuards(JwtAuthGuard)
export class NotificationsController {
  constructor(
    private readonly notificationsService: NotificationsService,
    private readonly realtimeEvents: RealtimeEventsService,
  ) {}

  @Sse('stream')
  @ApiOperation({
    summary:
      'Real-time Server-Sent Events stream for notifications and messages',
  })
  stream(@CurrentUser() user: User): Observable<MessageEvent> {
    return this.realtimeEvents.subscribeForUser(user.id);
  }

  @Get()
  @ApiOperation({ summary: 'List notifications for the current user' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'unread', required: false, type: Boolean })
  async list(
    @CurrentUser() user: User,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('unread') unread?: string,
  ) {
    const parsedPage = page ? parseInt(page, 10) : 1;
    const parsedLimit = limit ? parseInt(limit, 10) : 20;
    const result = await this.notificationsService.list(
      user.id,
      Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1,
      Number.isFinite(parsedLimit) && parsedLimit > 0
        ? Math.min(50, parsedLimit)
        : 20,
      unread === 'true',
    );

    return { success: true, ...result };
  }

  @Get('unread-count')
  @ApiOperation({ summary: 'Unread notification count' })
  async unreadCount(@CurrentUser() user: User) {
    const result = await this.notificationsService.unreadCount(user.id);
    return { success: true, data: result };
  }

  @Patch(':id/read')
  @ApiOperation({ summary: 'Mark one notification as read' })
  async markRead(@CurrentUser() user: User, @Param('id') id: string) {
    await this.notificationsService.markRead(user.id, id);
    return { success: true };
  }

  @Post('read-all')
  @ApiOperation({ summary: 'Mark all notifications as read' })
  async markAllRead(@CurrentUser() user: User) {
    const result = await this.notificationsService.markAllRead(user.id);
    return { success: true, updated: result.updated };
  }
}
