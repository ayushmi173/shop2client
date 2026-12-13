import { Body, Controller, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Public } from '../common/decorators';
import { ZodValidate } from '../common/pipes';
import {
  AiIntakeDto,
  AiIntakeMediaDto,
  AiIntakeMediaSchema,
  AiIntakeSchema,
  AiJobSpecDto,
  AiJobSpecSchema,
} from './ai.dto';
import { AiService } from './ai.service';

@ApiTags('ai')
@Controller('api/v1/ai')
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Public()
  @Post('intake')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiOperation({
    summary:
      'Interpret a customer service description using local AI when configured, otherwise rules',
  })
  async intake(@Body(ZodValidate(AiIntakeSchema)) dto: AiIntakeDto) {
    return {
      success: true,
      data: await this.aiService.intake(dto),
    };
  }

  @Public()
  @Post('intake/media')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiOperation({
    summary:
      'Interpret a photo, a voice note or typed text into a service request',
  })
  async intakeMedia(
    @Body(ZodValidate(AiIntakeMediaSchema)) dto: AiIntakeMediaDto,
  ) {
    return {
      success: true,
      data: await this.aiService.intakeMedia(dto),
    };
  }

  @Public()
  @Post('job-spec')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiOperation({
    summary:
      'Generate a prefilled service request specification with fair price band',
  })
  async jobSpec(@Body(ZodValidate(AiJobSpecSchema)) dto: AiJobSpecDto) {
    return {
      success: true,
      data: await this.aiService.generateJobSpec(dto),
    };
  }
}
