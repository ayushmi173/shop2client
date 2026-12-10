import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  Req,
  Headers,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import type { Request } from 'express';
import { z } from 'zod';
import { ServiceRequestsService } from './service-requests.service';
import {
  CreateServiceRequestSchema,
  ServiceRequestQuerySchema,
  WorkerActionSchema,
  CompleteRequestSchema,
  CancelRequestSchema,
  ConfirmPaymentSchema,
  CreatePaymentOrderSchema,
  VerifyBookingPaymentSchema,
  WorkStageOtpSchema,
  SosAlertSchema,
  SafetyIncidentActionSchema,
  QuoteRequestSchema,
  RescheduleRequestSchema,
  CreateDisputeSchema,
  ResolveDisputeSchema,
  QuoteRequestDto,
  RescheduleRequestDto,
  CreateDisputeDto,
  ResolveDisputeDto,
  ConfirmPaymentDto,
  CreatePaymentOrderDto,
  VerifyBookingPaymentDto,
  CreateServiceRequestDto,
  ServiceRequestQueryDto,
  WorkerActionDto,
  CompleteRequestDto,
  CancelRequestDto,
  WorkStageOtpDto,
  SosAlertDto,
  SafetyIncidentActionDto,
} from './dto';
import { ZodValidate } from '../common/pipes';
import { CurrentUser, Public, Roles } from '../common/decorators';
import { JwtAuthGuard, RolesGuard } from '../common/guards';
import { User, UserRole } from '@prisma/client';

@ApiTags('service-requests')
@Controller('api/v1/service-requests')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiBearerAuth()
export class ServiceRequestsController {
  constructor(private readonly serviceRequestsService: ServiceRequestsService) {}

  // ============================================
  // PAYMENT WEBHOOK (Public - Razorpay calls this)
  // ============================================

  @Public()
  @Post('payments/webhook')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Razorpay webhook for booking payments' })
  async paymentWebhook(
    @Headers('x-razorpay-signature') signature: string,
    @Req() req: Request & { rawBody?: Buffer },
  ) {
    const rawBody = req.rawBody
      ? req.rawBody.toString('utf8')
      : JSON.stringify(req.body ?? {});
    return this.serviceRequestsService.handlePaymentWebhook(rawBody, signature ?? '');
  }

  // ============================================
  // USER ENDPOINTS
  // ============================================

  @Post()
  @Roles(UserRole.USER, UserRole.WORKER)
  @ApiOperation({ summary: 'Create a new service request' })
  @ApiResponse({ status: 201, description: 'Request created' })
  async createRequest(
    @CurrentUser() user: User,
    @Body(ZodValidate(CreateServiceRequestSchema)) dto: CreateServiceRequestDto,
  ) {
    const request = await this.serviceRequestsService.createRequest(user.id, dto);
    return {
      success: true,
      message: 'Service request created successfully',
      data: request,
    };
  }

  @Get('my-requests')
  @Roles(UserRole.USER, UserRole.WORKER)
  @ApiOperation({ summary: 'Get my service requests as a user' })
  @ApiResponse({ status: 200, description: 'List of requests' })
  async getMyRequests(
    @CurrentUser() user: User,
    @Query(ZodValidate(ServiceRequestQuerySchema)) query: ServiceRequestQueryDto,
  ) {
    const result = await this.serviceRequestsService.getUserRequests(user.id, query);
    return {
      success: true,
      ...result,
    };
  }

  @Get('disputes')
  @Roles(UserRole.USER, UserRole.WORKER)
  @ApiOperation({ summary: 'List disputes I raised or that were raised against me' })
  async listDisputes(@CurrentUser() user: User) {
    return this.serviceRequestsService.listDisputes(user.id, user.role);
  }

  // ============================================
  // WORKER ENDPOINTS
  // ============================================

  @Get('worker-requests')
  @Roles(UserRole.WORKER)
  @ApiOperation({ summary: 'Get service requests assigned to me as a worker' })
  @ApiResponse({ status: 200, description: 'List of requests' })
  async getWorkerRequests(
    @CurrentUser() user: User,
    @Query(ZodValidate(ServiceRequestQuerySchema)) query: ServiceRequestQueryDto,
  ) {
    const result = await this.serviceRequestsService.getWorkerRequests(user.id, query);
    return {
      success: true,
      ...result,
    };
  }

  @Get('open-leads')
  @Roles(UserRole.WORKER)
  @ApiOperation({ summary: 'Browse unclaimed nearby service leads in your professions' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  async getOpenLeads(
    @CurrentUser() user: User,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    const p = page ? parseInt(page, 10) : 1;
    const l = limit ? parseInt(limit, 10) : 20;
    const result = await this.serviceRequestsService.getOpenLeads(
      user.id,
      Number.isFinite(p) && p > 0 ? p : 1,
      Number.isFinite(l) && l > 0 ? l : 20,
    );
    return {
      success: true,
      ...result,
    };
  }

  @Post(':id/quotes')
  @Roles(UserRole.WORKER)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Submit or update a quote on an open broadcast lead' })
  async submitQuote(
    @CurrentUser() user: User,
    @Param('id') id: string,
    @Body(ZodValidate(z.object({
      amount: z.coerce.number().positive(),
      estimatedHours: z.coerce.number().int().min(1).max(24).optional(),
      note: z.string().max(500).optional(),
    }))) body: { amount: number; estimatedHours?: number; note?: string },
  ) {
    const data = await this.serviceRequestsService.submitQuote(id, user.id, body);
    return {
      success: true,
      message: 'Quote submitted successfully',
      data,
    };
  }

  @Get(':id/quotes')
  @ApiOperation({ summary: 'List quotes for a service request' })
  async getQuotes(@CurrentUser() user: User, @Param('id') id: string) {
    const data = await this.serviceRequestsService.getQuotes(id, user.id);
    return {
      success: true,
      data,
    };
  }

  @Post(':id/quotes/:quoteId/accept')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Accept a worker quote and book them for the request' })
  async acceptQuote(
    @CurrentUser() user: User,
    @Param('id') id: string,
    @Param('quoteId') quoteId: string,
  ) {
    const data = await this.serviceRequestsService.acceptQuote(id, quoteId, user.id);
    return {
      success: true,
      message: 'Quote accepted and worker booked',
      data,
    };
  }

  @Post(':id/on-my-way')
  @Roles(UserRole.WORKER)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Send live ETA arrival alert to the customer' })
  async notifyOnMyWay(
    @CurrentUser() user: User,
    @Param('id') id: string,
    @Body(ZodValidate(z.object({
      etaMinutes: z.coerce.number().int().min(5).max(120).optional(),
    }))) body: { etaMinutes?: number },
  ) {
    const data = await this.serviceRequestsService.notifyOnMyWay(
      id,
      user.id,
      body?.etaMinutes,
    );
    return {
      success: true,
      message: `ETA shared (~${data.etaMinutes} min)`,
      data,
    };
  }

  @Post(':id/accept')
  @Roles(UserRole.WORKER)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Accept a service request' })
  @ApiResponse({ status: 200, description: 'Request accepted' })
  async acceptRequest(
    @CurrentUser() user: User,
    @Param('id') id: string,
    @Body(ZodValidate(WorkerActionSchema)) dto: WorkerActionDto,
  ) {
    const request = await this.serviceRequestsService.acceptRequest(id, user.id, dto);
    return {
      success: true,
      message: 'Service request accepted',
      data: request,
    };
  }

  @Post(':id/reject')
  @Roles(UserRole.WORKER)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reject a service request' })
  @ApiResponse({ status: 200, description: 'Request rejected' })
  async rejectRequest(
    @CurrentUser() user: User,
    @Param('id') id: string,
    @Body(ZodValidate(WorkerActionSchema)) body: WorkerActionDto,
  ) {
    const result = await this.serviceRequestsService.rejectRequest(id, user.id, body.note);
    return {
      success: true,
      message: 'Service request rejected',
      data: result,
    };
  }

  @Post(':id/start')
  @Roles(UserRole.WORKER)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Start work on a service request' })
  @ApiResponse({ status: 200, description: 'Work started' })
  async startWork(
    @CurrentUser() user: User,
    @Param('id') id: string,
    @Body(ZodValidate(WorkStageOtpSchema)) dto: WorkStageOtpDto,
  ) {
    const result = await this.serviceRequestsService.startWork(id, user.id, dto);
    return {
      success: true,
      message: 'Work started',
      data: result,
    };
  }

  @Post(':id/complete')
  @Roles(UserRole.WORKER)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Complete a service request' })
  @ApiResponse({ status: 200, description: 'Work completed' })
  async completeWork(
    @CurrentUser() user: User,
    @Param('id') id: string,
    @Body(ZodValidate(CompleteRequestSchema)) dto: CompleteRequestDto,
  ) {
    const result = await this.serviceRequestsService.completeWork(id, user.id, dto);
    return {
      success: true,
      message: 'Work completed successfully',
      data: result,
    };
  }

  // ============================================
  // CUSTOMER CONFIRMATIONS / REBOOK
  // ============================================

  @Post(':id/confirm-price')
  @Roles(UserRole.USER, UserRole.WORKER)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Accept the price quoted for an accepted request' })
  async confirmPrice(@CurrentUser() user: User, @Param('id') id: string) {
    const result = await this.serviceRequestsService.confirmPrice(id, user.id);
    return { success: true, message: 'Price confirmed', data: result };
  }

  @Post(':id/quote')
  @Roles(UserRole.WORKER)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update the quote for an accepted booking' })
  async quoteRequest(
    @CurrentUser() user: User,
    @Param('id') id: string,
    @Body(ZodValidate(QuoteRequestSchema)) dto: QuoteRequestDto,
  ) {
    const result = await this.serviceRequestsService.quoteRequest(id, user.id, dto);
    return { success: true, message: 'Quote updated', data: result };
  }

  @Post(':id/reschedule')
  @Roles(UserRole.USER, UserRole.WORKER)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Propose a new date and time for a booking' })
  async rescheduleRequest(
    @CurrentUser() user: User,
    @Param('id') id: string,
    @Body(ZodValidate(RescheduleRequestSchema)) dto: RescheduleRequestDto,
  ) {
    const result = await this.serviceRequestsService.rescheduleRequest(
      id,
      user.id,
      user.role,
      dto,
    );
    return { success: true, message: 'Booking rescheduled', data: result };
  }

  @Post(':id/disputes')
  @Roles(UserRole.USER, UserRole.WORKER)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Raise a dispute about a booking' })
  async createDispute(
    @CurrentUser() user: User,
    @Param('id') id: string,
    @Body(ZodValidate(CreateDisputeSchema)) dto: CreateDisputeDto,
  ) {
    const dispute = await this.serviceRequestsService.createDispute(id, user.id, dto);
    return { success: true, message: 'Dispute submitted for review', data: dispute };
  }

  @Post(':id/confirm-completion')
  @Roles(UserRole.USER, UserRole.WORKER)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Confirm that a completed job was actually done' })
  async confirmCompletion(@CurrentUser() user: User, @Param('id') id: string) {
    const result = await this.serviceRequestsService.confirmCompletion(id, user.id);
    return { success: true, message: 'Completion confirmed', data: result };
  }

  @Post(':id/payment')
  @Roles(UserRole.USER, UserRole.WORKER)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Record a payment for a service request' })
  @ApiResponse({ status: 200, description: 'Payment recorded' })
  async recordPayment(
    @CurrentUser() user: User,
    @Param('id') id: string,
    @Body(ZodValidate(ConfirmPaymentSchema)) dto: ConfirmPaymentDto,
  ) {
    const result = await this.serviceRequestsService.recordPayment(id, user.id, dto.paymentReference);
    return { success: true, message: 'Payment recorded', data: result };
  }

  @Post(':id/payment/order')
  @Roles(UserRole.USER, UserRole.WORKER)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Create a Razorpay order to pay for a booking online' })
  @ApiResponse({ status: 200, description: 'Payment order created' })
  async createPaymentOrder(
    @CurrentUser() user: User,
    @Param('id') id: string,
    @Body(ZodValidate(CreatePaymentOrderSchema)) dto: CreatePaymentOrderDto,
  ) {
    const order = await this.serviceRequestsService.createPaymentOrder(
      id,
      user.id,
      dto.durationHours,
    );
    return { success: true, message: 'Payment order created', data: order };
  }

  @Post(':id/payment/verify')
  @Roles(UserRole.USER, UserRole.WORKER)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verify a Razorpay payment and mark the booking as paid' })
  @ApiResponse({ status: 200, description: 'Payment verified' })
  async verifyPayment(
    @CurrentUser() user: User,
    @Param('id') id: string,
    @Body(ZodValidate(VerifyBookingPaymentSchema)) dto: VerifyBookingPaymentDto,
  ) {
    const request = await this.serviceRequestsService.verifyPayment(
      id,
      user.id,
      dto.orderId,
      dto.razorpayPaymentId,
      dto.razorpaySignature,
    );
    return { success: true, message: 'Payment verified', data: request };
  }

  @Post(':id/rebook')
  @Roles(UserRole.USER, UserRole.WORKER)
  @ApiOperation({ summary: 'Book the same worker again with the same details' })
  @ApiResponse({ status: 201, description: 'New pending request created' })
  async rebook(@CurrentUser() user: User, @Param('id') id: string) {
    const request = await this.serviceRequestsService.rebook(id, user.id);
    return { success: true, message: 'Rebooked successfully', data: request };
  }

  // ============================================
  // SHARED ENDPOINTS
  // ============================================

  @Get(':id')
  @ApiOperation({ summary: 'Get service request details' })
  @ApiResponse({ status: 200, description: 'Request details' })
  @ApiResponse({ status: 404, description: 'Request not found' })
  async getRequestById(
    @CurrentUser() user: User,
    @Param('id') id: string,
  ) {
    const request = await this.serviceRequestsService.getRequestById(id, user.id, user.role);
    return {
      success: true,
      data: request,
    };
  }

  @Post(':id/cancel')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cancel a service request' })
  @ApiResponse({ status: 200, description: 'Request cancelled' })
  async cancelRequest(
    @CurrentUser() user: User,
    @Param('id') id: string,
    @Body(ZodValidate(CancelRequestSchema)) dto: CancelRequestDto,
  ) {
    const result = await this.serviceRequestsService.cancelRequest(id, user.id, user.role, dto);
    return {
      success: true,
      message: 'Service request cancelled',
      data: result,
    };
  }

  @Post(':id/sos')
  @Roles(UserRole.USER, UserRole.WORKER)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create an SOS incident for an active booking' })
  async createSos(
    @CurrentUser() user: User,
    @Param('id') id: string,
    @Body(ZodValidate(SosAlertSchema)) dto: SosAlertDto,
  ) {
    const incident = await this.serviceRequestsService.createSosIncident(id, user.id, dto);
    return {
      success: true,
      message: 'SOS alert sent. Call 112 directly if you are in immediate danger.',
      data: incident,
    };
  }

  @Get('admin/disputes')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'List booking disputes for support review' })
  async listAllDisputes(@CurrentUser() user: User) {
    return this.serviceRequestsService.listDisputes(user.id, UserRole.ADMIN);
  }

  @Post('admin/payments/:requestId/refund')
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Retry a failed booking refund' })
  async retryRefund(@Param('requestId') requestId: string) {
    const refund = await this.serviceRequestsService.refundBookingPayment(requestId);
    return { success: true, message: 'Refund processed', data: refund };
  }

  @Post('admin/disputes/:disputeId/resolve')
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Move a dispute under review, resolve it or reject it' })
  async resolveDispute(
    @CurrentUser() user: User,
    @Param('disputeId') disputeId: string,
    @Body(ZodValidate(ResolveDisputeSchema)) dto: ResolveDisputeDto,
  ) {
    return this.serviceRequestsService.resolveDispute(disputeId, user.id, dto);
  }

  @Get('admin/safety-incidents')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'List safety incidents for authorized support staff' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'status', required: false, enum: ['OPEN', 'ACKNOWLEDGED', 'RESOLVED'] })
  @ApiQuery({ name: 'search', required: false, type: String })
  async listSafetyIncidents(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('status') status?: string,
    @Query('search') search?: string,
  ) {
    return this.serviceRequestsService.listSafetyIncidents(
      page ? parseInt(page, 10) : 1,
      limit ? parseInt(limit, 10) : 20,
      status,
      search,
    );
  }

  @Post('admin/safety-incidents/:incidentId/action')
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Acknowledge or resolve an SOS safety incident' })
  async updateSafetyIncident(
    @CurrentUser() user: User,
    @Param('incidentId') incidentId: string,
    @Body(ZodValidate(SafetyIncidentActionSchema)) dto: SafetyIncidentActionDto,
  ) {
    return this.serviceRequestsService.updateSafetyIncident(incidentId, user.id, dto);
  }
}
