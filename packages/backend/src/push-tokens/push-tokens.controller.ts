import {
  Controller,
  Post,
  Delete,
  Param,
  UseGuards,
  Body,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { JwtAuthGuard } from '../common/guards';
import { User } from '@prisma/client';
import { CurrentUser } from '../common/decorators';
import { PushTokenService } from './push-tokens.service';

@ApiTags('push-tokens')
@Controller('api/v1/push-tokens')
export class PushTokensController {
  constructor(private readonly pushTokenService: PushTokenService) {}

  @Post()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Register Expo push token' })
  @ApiResponse({ status: 201, description: 'Push token registered' })
  async register(@CurrentUser() _user: User, @Body() body: { token: string; platform: string }) {
    return this.pushTokenService.register(_user.id, body.token, body.platform);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Revoke push token' })
  @ApiResponse({ status: 200, description: 'Push token revoked' })
  async revoke(@CurrentUser() _user: User, @Param('id') id: string) {
    return this.pushTokenService.revoke(id);
  }
}
