import { forwardRef, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ENV } from '../config';
import { JobsModule } from '../jobs';
import { NotificationPreferencesModule } from '../notification-preferences/notification-preferences.module';
import { ServiceRequestsModule } from '../service-requests/service-requests.module';
import { VoiceCallsController } from './voice-calls.controller';
import { VoiceCallsService } from './voice-calls.service';
import { VoiceCallProcessor } from './voice-call.processor';
import { MockVoiceProvider } from './providers/mock-voice.provider';
import { ExotelVoiceProvider } from './providers/exotel-voice.provider';
import { VOICE_PROVIDER_CLIENT } from './providers/voice-provider.interface';

/**
 * Booking-confirmation voice calls (Exotel IVR, press 1/2).
 *
 * forwardRef on ServiceRequestsModule breaks the cycle:
 * ServiceRequestsModule -> VoiceCallsModule (enqueue side, via JobsModule's
 * VoiceCallQueue) and VoiceCallsModule -> ServiceRequestsService (decision
 * side: accept/reject a booking when the worker presses a key).
 *
 * Provider selection: VOICE_PROVIDER=exotel uses Exotel when fully
 * configured, otherwise the mock provider (also the default when unset), so
 * the whole flow runs locally with zero telephony credentials.
 */
@Module({
  imports: [
    ConfigModule,
    JobsModule,
    NotificationPreferencesModule,
    forwardRef(() => ServiceRequestsModule),
  ],
  controllers: [VoiceCallsController],
  providers: [
    VoiceCallsService,
    VoiceCallProcessor,
    MockVoiceProvider,
    ExotelVoiceProvider,
    {
      provide: VOICE_PROVIDER_CLIENT,
      inject: [ConfigService, ExotelVoiceProvider, MockVoiceProvider],
      useFactory: (
        config: ConfigService,
        exotel: ExotelVoiceProvider,
        mock: MockVoiceProvider,
      ) => {
        const configured = config.get<string>(ENV.VOICE_PROVIDER);
        if (configured === 'disabled') return mock;
        if (configured === 'exotel' || configured === undefined) {
          return exotel.isConfigured() ? exotel : mock;
        }
        return mock;
      },
    },
  ],
  exports: [VoiceCallsService],
})
export class VoiceCallsModule {}
