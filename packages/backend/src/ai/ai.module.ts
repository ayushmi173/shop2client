import { Module } from '@nestjs/common';
import { RedisModule } from '../redis';
import { AiController } from './ai.controller';
import { AiService } from './ai.service';

@Module({
  imports: [RedisModule],
  controllers: [AiController],
  providers: [AiService],
})
export class AiModule {}
