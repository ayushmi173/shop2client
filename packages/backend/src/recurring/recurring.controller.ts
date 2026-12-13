import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { User } from '@prisma/client';
import { CurrentUser } from '../common/decorators';
import { ZodValidate } from '../common/pipes';
import { RecurringService } from './recurring.service';
import {
  CreateRecurringDto,
  CreateRecurringSchema,
  UpdateRecurringDto,
  UpdateRecurringSchema,
} from './dto';

@ApiTags('recurring')
@ApiBearerAuth()
@Controller('api/v1/recurring')
export class RecurringController {
  constructor(private readonly recurringService: RecurringService) {}

  @Post()
  @ApiOperation({ summary: 'Save a repeat job from a completed request' })
  async create(
    @CurrentUser() user: User,
    @Body(ZodValidate(CreateRecurringSchema)) dto: CreateRecurringDto,
  ) {
    return {
      success: true,
      data: await this.recurringService.createPlan(user.id, dto),
    };
  }

  @Get()
  @ApiOperation({ summary: 'List the repeat jobs of the current user' })
  async list(@CurrentUser() user: User) {
    return {
      success: true,
      data: await this.recurringService.list(user.id),
    };
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Change the interval or pause a repeat job' })
  async update(
    @CurrentUser() user: User,
    @Param('id') id: string,
    @Body(ZodValidate(UpdateRecurringSchema)) dto: UpdateRecurringDto,
  ) {
    return {
      success: true,
      data: await this.recurringService.update(user.id, id, dto),
    };
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Stop a repeat job' })
  async remove(@CurrentUser() user: User, @Param('id') id: string) {
    return {
      success: true,
      data: await this.recurringService.remove(user.id, id),
    };
  }
}
