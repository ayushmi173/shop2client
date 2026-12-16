import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ServiceRequestStatus } from '@prisma/client';
import { PrismaService } from '../prisma';
import { ENV } from '../config';
import { ServiceRequestsService } from '../service-requests/service-requests.service';
import { NotificationPreferenceService } from '../notification-preferences/notification-preferences.service';
import { VoiceCallQueue } from '../jobs/voice-call.queue';
import { createLogger } from '../common/logger/app-logger';
import {
  VOICE_PROVIDER_CLIENT,
  VoiceProviderClient,
} from './providers/voice-provider.interface';

export interface ExotelDecisionInput {
  providerCallSid?: string;
  /** Exotel CustomField — we pass the service-request id here. */
  customField?: string;
  /** Raw digits param (Exotel wraps it in double quotes). */
  digits?: string;
}

export interface ExotelStatusInput {
  providerCallSid?: string;
  customField?: string;
  status?: string;
  durationSec?: number;
  recordingUrl?: string;
}

const TERMINAL_ATTEMPT_STATUSES = ['CONFIRMED', 'REJECTED', 'IGNORED'];

/**
 * Booking-confirmation voice calls (Exotel IVR):
 *
 * 1. After a customer books an assigned worker, a BullMQ job lands here.
 * 2. We call the worker; the Exotel flow plays the booking prompt and
 *    gathers ONE digit (1 = confirm, 2 = reject).
 * 3. The flow's Passthru applet posts `digits` + `CustomField` (requestId)
 *    to handleDigit(), which drives the SAME accept/reject service methods
 *    the app buttons use — one source of truth for booking state.
 * 4. Exotel's StatusCallback posts the terminal call outcome; no-answer /
 *    busy / no-digit calls retry a capped number of times, then the
 *    existing push/SMS/WhatsApp + response-deadline escalation takes over.
 */
@Injectable()
export class VoiceCallsService {
  private readonly logger = createLogger(VoiceCallsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly preferences: NotificationPreferenceService,
    private readonly serviceRequests: ServiceRequestsService,
    private readonly voiceCallQueue: VoiceCallQueue,
    @Inject(VOICE_PROVIDER_CLIENT)
    private readonly provider: VoiceProviderClient,
  ) {}

  private get maxAttempts(): number {
    return this.config.get<number>(ENV.VOICE_CALL_MAX_ATTEMPTS, 3);
  }

  private get retryDelayMinutes(): number {
    return this.config.get<number>(ENV.VOICE_CALL_RETRY_DELAY_MINUTES, 5);
  }

  private get quietStartHour(): number {
    return this.config.get<number>(ENV.VOICE_CALL_START_HOUR, 8);
  }

  private get quietEndHour(): number {
    return this.config.get<number>(ENV.VOICE_CALL_END_HOUR, 22);
  }

  private statusCallbackUrl(): string | null {
    const base = this.config.get<string>(ENV.BACKEND_URL);
    if (!base) return null;
    const secret = this.config.get<string>(ENV.EXOTEL_WEBHOOK_SECRET);
    const key = secret ? `?key=${encodeURIComponent(secret)}` : '';
    return `${base.replace(/\/$/, '')}/api/v1/voice-calls/exotel/status${key}`;
  }

  /** Current hour in Asia/Kolkata (workers are called in local time). */
  private istHour(date = new Date()): number {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Kolkata',
      hour: 'numeric',
      hour12: false,
    }).formatToParts(date);
    const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? 12);
    return hour % 24;
  }

  private isCallingHours(): boolean {
    const hour = this.istHour();
    return hour >= this.quietStartHour && hour < this.quietEndHour;
  }

  /** Ms to wait until the next calling window opens (IST). */
  private msUntilCallingWindow(): number {
    const hour = this.istHour();
    const waits = [this.quietStartHour - hour, this.quietStartHour - hour + 24]
      .filter((h) => h > 0)
      .sort((a, b) => a - b);
    const waitHours = waits[0] ?? 1;
    // Approximate: enough for a delayed job, exactness is not critical.
    return waitHours * 60 * 60 * 1000;
  }

  async initiateConfirmationCall(
    requestId: string,
    attemptNumber = 1,
  ): Promise<{ success: boolean; skipped?: string; error?: string }> {
    const request = await this.prisma.serviceRequest.findFirst({
      where: {
        id: requestId,
        status: ServiceRequestStatus.PENDING,
        deletedAt: null,
      },
      select: {
        id: true,
        workerId: true,
        worker: { select: { phone: true } },
      },
    });
    if (!request?.workerId) {
      return { success: true, skipped: 'request_not_pending_or_unassigned' };
    }
    const workerPhone = request.worker?.phone ?? '';
    if (!workerPhone) {
      return { success: true, skipped: 'worker_phone_missing' };
    }

    const preference = await this.preferences.getOrCreate(request.workerId);
    if (!preference.voiceCalls) {
      return { success: true, skipped: 'worker_opted_out' };
    }

    // Idempotent per (request, attempt): a duplicated job must not re-call.
    const existing = await this.prisma.callAttempt.findFirst({
      where: { serviceRequestId: requestId, attemptNumber },
      select: { id: true },
    });
    if (existing) {
      return { success: true, skipped: 'attempt_already_recorded' };
    }

    if (!this.isCallingHours()) {
      await this.voiceCallQueue.enqueueConfirmation(
        { requestId, attemptNumber },
        { delay: this.msUntilCallingWindow() },
      );
      this.logger.info('Voice confirmation deferred to calling hours', {
        event: 'voice.call.deferred_quiet_hours',
        requestId,
        workerId: request.workerId,
      });
      return { success: true, skipped: 'quiet_hours_deferred' };
    }

    const attempt = await this.prisma.callAttempt.create({
      data: {
        serviceRequestId: requestId,
        workerId: request.workerId,
        provider: this.provider.name,
        status: 'INITIATED',
        attemptNumber,
      },
    });

    const result = await this.provider.placeConfirmationCall({
      toPhone: workerPhone,
      customField: requestId,
      statusCallbackUrl: this.statusCallbackUrl() ?? '',
    });

    if (!result.success) {
      await this.prisma.callAttempt.update({
        where: { id: attempt.id },
        data: { status: 'FAILED', error: result.error ?? 'place_call_failed' },
      });
      this.logger.warn('Voice confirmation call could not be placed', {
        event: 'voice.call.place_failed',
        requestId,
        workerId: request.workerId,
        error: result.error,
      });
      await this.scheduleRetryIfPending(requestId, attemptNumber);
      return { success: false, error: result.error };
    }

    await this.prisma.callAttempt.update({
      where: { id: attempt.id },
      data: {
        providerCallSid: result.providerCallSid,
        status: this.provider.name === 'mock' ? 'MOCK' : 'INITIATED',
      },
    });
    this.logger.info('Voice confirmation call placed', {
      event: 'voice.call.placed',
      requestId,
      workerId: request.workerId,
      attemptNumber,
      provider: this.provider.name,
    });
    return { success: true };
  }

  /** Exotel wraps digits in double quotes: "\"1\"" -> "1". */
  static parseDigit(raw: string | undefined | null): string | null {
    if (!raw) return null;
    const cleaned = raw.replace(/["\s]/g, '');
    const match = cleaned.match(/[0-9*#]/);
    return match ? match[0] : null;
  }

  /**
   * Passthru-applet callback from the IVR flow: 1 = confirm, 2 = reject.
   * Atomically claims the attempt so a retried callback (or a worker who
   * also taps the app button) cannot double-apply the decision.
   */
  async handleDigit(input: ExotelDecisionInput): Promise<{ success: boolean }> {
    const digit = VoiceCallsService.parseDigit(input.digits);
    if (!digit) {
      this.logger.debug('Voice decision callback without a digit', {
        event: 'voice.decision.no_digit',
        providerCallSid: input.providerCallSid,
      });
      return { success: true };
    }

    let attempt = input.providerCallSid
      ? await this.prisma.callAttempt.findUnique({
          where: { providerCallSid: input.providerCallSid },
        })
      : null;
    const requestId = attempt?.serviceRequestId ?? input.customField;
    if (!requestId) {
      this.logger.warn('Voice decision callback cannot be matched', {
        event: 'voice.decision.unmatched',
        providerCallSid: input.providerCallSid,
      });
      return { success: true };
    }
    if (!attempt) {
      attempt = await this.prisma.callAttempt.findFirst({
        where: {
          serviceRequestId: requestId,
          status: { notIn: TERMINAL_ATTEMPT_STATUSES },
        },
        orderBy: { createdAt: 'desc' },
      });
    }
    if (!attempt) {
      this.logger.warn('Voice decision callback has no matching attempt', {
        event: 'voice.decision.no_attempt',
        requestId,
      });
      return { success: true };
    }

    const decisionStatus =
      digit === '1' ? 'CONFIRMED' : digit === '2' ? 'REJECTED' : 'ANSWERED';
    const claimed = await this.prisma.callAttempt.updateMany({
      where: {
        id: attempt.id,
        status: { notIn: TERMINAL_ATTEMPT_STATUSES },
      },
      data: { digitPressed: digit, status: decisionStatus },
    });
    if (claimed.count === 0) {
      this.logger.debug('Voice decision duplicate callback ignored', {
        event: 'voice.decision.duplicate',
        attemptId: attempt.id,
      });
      return { success: true };
    }

    if (digit === '1' || digit === '2') {
      try {
        if (digit === '1') {
          await this.serviceRequests.acceptRequest(attempt.serviceRequestId, attempt.workerId, {
            note: 'Confirmed by automated voice call (press 1)',
          });
        } else {
          await this.serviceRequests.rejectRequest(
            attempt.serviceRequestId,
            attempt.workerId,
            'Rejected by automated voice call (press 2)',
          );
        }
        this.logger.info('Booking decision applied from voice call', {
          event: 'voice.decision.applied',
          requestId: attempt.serviceRequestId,
          workerId: attempt.workerId,
          digit,
        });
      } catch (error) {
        // e.g. already accepted/rejected in the app — the booking state is
        // authoritative, the call attempt just records what happened.
        this.logger.warn('Voice decision could not be applied to booking', {
          event: 'voice.decision.apply_failed',
          requestId: attempt.serviceRequestId,
          digit,
          error: error instanceof Error ? error.message : String(error),
        });
        await this.prisma.callAttempt.update({
          where: { id: attempt.id },
          data: {
            status: 'IGNORED',
            error: error instanceof Error ? error.message : String(error),
          },
        });
      }
    }
    return { success: true };
  }

  /** Exotel StatusCallback: terminal outcome + retries for missed calls. */
  async handleStatusCallback(
    input: ExotelStatusInput,
  ): Promise<{ success: boolean }> {
    if (!input.providerCallSid) return { success: true };
    const attempt = await this.prisma.callAttempt.findUnique({
      where: { providerCallSid: input.providerCallSid },
    });
    if (!attempt) {
      this.logger.debug('Voice status callback for unknown call', {
        event: 'voice.status.unknown_call',
        providerCallSid: input.providerCallSid,
        status: input.status,
      });
      return { success: true };
    }

    const status = (input.status ?? '').toLowerCase();
    const outcome =
      status === 'no-answer'
        ? 'NO_ANSWER'
        : status === 'busy'
          ? 'BUSY'
          : status === 'failed'
            ? 'FAILED'
            : null;

    await this.prisma.callAttempt.update({
      where: { id: attempt.id },
      data: {
        // Never overwrite a press-1/press-2 decision with a generic outcome.
        ...(outcome ? { status: outcome } : {}),
        durationSec: input.durationSec ?? attempt.durationSec,
        recordingUrl: input.recordingUrl ?? attempt.recordingUrl,
      },
    });

    // Retry missed/ignored calls (not decisions) while the booking pends.
    const needsRetry =
      outcome !== null ||
      (status === 'completed' &&
        !TERMINAL_ATTEMPT_STATUSES.includes(attempt.status));
    if (needsRetry) {
      await this.scheduleRetryIfPending(
        attempt.serviceRequestId,
        attempt.attemptNumber,
      );
    }
    return { success: true };
  }

  private async scheduleRetryIfPending(
    requestId: string,
    attemptNumber: number,
  ): Promise<void> {
    if (attemptNumber >= this.maxAttempts) return;
    const request = await this.prisma.serviceRequest.findFirst({
      where: {
        id: requestId,
        status: ServiceRequestStatus.PENDING,
        deletedAt: null,
      },
      select: { id: true },
    });
    if (!request) return;
    await this.voiceCallQueue.enqueueConfirmation(
      { requestId, attemptNumber: attemptNumber + 1 },
      { delay: this.retryDelayMinutes * 60 * 1000 },
    );
    this.logger.info('Voice confirmation retry scheduled', {
      event: 'voice.call.retry_scheduled',
      requestId,
      nextAttempt: attemptNumber + 1,
    });
  }

  /** Admin/dev helper: run a decision through the real handler without Exotel. */
  async simulateDecision(
    requestId: string,
    digit: string,
  ): Promise<{ success: boolean }> {
    const request = await this.prisma.serviceRequest.findFirst({
      where: { id: requestId, deletedAt: null },
      select: { workerId: true },
    });
    if (!request?.workerId) return { success: false };
    const attempt = await this.prisma.callAttempt.create({
      data: {
        serviceRequestId: requestId,
        workerId: request.workerId,
        provider: 'mock',
        status: 'MOCK',
        attemptNumber: 0,
      },
    });
    await this.handleDigit({
      providerCallSid: attempt.providerCallSid ?? undefined,
      customField: requestId,
      digits: digit,
    });
    return { success: true };
  }
}
