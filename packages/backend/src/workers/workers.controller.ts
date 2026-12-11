import {
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiQuery,
} from '@nestjs/swagger';
import { WorkersService } from './workers.service';
import {
  WorkerSearchSchema,
  UpdateWorkerProfileSchema,
  UpdateWorkerDocumentsSchema,
  UpdateAvailabilitySchema,
  AddProfessionSchema,
  RecordWorkerCallSchema,
} from './dto';
import type {
  WorkerSearchDto,
  UpdateWorkerProfileDto,
  UpdateWorkerDocumentsDto,
  UpdateAvailabilityDto,
  AddProfessionDto,
  RecordWorkerCallDto,
} from './dto';
import { ZodValidate } from '../common/pipes';
import { Public, CurrentUser, Roles } from '../common/decorators';
import { JwtAuthGuard, RolesGuard } from '../common/guards';
import { User, UserRole } from '@prisma/client';

@ApiTags('workers')
@Controller('api/v1/workers')
export class WorkersController {
  constructor(private readonly workersService: WorkersService) {}

  // ============================================
  // PUBLIC ENDPOINTS
  // ============================================

  @Public()
  @Get('search')
  @ApiOperation({ summary: 'Search workers with filters' })
  @ApiResponse({ status: 200, description: 'List of workers' })
  @ApiQuery({ name: 'latitude', required: false })
  @ApiQuery({ name: 'longitude', required: false })
  @ApiQuery({ name: 'city', required: false })
  @ApiQuery({ name: 'professionSlug', required: false })
  @ApiQuery({ name: 'minRating', required: false })
  @ApiQuery({ name: 'isVerified', required: false })
  @ApiQuery({
    name: 'sortBy',
    required: false,
    enum: ['distance', 'rating', 'trustScore', 'price', 'experience'],
  })
  async searchWorkers(
    @Query(ZodValidate(WorkerSearchSchema)) query: WorkerSearchDto,
  ) {
    const result = await this.workersService.searchWorkers(query);
    return {
      success: true,
      ...result,
    };
  }

  @Public()
  @Get('leaderboard')
  @ApiOperation({ summary: 'Get opt-in top professionals for a time period' })
  @ApiQuery({
    name: 'period',
    required: false,
    enum: ['week', 'month', 'year'],
  })
  @ApiQuery({ name: 'profession', required: false })
  @ApiQuery({ name: 'city', required: false })
  async getLeaderboard(
    @Query('period') period?: string,
    @Query('profession') profession?: string,
    @Query('city') city?: string,
  ) {
    const safePeriod =
      period === 'week' || period === 'year' ? period : 'month';
    return {
      success: true,
      data: await this.workersService.getLeaderboard(
        safePeriod,
        profession?.trim().slice(0, 80) || undefined,
        city?.trim().slice(0, 80) || undefined,
      ),
    };
  }

  @Get(':id/contact')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get worker contact number for signed-in users' })
  async getWorkerContact(@Param('id') id: string) {
    const contact = await this.workersService.getWorkerContact(id);
    return {
      success: true,
      data: contact,
    };
  }

  @Public()
  @Get(':id')
  @ApiOperation({ summary: 'Get worker details by ID' })
  @ApiResponse({ status: 200, description: 'Worker details' })
  @ApiResponse({ status: 404, description: 'Worker not found' })
  async getWorkerById(@Param('id') id: string) {
    const worker = await this.workersService.getWorkerById(id);
    return {
      success: true,
      data: worker,
    };
  }

  // ============================================
  // WORKER PROFILE MANAGEMENT
  // ============================================

  @Get('me/profile')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.WORKER)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get own worker profile' })
  @ApiResponse({ status: 200, description: 'Worker profile' })
  async getMyProfile(@CurrentUser() user: User) {
    const worker = await this.workersService.getWorkerByUserId(user.id);
    return {
      success: true,
      data: worker,
    };
  }

  @Get('me/analytics')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.WORKER)
  @ApiBearerAuth()
  @ApiOperation({
    summary:
      'Get profile views, calls, acceptance rate, and earnings analytics',
  })
  async getMyAnalytics(@CurrentUser() user: User) {
    const analytics = await this.workersService.getWorkerAnalytics(user.id);
    return {
      success: true,
      data: analytics,
    };
  }

  @Post('me/call-events')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.WORKER)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Record a call started from an accepted job' })
  async recordCallEvent(
    @CurrentUser() user: User,
    @Body(ZodValidate(RecordWorkerCallSchema)) dto: RecordWorkerCallDto,
  ) {
    const event = await this.workersService.recordCallEvent(user.id, dto);
    return { success: true, data: event };
  }

  @Get('me/call-events')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.WORKER)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get call activity for the current worker' })
  async getCallStats(@CurrentUser() user: User) {
    const stats = await this.workersService.getCallStats(user.id);
    return { success: true, data: stats };
  }

  @Get('me/documents')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.WORKER)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get own identity documents' })
  @ApiResponse({ status: 200, description: 'Worker identity documents' })
  async getMyDocuments(@CurrentUser() user: User) {
    const documents = await this.workersService.getWorkerDocuments(user.id);
    return {
      success: true,
      data: documents,
    };
  }

  @Put('me/profile')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.WORKER)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update worker profile' })
  @ApiResponse({ status: 200, description: 'Profile updated' })
  async updateProfile(
    @CurrentUser() user: User,
    @Body(ZodValidate(UpdateWorkerProfileSchema)) dto: UpdateWorkerProfileDto,
  ) {
    const result = await this.workersService.updateProfile(user.id, dto);
    return {
      success: true,
      message: 'Profile updated successfully',
      data: result,
    };
  }

  @Put('me/availability')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.WORKER)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update availability slots' })
  @ApiResponse({ status: 200, description: 'Availability updated' })
  async updateAvailability(
    @CurrentUser() user: User,
    @Body(ZodValidate(UpdateAvailabilitySchema)) dto: UpdateAvailabilityDto,
  ) {
    const result = await this.workersService.updateAvailability(user.id, dto);
    return {
      success: true,
      message: 'Availability updated successfully',
      data: result,
    };
  }

  @Patch('me/documents')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.WORKER)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update identity documents (Aadhaar, selfie)' })
  @ApiResponse({ status: 200, description: 'Documents updated' })
  async updateDocuments(
    @CurrentUser() user: User,
    @Body(ZodValidate(UpdateWorkerDocumentsSchema))
    dto: UpdateWorkerDocumentsDto,
  ) {
    const result = await this.workersService.updateWorkerDocuments(
      user.id,
      dto,
    );
    return {
      success: true,
      message: 'Documents updated successfully. Re-verification required.',
      data: result,
    };
  }

  // ============================================
  // PROFESSION MANAGEMENT
  // ============================================

  @Post('me/professions')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.WORKER)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Add profession to profile' })
  @ApiResponse({ status: 201, description: 'Profession added' })
  async addProfession(
    @CurrentUser() user: User,
    @Body(ZodValidate(AddProfessionSchema)) dto: AddProfessionDto,
  ) {
    const result = await this.workersService.addProfession(user.id, dto);
    return {
      success: true,
      message: 'Profession added successfully',
      data: result,
    };
  }

  @Delete('me/professions/:professionId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.WORKER)
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Remove profession from profile' })
  @ApiResponse({ status: 200, description: 'Profession removed' })
  async removeProfession(
    @CurrentUser() user: User,
    @Param('professionId') professionId: string,
  ) {
    await this.workersService.removeProfession(user.id, professionId);
    return {
      success: true,
      message: 'Profession removed successfully',
    };
  }
}
