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
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiQuery,
} from '@nestjs/swagger';
import { z } from 'zod';
import {
  ReviewsService,
  CreateReviewSchema,
  WorkerResponseSchema,
  CreateReviewDto,
  WorkerResponseDto,
} from './reviews.service';

const ReportReviewSchema = z.object({
  reason: z.string().trim().max(500).optional(),
});

function parsePosInt(raw: string | undefined, fallback: number): number {
  if (!raw) return fallback;
  const n = parseInt(raw, 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}
import { ZodValidate } from '../common/pipes';
import { CurrentUser, Roles, Public } from '../common/decorators';
import { JwtAuthGuard, RolesGuard } from '../common/guards';
import { User, UserRole } from '@prisma/client';

@ApiTags('reviews')
@Controller('api/v1/reviews')
export class ReviewsController {
  constructor(private readonly reviewsService: ReviewsService) {}

  // ============================================
  // PUBLIC
  // ============================================

  @Public()
  @Get('featured')
  @ApiOperation({
    summary: 'Get top verified reviews for homepage testimonials',
  })
  async getFeaturedReviews() {
    const data = await this.reviewsService.getFeaturedReviews(3);
    return { success: true, data };
  }

  @Public()
  @Get('worker/:workerId/digest')
  @ApiOperation({
    summary: 'Get summarized customer feedback highlights for a worker',
  })
  async getWorkerReviewDigest(@Param('workerId') workerId: string) {
    const data = await this.reviewsService.getWorkerReviewDigest(workerId);
    return { success: true, data };
  }

  @Public()
  @Get('worker/:workerId')
  @ApiOperation({
    summary: 'Get published reviews for a worker (profile id or user id)',
  })
  @ApiResponse({
    status: 200,
    description: 'Reviews with summary and rating distribution',
  })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({
    name: 'sort',
    required: false,
    enum: ['recent', 'highest', 'lowest'],
  })
  @ApiQuery({ name: 'rating', required: false, type: Number })
  async getWorkerReviews(
    @Param('workerId') workerId: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('sort') sort?: string,
    @Query('rating') rating?: string,
  ) {
    const sortOption =
      sort === 'highest' || sort === 'lowest' || sort === 'recent'
        ? sort
        : 'recent';
    const ratingFilter = rating ? parseInt(rating, 10) : undefined;

    const result = await this.reviewsService.getWorkerReviews(
      workerId,
      parsePosInt(page, 1),
      parsePosInt(limit, 10),
      sortOption,
      ratingFilter &&
        Number.isFinite(ratingFilter) &&
        ratingFilter >= 1 &&
        ratingFilter <= 5
        ? ratingFilter
        : undefined,
    );

    return {
      success: true,
      ...result,
    };
  }

  // ============================================
  // CUSTOMER
  // ============================================

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.USER, UserRole.WORKER)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create a review for a completed service request' })
  @ApiResponse({ status: 201, description: 'Review created' })
  async createReview(
    @CurrentUser() user: User,
    @Body(ZodValidate(CreateReviewSchema)) dto: CreateReviewDto,
  ) {
    const review = await this.reviewsService.createReview(user.id, dto);
    return {
      success: true,
      message: 'Review submitted successfully',
      data: review,
    };
  }

  @Get('mine')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Reviews written by the current user' })
  async getMyReviews(@CurrentUser() user: User) {
    const reviews = await this.reviewsService.getAuthoredReviews(user.id);
    return { success: true, data: reviews };
  }

  @Get('eligibility/:serviceRequestId')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Whether the current user may review a service request',
  })
  async getEligibility(
    @CurrentUser() user: User,
    @Param('serviceRequestId') serviceRequestId: string,
  ) {
    const result = await this.reviewsService.getEligibility(
      serviceRequestId,
      user.id,
    );
    return { success: true, data: result };
  }

  // ============================================
  // WORKER
  // ============================================

  @Get('received')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.WORKER)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Reviews received by the current worker' })
  async getReceivedReviews(
    @CurrentUser() user: User,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    const result = await this.reviewsService.getReceivedReviews(
      user.id,
      parsePosInt(page, 1),
      parsePosInt(limit, 20),
    );
    return { success: true, ...result };
  }

  @Post(':id/respond')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.WORKER)
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Respond to a review' })
  @ApiResponse({ status: 200, description: 'Response added' })
  async respondToReview(
    @CurrentUser() user: User,
    @Param('id') id: string,
    @Body(ZodValidate(WorkerResponseSchema)) dto: WorkerResponseDto,
  ) {
    const result = await this.reviewsService.respondToReview(id, user.id, dto);
    return {
      success: true,
      message: 'Response added successfully',
      data: result,
    };
  }

  // ============================================
  // ENGAGEMENT
  // ============================================

  @Post(':id/helpful')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Mark review as helpful' })
  @ApiResponse({ status: 200, description: 'Marked as helpful' })
  async markHelpful(@CurrentUser() user: User, @Param('id') id: string) {
    await this.reviewsService.markHelpful(id, user.id);
    return {
      success: true,
      message: 'Review marked as helpful',
    };
  }

  @Post(':id/report')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Report a review' })
  @ApiResponse({ status: 200, description: 'Review reported' })
  async reportReview(
    @CurrentUser() user: User,
    @Param('id') id: string,
    @Body(ZodValidate(ReportReviewSchema)) body: { reason?: string },
  ) {
    await this.reviewsService.reportReview(id, user.id, body.reason);
    return {
      success: true,
      message: 'Review reported for moderation',
    };
  }
}
