import {
  Controller,
  Get,
  Post,
  Body,
  UseGuards,
  HttpCode,
  HttpStatus,
  Headers,
  Res,
  Query,
} from '@nestjs/common';
import { Response } from 'express';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { SubscriptionService } from './subscription.service';
import {
  CreateOrderSchema,
  VerifyPaymentSchema,
  CreateOrderDto,
  VerifyPaymentDto,
  CreateOrderResponse,
  VerifyPaymentResponse,
  SubscriptionStatusDto,
} from './dto/subscription.dto';
import { ZodValidate } from '../common/pipes';
import { Public, CurrentUser, Roles } from '../common/decorators';
import { JwtAuthGuard, RolesGuard } from '../common/guards';
import { UserRole } from '@prisma/client';

@ApiTags('subscription')
@Controller('api/v1/subscription')
export class SubscriptionController {
  constructor(private readonly subscriptionService: SubscriptionService) {}

  // ============================================
  // PLANS (Public)
  // ============================================

  @Public()
  @Get('plans')
  @ApiOperation({ summary: 'List available subscription plans' })
  @ApiResponse({ status: 200, description: 'List of subscription plans' })
  async getPlans() {
    const plans = await this.subscriptionService.getPlans();
    return {
      success: true,
      data: plans,
    };
  }

  // ============================================
  // CREATE ORDER (Worker only)
  // ============================================

  @Post('create-order')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.WORKER)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create a Razorpay order for subscription' })
  @ApiResponse({ status: 200, description: 'Order created' })
  @ApiResponse({ status: 400, description: 'Already subscribed or invalid plan' })
  @ApiResponse({ status: 403, description: 'Only workers can subscribe' })
  async createOrder(
    @CurrentUser() user: { id: string },
    @Body(ZodValidate(CreateOrderSchema)) dto: CreateOrderDto,
  ): Promise<{ success: true; data: CreateOrderResponse }> {
    const order = await this.subscriptionService.createOrder(user.id, dto.planId);
    return {
      success: true,
      data: order,
    };
  }

  // ============================================
  // VERIFY PAYMENT (Worker only)
  // ============================================

  @Post('verify')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.WORKER)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Verify Razorpay payment and activate subscription' })
  @ApiResponse({ status: 200, description: 'Subscription activated' })
  @ApiResponse({ status: 400, description: 'Invalid signature or payment' })
  async verifyPayment(
    @CurrentUser() user: { id: string },
    @Body(ZodValidate(VerifyPaymentSchema)) dto: VerifyPaymentDto,
  ): Promise<{ success: true; data: VerifyPaymentResponse }> {
    const result = await this.subscriptionService.verifyPayment(
      user.id,
      dto.orderId,
      dto.razorpayPaymentId,
      dto.razorpaySignature,
    );
    return {
      success: true,
      data: result,
    };
  }

  // ============================================
  // SUBSCRIPTION STATUS (Worker only)
  // ============================================

  @Get('status')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.WORKER)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get current subscription status' })
  @ApiResponse({ status: 200, description: 'Subscription status' })
  async getStatus(
    @CurrentUser() user: { id: string },
  ): Promise<{ success: true; data: SubscriptionStatusDto | null }> {
    const status = await this.subscriptionService.getStatus(user.id);
    return {
      success: true,
      data: status,
    };
  }

  // ============================================
  // CANCEL SUBSCRIPTION (Worker only)
  // ============================================

  @Post('cancel')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.WORKER)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cancel active subscription' })
  @ApiResponse({ status: 200, description: 'Subscription canceled' })
  async cancel(
    @CurrentUser() user: { id: string },
  ): Promise<{ success: boolean }> {
    return this.subscriptionService.cancelSubscription(user.id);
  }

  // ============================================
  // WEBHOOK (Public - Razorpay calls this)
  // ============================================

  @Public()
  @Post('webhook')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Razorpay webhook endpoint' })
  @ApiResponse({ status: 200, description: 'Webhook processed' })
  async webhook(
    @Headers('x-razorpay-signature') signature: string,
    @Body() body: Record<string, unknown>,
  ): Promise<{ success: boolean }> {
    return this.subscriptionService.handleWebhook(body, signature ?? '');
  }

  // ============================================
  // RAZORPAY CHECKOUT PAGE (Public)
  // ============================================

  @Public()
  @Get('checkout')
  @ApiOperation({ summary: 'Serve Razorpay checkout HTML page' })
  @ApiQuery({ name: 'order_id', required: true })
  @ApiQuery({ name: 'key_id', required: true })
  @ApiQuery({ name: 'amount', required: true })
  @ApiQuery({ name: 'currency', required: true })
  @ApiQuery({ name: 'plan_name', required: false })
  @ApiQuery({ name: 'redirect_url', required: false })
  async checkout(
    @Query('order_id') orderId: string,
    @Query('key_id') keyId: string,
    @Query('amount') amount: string,
    @Query('currency') currency: string,
    @Query('plan_name') planName: string,
    @Query('redirect_url') redirectUrl: string,
    @Res() res: Response,
  ) {
    const callbackUrl = redirectUrl || 'https://mistripe.com/subscription/callback';
    const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>MistriPe - Secure Checkout</title>
  <script src="https://checkout.razorpay.com/v1/checkout.js"></script>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #f8fafc; display: flex; justify-content: center; align-items: center; height: 100vh; margin: 0; }
    .loader { text-align: center; }
    .spinner { width: 40px; height: 40px; border: 4px solid #e2e8f0; border-top: 4px solid #4f46e5; border-radius: 50%; animation: spin 1s linear infinite; margin: 0 auto 16px; }
    @keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
  </style>
</head>
<body>
  <div class="loader">
    <div class="spinner"></div>
    <p style="color: #475569;">Processing payment&hellip;</p>
  </div>
  <script>
    const options = {
      key: "${keyId}",
      amount: ${amount},
      currency: "${currency}",
      name: "MistriPe",
      description: "${planName ?? 'Worker Subscription'}",
      order_id: "${orderId}",
      handler: function (response) {
        window.location.href = "${callbackUrl}" + "?razorpay_payment_id=" + encodeURIComponent(response.razorpay_payment_id) + "&razorpay_order_id=" + encodeURIComponent(response.razorpay_order_id) + "&razorpay_signature=" + encodeURIComponent(response.razorpay_signature);
      },
      modal: {
        ondismiss: function() {
          window.location.href = "${callbackUrl}" + "?error=cancelled";
        }
      }
    };
    const rzp = new Razorpay(options);
    rzp.open();
  </script>
</body>
</html>`;
    res.set('Content-Type', 'text/html');
    res.send(html);
  }

  @Public()
  @Get('checkout/callback')
  @ApiOperation({ summary: 'Razorpay payment callback redirect' })
  @ApiQuery({ name: 'razorpay_payment_id', required: false })
  @ApiQuery({ name: 'razorpay_signature', required: false })
  @ApiQuery({ name: 'razorpay_order_id', required: false })
  @ApiQuery({ name: 'error', required: false })
  async checkoutCallback(
    @Query('razorpay_payment_id') paymentId: string,
    @Query('razorpay_signature') signature: string,
    @Query('razorpay_order_id') orderId: string,
    @Query('error') error: string,
    @Res() res: Response,
  ) {
    if (error) {
      return res.redirect(`mistripe://payment-callback?error=${encodeURIComponent(error)}`);
    }
    return res.redirect(
      `mistripe://payment-callback?razorpay_payment_id=${encodeURIComponent(paymentId ?? '')}&razorpay_signature=${encodeURIComponent(signature ?? '')}&razorpay_order_id=${encodeURIComponent(orderId ?? '')}`,
    );
  }
}
