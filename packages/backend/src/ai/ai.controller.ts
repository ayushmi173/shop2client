import { Body, Controller, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Public } from '../common/decorators';
import { ZodValidate } from '../common/pipes';
import { AiIntakeDto, AiIntakeSchema } from './ai.dto';
import { AiService } from './ai.service';

@ApiTags('ai')
@Controller('api/v1/ai')
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Public()
  @Post('intake')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Interpret a customer service description using local AI when configured, otherwise rules',
  })
  async intake(@Body(ZodValidate(AiIntakeSchema)) dto: AiIntakeDto) {
    return {
      success: true,
      data: await this.aiService.intake(dto),
    };
  }
}
