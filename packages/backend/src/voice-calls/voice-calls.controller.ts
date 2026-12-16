import {
  Body,
  Controller,
  ForbiddenException,
  HttpCode,
  HttpStatus,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import { timingSafeEqual } from 'crypto';
import { z } from 'zod';
import { ENV } from '../config';
import { Public, Roles } from '../common/decorators';
import { ZodValidate } from '../common/pipes';
import { UserRole } from '@prisma/client';
import { VoiceCallsService } from './voice-calls.service';

const SimulateSchema = z.object({
  requestId: z.string().uuid(),
  digit: z.enum(['1', '2']),
});

/** Exotel posts form-encoded fields (CallSid, digits, CustomField, ...). */
type ExotelFormBody = Record<string, string | undefined>;

@ApiTags('voice-calls')
@Controller('api/v1/voice-calls')
export class VoiceCallsController {
  constructor(
    private readonly config: ConfigService,
    private readonly voiceCalls: VoiceCallsService,
  ) {}

  /**
   * Shared-secret check for Exotel callbacks. Exotel webhooks are not
   * HMAC-signed, so the Passthru URL (dashboard) and the StatusCallback URL
   * (built by VoiceCallsService) carry ?key=<EXOTEL_WEBHOOK_SECRET>.
   * Enforcement only applies when the secret is configured.
   */
  private assertWebhookKey(key?: string): void {
    const expected = this.config.get<string>(ENV.EXOTEL_WEBHOOK_SECRET);
    if (!expected) return;
    const provided = Buffer.from(key ?? '');
    const want = Buffer.from(expected);
    if (
      provided.length !== want.length ||
      !timingSafeEqual(provided, want)
    ) {
      throw new ForbiddenException('Invalid webhook key');
    }
  }

  private durationSeconds(body: ExotelFormBody): number | undefined {
    const raw =
      body.ConversationDuration ?? body.conversationDuration ?? body.Duration;
    const parsed = raw ? Number(raw) : NaN;
    return Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed) : undefined;
  }

  @Public()
  @Post('exotel/decision')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Exotel Passthru callback: worker pressed 1 (confirm) or 2 (reject)',
  })
  async exotelDecision(
    @Body() body: ExotelFormBody,
    @Query('key') key?: string,
  ) {
    this.assertWebhookKey(key);
    return this.voiceCalls.handleDigit({
      providerCallSid: body.CallSid ?? body.callSid,
      customField: body.CustomField ?? body.customField,
      digits: body.digits ?? body.Digits,
    });
  }

  @Public()
  @Post('exotel/status')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Exotel StatusCallback: terminal call outcome (answered/no-answer/busy/failed)',
  })
  async exotelStatus(
    @Body() body: ExotelFormBody,
    @Query('key') key?: string,
  ) {
    this.assertWebhookKey(key);
    return this.voiceCalls.handleStatusCallback({
      providerCallSid: body.CallSid ?? body.callSid,
      customField: body.CustomField ?? body.customField,
      status: body.Status ?? body.status,
      durationSec: this.durationSeconds(body),
      recordingUrl: body.RecordingUrl ?? body.recordingUrl,
    });
  }

  @Roles(UserRole.ADMIN)
  @ApiBearerAuth()
  @Post('simulate')
  @ApiOperation({
    summary: 'Admin/dev only: apply a simulated press-1/press-2 decision without Exotel',
  })
  async simulate(
    @Body(ZodValidate(SimulateSchema)) body: z.infer<typeof SimulateSchema>,
  ) {
    return this.voiceCalls.simulateDecision(body.requestId, body.digit);
  }
}
