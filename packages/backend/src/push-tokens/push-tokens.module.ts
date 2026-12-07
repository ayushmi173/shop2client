import { Module } from '@nestjs/common';
import { PushTokenService } from './push-tokens.service';
import { PushTokensController } from './push-tokens.controller';

@Module({
  controllers: [PushTokensController],
  providers: [PushTokenService],
  exports: [PushTokenService],
})
export class PushTokensModule {}
