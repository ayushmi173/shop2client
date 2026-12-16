import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ENV } from '../config';
import { createHmac, timingSafeEqual } from 'crypto';
import Razorpay from 'razorpay';
import { PrismaService } from '../prisma';
import { CacheStore } from '../redis';
import {
  SubscriptionPlanSchema,
  SubscriptionStatusSchema,
  SUBSCRIPTION_TIER_PRIORITY,
  DEFAULT_SUBSCRIPTION_PLANS,
} from './dto/subscription.dto';
import type {
  CreateOrderResponse,
  VerifyPaymentResponse,
  SubscriptionStatusDto,
} from './dto/subscription.dto';
import { UserRole, SubscriptionStatus, SubscriptionTier } from '@prisma/client';
import { createLogger } from '../common/logger/app-logger';
import { startTimer } from '../common/logger/timer';
import { Trace } from '../common/logger/trace.decorator';

const GRACE_DAYS = 3;

function roundMs(value: number): number {
  return Math.round(value * 100) / 100;
}

@Injectable()
export class SubscriptionService {
  private readonly logger = createLogger(SubscriptionService.name);
  private _razorpay: Razorpay | null = null;

  constructor(
    private prisma: PrismaService,
    private config: ConfigService,
    private cacheStore: CacheStore,
  ) {
    const keyId = this.config.get(ENV.RAZORPAY_KEY_ID);
    const keySecret = this.config.get(ENV.RAZORPAY_KEY_SECRET);

    if (!keyId || !keySecret) {
      this.logger.warn(
        'RAZORPAY_KEY_ID or RAZORPAY_KEY_SECRET not configured. Subscription payment endpoints will fail until configured.',
      );
    }
  }

  private get razorpay(): Razorpay {
    if (this._razorpay) {
      return this._razorpay;
    }

    const keyId = this.config.get(ENV.RAZORPAY_KEY_ID);
    const keySecret = this.config.get(ENV.RAZORPAY_KEY_SECRET);

    if (!keyId || !keySecret) {
      throw new BadRequestException(
        'Razorpay credentials are not configured. Please set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.',
      );
    }

    this._razorpay = new Razorpay({
      key_id: keyId,
      key_secret: keySecret,
    });

    return this._razorpay;
  }

  // ============================================
  // PLANS
  // ============================================

  @Trace('Listing the subscription plans')
  async getPlans() {
    return this.cacheStore.rememberPlans(3600, async () => {
      const plans = await this.prisma.subscriptionPlan.findMany({
        where: { isActive: true },
        orderBy: { tier: 'asc' },
      });

      return plans.map((plan) => SubscriptionPlanSchema.parse(plan));
    });
  }

  @Trace('Creating the default subscription plans')
  async seedPlans() {
    for (const plan of DEFAULT_SUBSCRIPTION_PLANS) {
      await this.prisma.subscriptionPlan.upsert({
        where: { tier: plan.tier },
        update: {},
        create: plan,
      });
    }
    await this.cacheStore.invalidatePlans();
    this.logger.log('Subscription plans seeded');
  }

  // ============================================
  // ORDER CREATION
  // ============================================

  @Trace('Creating a payment order for the subscription')
  async createOrder(
    userId: string,
    planId: string,
  ): Promise<CreateOrderResponse> {
    const flowTimer = startTimer();

    // Verify the user is a worker
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, role: true },
    });

    if (!user) {
      this.logger.warn('Subscription order rejected: user not found', {
        event: 'subscription.order.rejected',
        reason: 'user_not_found',
        userId,
        planId,
      });
      throw new NotFoundException('User not found');
    }

    if (user.role !== UserRole.WORKER) {
      this.logger.warn('Subscription order rejected: user is not a worker', {
        event: 'subscription.order.rejected',
        reason: 'not_worker',
        userId,
        role: user.role,
        planId,
      });
      throw new ForbiddenException('Only workers can subscribe');
    }

    this.logger.debug('Subscription order: subscriber validated', {
      event: 'subscription.order.user_validated',
      userId,
      role: user.role,
      planId,
    });

    const currentTime = new Date();
    // Expire any stale active rows whose period has elapsed so workers can renew.
    const expired = await this.prisma.subscription.updateMany({
      where: {
        userId,
        status: SubscriptionStatus.ACTIVE,
        endsAt: { lt: currentTime },
      },
      data: { status: SubscriptionStatus.EXPIRED },
    });

    this.logger.debug('Subscription order: stale subscriptions expired', {
      event: 'subscription.order.stale_expired',
      userId,
      expiredCount: expired.count,
    });

    // Check for existing active subscription
    const existing = await this.prisma.subscription.findFirst({
      where: {
        userId,
        status: SubscriptionStatus.ACTIVE,
        endsAt: { gte: currentTime },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (existing) {
      this.logger.warn('Subscription order rejected: already active', {
        event: 'subscription.order.rejected',
        reason: 'already_active',
        userId,
        planId,
        subscriptionId: existing.id,
        tier: existing.tier,
        endsAt: existing.endsAt,
      });
      throw new BadRequestException('You already have an active subscription');
    }

    this.logger.debug('Subscription order: no active subscription found', {
      event: 'subscription.order.precheck_passed',
      userId,
      planId,
    });

    // Get the plan
    const plan = await this.prisma.subscriptionPlan.findUnique({
      where: { id: planId },
    });

    if (!plan || !plan.isActive) {
      this.logger.warn('Subscription order rejected: plan unavailable', {
        event: 'subscription.order.rejected',
        reason: 'plan_unavailable',
        userId,
        planId,
        planFound: Boolean(plan),
        planActive: plan?.isActive ?? false,
      });
      throw new NotFoundException('Subscription plan not found');
    }

    this.logger.debug('Subscription order: plan selected', {
      event: 'subscription.order.plan_selected',
      userId,
      planId: plan.id,
      tier: plan.tier,
      amount: plan.price,
      currency: plan.currency,
    });

    // Create Razorpay order
    const amount = plan.price; // in paise
    const receipt = `sub_${userId}_${Date.now()}`;
    const providerTimer = startTimer();

    let order;
    try {
      order = await this.razorpay.orders.create({
        amount,
        currency: plan.currency,
        receipt,
        notes: {
          userId,
          planId: plan.id,
          tier: plan.tier,
        },
      });

      this.logger.debug('Subscription order: Razorpay order created', {
        event: 'subscription.order.provider_order_created',
        provider: 'razorpay',
        userId,
        planId: plan.id,
        razorpayOrderId: order.id,
        amount: order.amount,
        currency: order.currency,
        durationMs: roundMs(providerTimer.elapsed()),
      });
    } catch (error) {
      this.logger.error('Failed to create Razorpay order', error, {
        event: 'subscription.order.provider_failed',
        provider: 'razorpay',
        userId,
        planId: plan.id,
        amount,
        currency: plan.currency,
        durationMs: roundMs(providerTimer.elapsed()),
      });
      throw new BadRequestException('Failed to create payment order');
    }

    // Persist the order before returning it. Payment verification looks up the
    // plan through this row, and Razorpay can redirect back before a webhook
    // arrives. Without this record a successful first payment cannot activate
    // a subscription.
    const now = new Date();
    const persisted = await this.prisma.subscription.create({
      data: {
        userId,
        planId: plan.id,
        razorpayOrderId: order.id,
        status: SubscriptionStatus.EXPIRED,
        tier: plan.tier,
        startsAt: now,
        endsAt: now,
        autoRenew: false,
      },
    });

    this.logger.debug('Subscription order: local record persisted', {
      event: 'subscription.order.persisted',
      userId,
      subscriptionId: persisted.id,
      razorpayOrderId: order.id,
      tier: plan.tier,
    });

    this.logger.info('Subscription order created', {
      event: 'subscription.order.created',
      userId,
      subscriptionId: persisted.id,
      planId: plan.id,
      tier: plan.tier,
      razorpayOrderId: order.id,
      amount: order.amount,
      currency: order.currency,
      durationMs: roundMs(flowTimer.elapsed()),
    });

    return {
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      keyId: this.config.get(ENV.RAZORPAY_KEY_ID) ?? '',
      planName: plan.name,
    };
  }

  // ============================================
  // PAYMENT VERIFICATION
  // ============================================

  @Trace('Checking the subscription payment')
  async verifyPayment(
    userId: string,
    orderId: string,
    razorpayPaymentId: string,
    razorpaySignature: string,
  ): Promise<VerifyPaymentResponse> {
    this.logger.debug('Subscription payment: verifying', {
      event: 'subscription.payment.verify_started',
      userId,
      razorpayOrderId: orderId,
      razorpayPaymentId,
    });

    const secret = this.config.get<string>(ENV.RAZORPAY_KEY_SECRET);
    if (!secret) {
      this.logger.warn('Subscription payment rejected: not configured', {
        event: 'subscription.payment.rejected',
        reason: 'razorpay_not_configured',
        userId,
        razorpayOrderId: orderId,
      });
      throw new BadRequestException('Razorpay credentials are not configured');
    }

    const expectedSignature = createHmac('sha256', secret)
      .update(`${orderId}|${razorpayPaymentId}`)
      .digest('hex');

    const expectedBuf = Buffer.from(expectedSignature);
    const receivedBuf = Buffer.from(razorpaySignature ?? '');
    if (
      expectedBuf.length !== receivedBuf.length ||
      !timingSafeEqual(expectedBuf, receivedBuf)
    ) {
      this.logger.warn('Subscription payment rejected: invalid signature', {
        event: 'subscription.payment.rejected',
        reason: 'invalid_signature',
        userId,
        razorpayOrderId: orderId,
        razorpayPaymentId,
      });
      throw new BadRequestException('Invalid payment signature');
    }

    this.logger.debug('Subscription payment: signature verified', {
      event: 'subscription.payment.signature_verified',
      userId,
      razorpayOrderId: orderId,
    });

    // Look up the persisted order + plan before contacting Razorpay.
    const existing = await this.prisma.subscription.findFirst({
      where: { userId, razorpayOrderId: orderId },
      include: { plan: true },
    });

    if (!existing?.planId) {
      this.logger.warn('Subscription payment rejected: order not found', {
        event: 'subscription.payment.rejected',
        reason: 'order_not_found',
        userId,
        razorpayOrderId: orderId,
      });
      throw new NotFoundException('Subscription plan not found for this order');
    }

    this.logger.debug('Subscription payment: local order found', {
      event: 'subscription.payment.order_found',
      userId,
      subscriptionId: existing.id,
      razorpayOrderId: orderId,
      status: existing.status,
      tier: existing.tier,
    });

    // Idempotent: if already activated (e.g. via webhook or retry), return it.
    if (existing.status === SubscriptionStatus.ACTIVE) {
      this.logger.info('Subscription payment: already activated (idempotent)', {
        event: 'subscription.payment.already_active',
        userId,
        subscriptionId: existing.id,
        razorpayOrderId: orderId,
        tier: existing.tier,
      });
      return {
        success: true,
        subscription: {
          id: existing.id,
          tier: existing.tier,
          status: existing.status,
          startsAt: existing.startsAt.toISOString(),
          endsAt: existing.endsAt.toISOString(),
        },
      };
    }

    // Fetch payment from Razorpay to confirm status, order match, and amount.
    let payment;
    const timer = startTimer();
    try {
      payment = await this.razorpay.payments.fetch(razorpayPaymentId);
      this.logger.debug('Razorpay payment fetched', {
        event: 'external.request',
        provider: 'razorpay',
        razorpayOrderId: orderId,
        razorpayPaymentId,
        paymentStatus: payment.status,
        amount: payment.amount,
        durationMs: roundMs(timer.elapsed()),
      });
    } catch (error) {
      this.logger.error('Failed to fetch Razorpay payment', error, {
        event: 'external.request.failed',
        provider: 'razorpay',
        durationMs: roundMs(timer.elapsed()),
      });
      throw new BadRequestException('Failed to verify payment');
    }

    if (payment.order_id !== orderId) {
      this.logger.warn('Subscription payment rejected: order mismatch', {
        event: 'subscription.payment.rejected',
        reason: 'order_mismatch',
        userId,
        expectedOrderId: orderId,
        actualOrderId: payment.order_id,
        razorpayPaymentId,
      });
      throw new BadRequestException('Payment does not belong to this order');
    }

    if (payment.status !== 'captured') {
      this.logger.warn('Subscription payment rejected: not captured', {
        event: 'subscription.payment.rejected',
        reason: 'not_captured',
        userId,
        razorpayOrderId: orderId,
        razorpayPaymentId,
        paymentStatus: payment.status,
      });
      throw new BadRequestException('Payment not captured');
    }

    if (
      Number(payment.amount) !== Number(existing.plan.price) ||
      (payment.currency && payment.currency !== existing.plan.currency)
    ) {
      this.logger.warn('Subscription payment rejected: amount mismatch', {
        event: 'subscription.payment.rejected',
        reason: 'amount_mismatch',
        userId,
        razorpayOrderId: orderId,
        razorpayPaymentId,
        expectedAmount: existing.plan.price,
        actualAmount: payment.amount,
        expectedCurrency: existing.plan.currency,
        actualCurrency: payment.currency,
      });
      throw new BadRequestException(
        'Payment amount does not match subscription plan',
      );
    }

    const plan = existing.plan;
    const now = new Date();
    const endsAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000); // 30 days

    this.logger.debug('Subscription payment: activating subscription', {
      event: 'subscription.payment.activating',
      userId,
      subscriptionId: existing.id,
      razorpayOrderId: orderId,
      razorpayPaymentId,
      tier: plan.tier,
      startsAt: now,
      endsAt,
    });

    const subscription = await this.prisma.subscription.update({
      where: { id: existing.id },
      data: {
        planId: plan.id,
        razorpayOrderId: orderId,
        razorpaySubscriptionId: null,
        status: SubscriptionStatus.ACTIVE,
        tier: plan.tier,
        startsAt: now,
        endsAt,
        trialEndsAt: null,
        canceledAt: null,
        autoRenew: false,
        updatedAt: now,
      },
    });

    this.logger.info('Subscription activated', {
      event: 'subscription.payment.activated',
      userId,
      subscriptionId: subscription.id,
      razorpayOrderId: orderId,
      razorpayPaymentId,
      tier: subscription.tier,
      startsAt: subscription.startsAt,
      endsAt: subscription.endsAt,
      amount: payment.amount,
      currency: payment.currency,
    });

    return {
      success: true,
      subscription: {
        id: subscription.id,
        tier: subscription.tier,
        status: subscription.status,
        startsAt: subscription.startsAt.toISOString(),
        endsAt: subscription.endsAt.toISOString(),
      },
    };
  }

  // ============================================
  // SUBSCRIPTION STATUS
  // ============================================

  @Trace('Getting the subscription status of the user')
  async getStatus(userId: string): Promise<SubscriptionStatusDto | null> {
    const subscription =
      (await this.prisma.subscription.findFirst({
        where: { userId, status: SubscriptionStatus.ACTIVE },
        orderBy: { createdAt: 'desc' },
        include: { plan: true },
      })) ??
      (await this.prisma.subscription.findFirst({
        where: {
          userId,
          status: {
            in: [SubscriptionStatus.CANCELED, SubscriptionStatus.PAST_DUE],
          },
        },
        orderBy: { createdAt: 'desc' },
        include: { plan: true },
      })) ??
      (await this.prisma.subscription.findFirst({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        include: { plan: true },
      }));

    if (!subscription) {
      return null;
    }

    // Determine effective status based on dates
    const now = new Date();
    let effectiveStatus = subscription.status;

    if (
      subscription.status === SubscriptionStatus.ACTIVE &&
      subscription.endsAt < now
    ) {
      effectiveStatus = SubscriptionStatus.EXPIRED;
    }

    const daysRemaining = Math.max(
      0,
      Math.ceil(
        (subscription.endsAt.getTime() - now.getTime()) / (1000 * 60 * 60 * 24),
      ),
    );

    return SubscriptionStatusSchema.parse({
      id: subscription.id,
      tier: subscription.tier,
      status: effectiveStatus,
      startsAt: subscription.startsAt.toISOString(),
      endsAt: subscription.endsAt.toISOString(),
      trialEndsAt: subscription.trialEndsAt
        ? subscription.trialEndsAt.toISOString()
        : null,
      autoRenew: subscription.autoRenew,
      planName: subscription.plan.name,
      price: subscription.plan.price,
      currency: subscription.plan.currency,
      daysRemaining,
    });
  }

  // ============================================
  // ACTIVE CHECK (for highlighting)
  // ============================================

  @Trace('Checking if the subscription is active')
  async isActive(userId: string): Promise<boolean> {
    const subscription = await this.prisma.subscription.findFirst({
      where: { userId, status: SubscriptionStatus.ACTIVE },
      orderBy: { createdAt: 'desc' },
      select: { id: true, status: true, endsAt: true },
    });

    if (!subscription) {
      return false;
    }

    const now = new Date();
    // Allow grace period
    const graceEndsAt = new Date(
      subscription.endsAt.getTime() + GRACE_DAYS * 24 * 60 * 60 * 1000,
    );

    return now <= graceEndsAt;
  }

  @Trace('Getting the subscription tier of the user')
  async getTier(userId: string): Promise<SubscriptionTier | null> {
    const subscription = await this.prisma.subscription.findFirst({
      where: { userId, status: SubscriptionStatus.ACTIVE },
      orderBy: { createdAt: 'desc' },
      select: { id: true, status: true, tier: true, endsAt: true },
    });

    if (!subscription) {
      return null;
    }

    const now = new Date();
    const graceEndsAt = new Date(
      subscription.endsAt.getTime() + GRACE_DAYS * 24 * 60 * 60 * 1000,
    );

    if (now > graceEndsAt) {
      return null;
    }

    return subscription.tier as SubscriptionTier;
  }

  // ============================================
  // WEBHOOK HANDLING
  // ============================================

  @Trace('Handling a payment webhook for the subscription')
  async handleWebhook(
    body: string | Record<string, unknown>,
    signature: string,
  ): Promise<{ success: boolean }> {
    const secret = this.config.get<string>(ENV.RAZORPAY_WEBHOOK_SECRET);
    if (!secret) {
      throw new BadRequestException(
        'Razorpay webhook secret is not configured',
      );
    }

    // Verify the signature over the exact raw bytes Razorpay sent, the same
    // way the booking webhook does. The razorpay SDK's instance has no
    // `utility.validateWebhookSignature` in 2.9.x (that helper is static),
    // and going through `this.razorpay` would also make webhook handling
    // depend on the API keys instead of only the webhook secret.
    const rawBody = typeof body === 'string' ? body : JSON.stringify(body);
    const expected = createHmac('sha256', secret).update(rawBody).digest('hex');
    const expectedBuffer = Buffer.from(expected);
    const receivedBuffer = Buffer.from(signature ?? '');
    if (
      receivedBuffer.length !== expectedBuffer.length ||
      !timingSafeEqual(receivedBuffer, expectedBuffer)
    ) {
      this.logger.warn('Invalid Razorpay webhook signature');
      throw new BadRequestException('Invalid webhook signature');
    }

    let payload: any;
    try {
      payload = typeof body === 'string' ? JSON.parse(body) : body;
    } catch {
      throw new BadRequestException('Invalid webhook payload');
    }

    const event = payload?.event;

    this.logger.log(`Razorpay webhook event: ${event}`);

    try {
      switch (event) {
        case 'payment.captured': {
          const payment = payload?.payload?.payment?.entity;
          const orderId = payment?.order_id;
          if (!orderId) {
            this.logger.warn('Subscription webhook payment without order_id');
            break;
          }

          // Find subscription by razorpayOrderId
          const subscription = await this.prisma.subscription.findFirst({
            where: { razorpayOrderId: orderId },
            include: { plan: true },
          });

          // Webhook retries are common; only activate pending/expired orders and verify amount/currency.
          if (
            subscription &&
            subscription.status === SubscriptionStatus.EXPIRED &&
            Number(payment.amount) === Number(subscription.plan.price) &&
            (!payment.currency ||
              payment.currency === subscription.plan.currency)
          ) {
            const now = new Date();
            const endsAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
            // Conditional update: a replayed or racing webhook (or the
            // checkout verify call) can only activate the order once.
            await this.prisma.subscription.updateMany({
              where: {
                id: subscription.id,
                status: SubscriptionStatus.EXPIRED,
              },
              data: {
                status: SubscriptionStatus.ACTIVE,
                tier: subscription.plan.tier,
                startsAt: now,
                endsAt,
                trialEndsAt: null,
                canceledAt: null,
              },
            });
          }
          break;
        }

        case 'subscription.activated':
        case 'subscription.charged': {
          const sub = payload?.payload?.subscription?.entity;
          if (!sub?.id) break;
          await this.prisma.subscription.updateMany({
            where: { razorpaySubscriptionId: sub.id },
            data: {
              status: SubscriptionStatus.ACTIVE,
              ...(event === 'subscription.charged'
                ? {
                    endsAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
                    canceledAt: null,
                  }
                : {}),
            },
          });
          break;
        }

        case 'subscription.completed':
        case 'subscription.expired': {
          const sub = payload?.payload?.subscription?.entity;
          if (!sub?.id) break;
          await this.prisma.subscription.updateMany({
            where: { razorpaySubscriptionId: sub.id },
            data: { status: SubscriptionStatus.EXPIRED },
          });
          break;
        }

        // Razorpay spells this event with a double "l".
        case 'subscription.cancelled':
        case 'subscription.canceled': {
          const sub = payload?.payload?.subscription?.entity;
          if (!sub?.id) break;
          await this.prisma.subscription.updateMany({
            where: { razorpaySubscriptionId: sub.id },
            data: {
              status: SubscriptionStatus.CANCELED,
              canceledAt: new Date(),
            },
          });
          break;
        }

        default:
          this.logger.log(`Unhandled webhook event: ${event}`);
      }
    } catch (error) {
      this.logger.error('Failed to process webhook event', error);
      throw new BadRequestException('Failed to process webhook');
    }

    return { success: true };
  }

  // ============================================
  // CANCEL SUBSCRIPTION
  // ============================================

  @Trace('Cancelling the subscription of the user')
  async cancelSubscription(userId: string): Promise<{ success: boolean }> {
    const subscription = await this.prisma.subscription.findFirst({
      where: { userId, status: SubscriptionStatus.ACTIVE },
      orderBy: { createdAt: 'desc' },
    });

    if (!subscription) {
      throw new NotFoundException('No active subscription found');
    }

    // Cancel Razorpay subscription if it exists
    if (subscription.razorpaySubscriptionId) {
      try {
        await this.razorpay.subscriptions.cancel(
          subscription.razorpaySubscriptionId,
        );
      } catch (error) {
        this.logger.error('Failed to cancel Razorpay subscription', error);
      }
    }

    await this.prisma.subscription.update({
      where: { id: subscription.id },
      data: {
        status: SubscriptionStatus.CANCELED,
        canceledAt: new Date(),
        autoRenew: false,
      },
    });

    return { success: true };
  }

  // ============================================
  // TIER PRIORITY HELPER (for search sorting)
  // ============================================

  getTierPriority(tier: SubscriptionTier | null): number {
    if (!tier) {
      return 0;
    }
    return (
      SUBSCRIPTION_TIER_PRIORITY[
        tier as keyof typeof SUBSCRIPTION_TIER_PRIORITY
      ] ?? 0
    );
  }
}
