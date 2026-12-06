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

@ApiTags('admin')
@Controller('api/v1/admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
@ApiBearerAuth()
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('workers/pending')
  @ApiOperation({ summary: 'List workers pending verification' })
  @ApiResponse({ status: 200, description: 'Pending workers list' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  async listPendingWorkers(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.adminService.listPendingWorkers(
      page ? parseInt(page, 10) : 1,
      limit ? parseInt(limit, 10) : 20,
    );
  }

  @Get('workers')
  @ApiOperation({ summary: 'List all workers with optional status filter' })
  @ApiResponse({ status: 200, description: 'All workers list' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'status', required: false, enum: ['PENDING', 'VERIFIED', 'REJECTED'] })
  async listAllWorkers(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('status') status?: string,
  ) {
    return this.adminService.listAllWorkers(
      page ? parseInt(page, 10) : 1,
      limit ? parseInt(limit, 10) : 20,
      status,
    );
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
