import { Global, Module } from '@nestjs/common';
import { CacheService } from './cache.service';
import { CacheStore } from './redis-keys';
import { RedisService } from './redis.service';

@Global()
@Module({
  providers: [RedisService, CacheService, CacheStore],
  exports: [RedisService, CacheService, CacheStore],
})
export class RedisModule {}
