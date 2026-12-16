import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ENV } from '../../config';
import { createLogger } from '../../common/logger/app-logger';
import { maskPhoneNumber } from '../../common/logger/log-redact';
import {
  normalizeIndianPhone,
  PlaceCallInput,
  PlaceCallResult,
  VoiceProviderClient,
} from './voice-provider.interface';

/**
 * Exotel outbound-call-to-flow API:
 *   POST https://api.exotel.com/v1/Accounts/{sid}/Calls/connect
 *   Basic auth (API key:secret), form-encoded body.
 *
 * The called worker lands in the IVR flow identified by EXOTEL_FLOW_URL
 * (an Exotel flow/applet URL, e.g.
 * http://my.exotel.com/{sid}/exoml/start_voice/{app_id}, or built from
 * EXOTEL_APP_ID). The flow should be, in the Exotel dashboard:
 *   GatherUserInput applet (audio/TTS prompt, max 1 digit)
 *     -> Passthru applet -> POST /api/v1/voice-calls/exotel/decision
 *        (receives CallSid, digits, CustomField)
 *     -> Play applet ("Dhanyavaad, booking confirm ho gayi hai") -> hangup
 * CustomField (set to the service-request id) is echoed to every webhook,
 * which is how the decision/status callbacks find the booking.
 */
@Injectable()
export class ExotelVoiceProvider implements VoiceProviderClient {
  readonly name = 'exotel';
  private readonly logger = createLogger(ExotelVoiceProvider.name);

  constructor(private readonly config: ConfigService) {}

  isConfigured(): boolean {
    return Boolean(
      this.config.get<string>(ENV.EXOTEL_ACCOUNT_SID) &&
        this.config.get<string>(ENV.EXOTEL_API_KEY) &&
        this.config.get<string>(ENV.EXOTEL_API_SECRET) &&
        this.config.get<string>(ENV.EXOTEL_VIRTUAL_NUMBER) &&
        this.flowUrl(),
    );
  }

  /** Full start_voice URL for the confirmation flow, if discoverable. */
  flowUrl(): string | null {
    const explicit = this.config.get<string>(ENV.EXOTEL_FLOW_URL);
    if (explicit) return explicit;
    const sid = this.config.get<string>(ENV.EXOTEL_ACCOUNT_SID);
    const appId = this.config.get<string>(ENV.EXOTEL_APP_ID);
    if (sid && appId) {
      return `http://my.exotel.com/${sid}/exoml/start_voice/${appId}`;
    }
    return null;
  }

  async placeConfirmationCall(
    input: PlaceCallInput,
  ): Promise<PlaceCallResult> {
    const to = normalizeIndianPhone(input.toPhone);
    if (!to) {
      return { success: false, error: `Invalid worker phone: ${input.toPhone}` };
    }
    const sid = this.config.get<string>(ENV.EXOTEL_ACCOUNT_SID);
    const apiKey = this.config.get<string>(ENV.EXOTEL_API_KEY);
    const apiSecret = this.config.get<string>(ENV.EXOTEL_API_SECRET);
    const callerId = this.config.get<string>(ENV.EXOTEL_VIRTUAL_NUMBER);
    const url = this.flowUrl();
    if (!sid || !apiKey || !apiSecret || !callerId || !url) {
      return { success: false, error: 'Exotel is not configured' };
    }

    const body = new URLSearchParams({
      From: to,
      CallerId: callerId,
      Url: url,
      // Transactional call type (registered transactional route).
      CallType: 'trans',
      // Ring up to 45s; hang up the flow after 2 minutes at most.
      TimeOut: '45',
      TimeLimit: '120',
      StatusCallback: input.statusCallbackUrl,
      StatusCallbackEvents: 'terminal,answered',
      CustomField: input.customField,
    });

    try {
      const response = await fetch(
        `https://api.exotel.com/v1/Accounts/${sid}/Calls/connect`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            Authorization: `Basic ${Buffer.from(`${apiKey}:${apiSecret}`).toString('base64')}`,
          },
          body,
        },
      );
      const data = (await response.json().catch(() => ({}))) as {
        Call?: { Sid?: string; Status?: string; ErrorMessage?: string };
        sid?: string;
        message?: string;
      };
      const providerCallSid = data.Call?.Sid ?? data.sid;
      if (!response.ok || !providerCallSid) {
        const error =
          data.Call?.ErrorMessage || data.message || `HTTP ${response.status}`;
        this.logger.error('Exotel confirmation call failed', new Error(error), {
          event: 'voice.call.exotel_failed',
          to: maskPhoneNumber(to),
          customField: input.customField,
        });
        return { success: false, error };
      }
      this.logger.info('Exotel confirmation call placed', {
        event: 'voice.call.exotel_placed',
        providerCallSid,
        to: maskPhoneNumber(to),
        customField: input.customField,
      });
      return { success: true, providerCallSid };
    } catch (error) {
      this.logger.error('Exotel confirmation call request errored', error as Error, {
        event: 'voice.call.exotel_error',
        to: maskPhoneNumber(to),
        customField: input.customField,
      });
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }
}

