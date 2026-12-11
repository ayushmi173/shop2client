import {
  Controller,
  Post,
  Delete,
  Param,
  UseGuards,
  Body,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { z } from 'zod';
import { JwtAuthGuard } from '../common/guards';
import { ZodValidate } from '../common/pipes';
import { User } from '@prisma/client';
import { CurrentUser } from '../common/decorators';
import { PushTokenService } from './push-tokens.service';

const RegisterPushTokenSchema = z.object({
  token: z.string().trim().min(10).max(512),
  platform: z.enum(['ios', 'android', 'expo', 'web']).default('expo'),
});

@ApiTags('push-tokens')
@Controller('api/v1/push-tokens')
export class PushTokensController {
  constructor(private readonly pushTokenService: PushTokenService) {}

  @Post()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Register Expo push token' })
  @ApiResponse({ status: 201, description: 'Push token registered' })
  async register(
    @CurrentUser() user: User,
    @Body(ZodValidate(RegisterPushTokenSchema))
    body: z.infer<typeof RegisterPushTokenSchema>,
  ) {
    return this.pushTokenService.register(user.id, body.token, body.platform);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Revoke push token' })
  @ApiResponse({ status: 200, description: 'Push token revoked' })
  async revoke(@CurrentUser() user: User, @Param('id') id: string) {
    return this.pushTokenService.revoke(id, user.id);
  }
}
