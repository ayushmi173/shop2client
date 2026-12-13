import { Global, Module } from '@nestjs/common';
import { LoggerService } from './logger.service';

/**
 * Makes the centralized logger available for dependency injection everywhere
 * without importing the module in every feature module.
 */
@Global()
@Module({
  providers: [LoggerService],
  exports: [LoggerService],
})
export class LoggerModule {}
