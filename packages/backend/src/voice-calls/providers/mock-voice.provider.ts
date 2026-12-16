import { Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { createLogger } from '../../common/logger/app-logger';
import { maskPhoneNumber } from '../../common/logger/log-redact';
import {
  PlaceCallInput,
  PlaceCallResult,
  VoiceProviderClient,
} from './voice-provider.interface';

/**
 * Dev/no-credentials provider: logs the would-be call instead of placing it.
 * Exercise the full decision flow locally with
 * POST /api/v1/voice-calls/simulate.
 */
@Injectable()
export class MockVoiceProvider implements VoiceProviderClient {
  readonly name = 'mock';
  private readonly logger = createLogger(MockVoiceProvider.name);

  async placeConfirmationCall(input: PlaceCallInput): Promise<PlaceCallResult> {
    const providerCallSid = `mock-${randomUUID()}`;
    this.logger.info('Mock voice confirmation call "placed"', {
      event: 'voice.call.mock_placed',
      providerCallSid,
      to: maskPhoneNumber(input.toPhone),
      customField: input.customField,
    });
    return { success: true, providerCallSid };
  }
}
