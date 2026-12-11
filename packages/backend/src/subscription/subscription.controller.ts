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
  Req,
} from '@nestjs/common';
import { Response, Request } from 'express';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiQuery,
} from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import { SubscriptionService } from './subscription.service';
import { CreateOrderSchema, VerifyPaymentSchema } from './dto/subscription.dto';
import type {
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
  constructor(
    private readonly subscriptionService: SubscriptionService,
    private readonly configService: ConfigService,
  ) {}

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
  @ApiResponse({
    status: 400,
    description: 'Already subscribed or invalid plan',
  })
  @ApiResponse({ status: 403, description: 'Only workers can subscribe' })
  async createOrder(
    @CurrentUser() user: { id: string },
    @Body(ZodValidate(CreateOrderSchema)) dto: CreateOrderDto,
  ): Promise<{ success: true; data: CreateOrderResponse }> {
    const order = await this.subscriptionService.createOrder(
      user.id,
      dto.planId,
    );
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
  @ApiOperation({
    summary: 'Verify Razorpay payment and activate subscription',
  })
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
    @Req() req: Request & { rawBody?: Buffer },
    @Body() body: Record<string, unknown>,
  ): Promise<{ success: boolean }> {
    const rawBody = req.rawBody
      ? req.rawBody.toString('utf8')
      : JSON.stringify(body ?? {});
    return this.subscriptionService.handleWebhook(rawBody, signature ?? '');
  }

  // ============================================
  // RAZORPAY CHECKOUT PAGE (Public)
  // ============================================

  private resolveSafeCallbackUrl(redirectUrl?: string): string {
    const fallback = 'https://mistripe.com/subscription/callback';
    if (!redirectUrl) return fallback;

    const trimmed = redirectUrl.trim();
    if (
      trimmed.startsWith('mistripe://') ||
      trimmed.startsWith('localconnect://') ||
      trimmed.startsWith('exp://')
    ) {
      return trimmed;
    }

    try {
      const parsed = new URL(trimmed);
      const allowedOrigins = new Set<string>([
        'https://mistripe.com',
        'https://www.mistripe.com',
      ]);
      const frontendUrl =
        this.configService.get<string>('FRONTEND_URL') ||
        this.configService.get<string>('UI_URL');
      if (frontendUrl) {
        try {
          allowedOrigins.add(new URL(frontendUrl).origin);
        } catch {
          // ignore invalid env
        }
      }
      const extra = this.configService.get<string>('OAUTH_ALLOWED_ORIGINS', '');
      for (const item of extra.split(',')) {
        const candidate = item.trim();
        if (!candidate) continue;
        try {
          allowedOrigins.add(new URL(candidate).origin);
        } catch {
          // ignore invalid origin
        }
      }
      if (this.configService.get('NODE_ENV') !== 'production') {
        allowedOrigins.add('http://localhost:3000');
        allowedOrigins.add('http://127.0.0.1:3000');
      }
      if (allowedOrigins.has(parsed.origin)) {
        return parsed.toString();
      }
    } catch {
      // Fall back to safe default below.
    }
    return fallback;
  }

  private safeJsonForScript(value: unknown): string {
    return JSON.stringify(value).replace(/</g, '\\u003c');
  }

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
    const callbackUrl = this.resolveSafeCallbackUrl(redirectUrl);
    const parsedAmount = Number(amount);
    const safeAmount =
      Number.isFinite(parsedAmount) && parsedAmount > 0
        ? Math.round(parsedAmount)
        : 0;
    const safeCurrency = /^[A-Z]{3}$/.test(currency ?? '') ? currency : 'INR';
    const optionsPayload = this.safeJsonForScript({
      key: keyId ?? '',
      amount: safeAmount,
      currency: safeCurrency,
      name: 'MistriPe',
      description: planName || 'MistriPe Checkout',
      order_id: orderId ?? '',
    });
    const safeCallbackLiteral = this.safeJsonForScript(callbackUrl);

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
    const baseOptions = ${optionsPayload};
    const callbackUrl = ${safeCallbackLiteral};
    const separator = callbackUrl.includes('?') ? '&' : '?';
    const options = Object.assign({}, baseOptions, {
      handler: function (response) {
        window.location.href = callbackUrl + separator +
          "razorpay_payment_id=" + encodeURIComponent(response.razorpay_payment_id) +
          "&razorpay_order_id=" + encodeURIComponent(response.razorpay_order_id) +
          "&razorpay_signature=" + encodeURIComponent(response.razorpay_signature);
      },
      modal: {
        ondismiss: function() {
          window.location.href = callbackUrl + separator + "error=cancelled";
        }
      }
    });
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
      return res.redirect(
        `mistripe://payment-callback?error=${encodeURIComponent(error)}`,
      );
    }
    return res.redirect(
      `mistripe://payment-callback?razorpay_payment_id=${encodeURIComponent(
        paymentId ?? '',
      )}&razorpay_signature=${encodeURIComponent(
        signature ?? '',
      )}&razorpay_order_id=${encodeURIComponent(orderId ?? '')}`,
    );
  }
}
