import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { AdminService } from './admin.service';
import {
  WorkerVerificationActionSchema,
  WorkerVerificationActionDto,
} from './dto';
import { ZodValidate } from '../common/pipes';
import { Roles } from '../common/decorators';
import { JwtAuthGuard, RolesGuard } from '../common/guards';
import { UserRole, User } from '@prisma/client';
import { CurrentUser } from '../common/decorators';
import {
  ReviewsService,
  ModerateReviewSchema,
  ModerateReviewDto,
} from '../reviews/reviews.service';

@ApiTags('admin')
@Controller('api/v1/admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
@ApiBearerAuth()
export class AdminController {
  constructor(
    private readonly adminService: AdminService,
    private readonly reviewsService: ReviewsService,
  ) {}

  @Get('workers/pending')
  @ApiOperation({ summary: 'List workers pending verification' })
  @ApiResponse({ status: 200, description: 'Pending workers list' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'search', required: false, type: String })
  async listPendingWorkers(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('search') search?: string,
  ) {
    return this.adminService.listPendingWorkers(
      page ? parseInt(page, 10) : 1,
      limit ? parseInt(limit, 10) : 20,
      search,
    );
  }

  @Get('workers')
  @ApiOperation({ summary: 'List all workers with optional status filter' })
  @ApiResponse({ status: 200, description: 'All workers list' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'status', required: false, enum: ['PENDING', 'VERIFIED', 'REJECTED'] })
  @ApiQuery({ name: 'search', required: false, type: String })
  async listAllWorkers(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('status') status?: string,
    @Query('search') search?: string,
  ) {
    return this.adminService.listAllWorkers(
      page ? parseInt(page, 10) : 1,
      limit ? parseInt(limit, 10) : 20,
      status,
      search,
    );
  }

  @Get('workers/:workerId')
  @ApiOperation({ summary: 'Get full worker profile for verification review' })
  @ApiResponse({ status: 200, description: 'Worker profile with documents' })
  async getWorkerDetail(@Param('workerId') workerId: string) {
    const worker = await this.adminService.getWorkerDetail(workerId);
    return {
      success: true,
      data: worker,
    };
  }

  @Post('workers/:workerId/verify')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Approve or reject worker verification' })
  @ApiResponse({ status: 200, description: 'Verification status updated' })
  async verifyWorker(
    @CurrentUser() user: User,
    @Param('workerId') workerId: string,
    @Body(ZodValidate(WorkerVerificationActionSchema)) dto: WorkerVerificationActionDto,
  ) {
    return this.adminService.verifyWorker(workerId, user.id, dto);
  }

  @Get('reviews')
  @ApiOperation({ summary: 'List reviews for moderation' })
  @ApiQuery({ name: 'status', required: false, enum: ['PENDING', 'APPROVED', 'FLAGGED', 'REMOVED'] })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'search', required: false, type: String })
  async listReviews(
    @Query('status') status?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('search') search?: string,
  ) {
    const result = await this.reviewsService.listReviewsForAdmin(
      status,
      page ? parseInt(page, 10) : 1,
      limit ? parseInt(limit, 10) : 20,
      search,
    );
    return { success: true, ...result };
  }

  @Post('reviews/:id/moderate')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Approve, remove or restore a review' })
  @ApiResponse({ status: 200, description: 'Review moderation applied' })
  async moderateReview(
    @CurrentUser() user: User,
    @Param('id') id: string,
    @Body(ZodValidate(ModerateReviewSchema)) dto: ModerateReviewDto,
  ) {
    const review = await this.reviewsService.moderateReview(id, user.id, dto);
    return {
      success: true,
      message: 'Review moderation applied',
      data: review,
    };
  }

  @Post('users/:userId/block')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Block a user account' })
  @ApiResponse({ status: 200, description: 'User blocked' })
  async blockUser(
    @CurrentUser() user: User,
    @Param('userId') userId: string,
    @Body() body: { reason: string },
  ) {
    return this.adminService.blockUser(userId, user.id, body.reason);
  }

  @Post('users/:userId/unblock')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Unblock a user account' })
  @ApiResponse({ status: 200, description: 'User unblocked' })
  async unblockUser(
    @CurrentUser() user: User,
    @Param('userId') userId: string,
  ) {
    return this.adminService.unblockUser(userId, user.id);
  }
}
