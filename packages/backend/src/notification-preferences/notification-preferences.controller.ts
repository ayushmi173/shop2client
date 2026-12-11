import {
  Controller,
  Get,
  Patch,
  Body,
  UseGuards,
  Delete,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { z } from 'zod';
import { JwtAuthGuard } from '../common/guards';
import { ZodValidate } from '../common/pipes';
import { CurrentUser } from '../common/decorators';
import { NotificationPreferenceService } from './notification-preferences.service';

const UpdatePreferencesSchema = z.object({
  sms: z.boolean().optional(),
  whatsapp: z.boolean().optional(),
  push: z.boolean().optional(),
  inApp: z.boolean().optional(),
  marketing: z.boolean().optional(),
});

@ApiTags('notification-preferences')
@Controller('api/v1/notification-preferences')
export class NotificationPreferencesController {
  constructor(
    private readonly preferenceService: NotificationPreferenceService,
  ) {}

  @Get()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Get user notification preferences' })
  @ApiResponse({ status: 200, description: 'User preferences retrieved' })
  async get(@CurrentUser() user: { id: string }) {
    return this.preferenceService.getOrCreate(user.id);
  }

  @Patch()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Update user notification preferences' })
  @ApiResponse({ status: 200, description: 'Preferences updated' })
  async update(
    @CurrentUser() user: { id: string },
    @Body(ZodValidate(UpdatePreferencesSchema))
    body: z.infer<typeof UpdatePreferencesSchema>,
  ) {
    return this.preferenceService.update(user.id, body);
  }

  @Delete()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Delete all preferences for the current user' })
  @ApiResponse({ status: 200, description: 'All preferences deleted' })
  async deleteAll(@CurrentUser() user: { id: string }) {
    await this.preferenceService.deleteAll(user.id);
    return { success: true };
  }
}
