import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { User } from '@prisma/client';
import { MessagesService } from './messages.service';
import { JwtAuthGuard } from '../common/guards';
import { CurrentUser } from '../common/decorators';

@ApiTags('messages')
@ApiBearerAuth()
@Controller('api/v1/messages')
@UseGuards(JwtAuthGuard)
export class MessagesController {
  constructor(private readonly messagesService: MessagesService) {}

  @Post('start')
  @ApiOperation({
    summary: 'Open the thread with a worker (creates it on first contact)',
  })
  async start(
    @CurrentUser() user: User,
    @Body('workerId') workerId: string,
    @Body('customerId') customerId?: string,
  ) {
    const data = await this.messagesService.startConversation(
      user.id,
      workerId,
      user.role,
      customerId,
    );
    return { success: true, data };
  }

  @Get('conversations')
  @ApiOperation({ summary: 'List the current user’s conversations' })
  async list(@CurrentUser() user: User) {
    const data = await this.messagesService.listConversations(user.id);
    return { success: true, data };
  }

  @Get('conversations/:id')
  @ApiOperation({ summary: 'List messages in a conversation' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  async messages(
    @CurrentUser() user: User,
    @Param('id') id: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    const parsedPage = page ? parseInt(page, 10) : 1;
    const parsedLimit = limit ? parseInt(limit, 10) : 100;
    const result = await this.messagesService.listMessages(
      user.id,
      id,
      Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1,
      Number.isFinite(parsedLimit) && parsedLimit > 0 ? parsedLimit : 100,
    );
    return { success: true, ...result };
  }

  @Post('conversations/:id')
  @ApiOperation({ summary: 'Send a message in a conversation' })
  async send(
    @CurrentUser() user: User,
    @Param('id') id: string,
    @Body('body') body: string,
  ) {
    const data = await this.messagesService.sendMessage(user.id, id, body);
    return { success: true, data };
  }

  @Post('conversations/:id/read')
  @ApiOperation({ summary: 'Mark the other participant’s messages as read' })
  async read(@CurrentUser() user: User, @Param('id') id: string) {
    const data = await this.messagesService.markRead(user.id, id);
    return { success: true, data };
  }
}
