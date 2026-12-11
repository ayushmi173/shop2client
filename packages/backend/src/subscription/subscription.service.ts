import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, timingSafeEqual } from 'crypto';
import Razorpay from 'razorpay';
import { PrismaService } from '../prisma';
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
import { Trace } from '../common/logger/trace.decorator';

const GRACE_DAYS = 3;

@Injectable()
export class SubscriptionService {
  private readonly logger = createLogger(SubscriptionService.name);
  private _razorpay: Razorpay | null = null;

  constructor(private prisma: PrismaService, private config: ConfigService) {
    const keyId = this.config.get('RAZORPAY_KEY_ID');
    const keySecret = this.config.get('RAZORPAY_KEY_SECRET');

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

    const keyId = this.config.get('RAZORPAY_KEY_ID');
    const keySecret = this.config.get('RAZORPAY_KEY_SECRET');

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

  @Trace()
  async getPlans() {
    const plans = await this.prisma.subscriptionPlan.findMany({
      where: { isActive: true },
      orderBy: { tier: 'asc' },
    });

    return plans.map((plan) => SubscriptionPlanSchema.parse(plan));
  }

  @Trace()
  async seedPlans() {
    for (const plan of DEFAULT_SUBSCRIPTION_PLANS) {
      await this.prisma.subscriptionPlan.upsert({
        where: { tier: plan.tier },
        update: {},
        create: plan,
      });
    }
    this.logger.log('Subscription plans seeded');
  }

  // ============================================
  // ORDER CREATION
  // ============================================

  @Trace()
  async createOrder(
    userId: string,
    planId: string,
  ): Promise<CreateOrderResponse> {
    // Verify the user is a worker
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, role: true },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (user.role !== UserRole.WORKER) {
      throw new ForbiddenException('Only workers can subscribe');
    }

    const currentTime = new Date();
    // Expire any stale active rows whose period has elapsed so workers can renew.
    await this.prisma.subscription.updateMany({
      where: {
        userId,
        status: SubscriptionStatus.ACTIVE,
        endsAt: { lt: currentTime },
      },
      data: { status: SubscriptionStatus.EXPIRED },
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
      throw new BadRequestException('You already have an active subscription');
    }

    // Get the plan
    const plan = await this.prisma.subscriptionPlan.findUnique({
      where: { id: planId },
    });

    if (!plan || !plan.isActive) {
      throw new NotFoundException('Subscription plan not found');
    }

    // Create Razorpay order
    const amount = plan.price; // in paise
    const receipt = `sub_${userId}_${Date.now()}`;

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
    } catch (error) {
      this.logger.error('Failed to create Razorpay order', error);
      throw new BadRequestException('Failed to create payment order');
    }

    // Persist the order before returning it. Payment verification looks up the
    // plan through this row, and Razorpay can redirect back before a webhook
    // arrives. Without this record a successful first payment cannot activate
    // a subscription.
    const now = new Date();
    await this.prisma.subscription.create({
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

    return {
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      keyId: this.config.get('RAZORPAY_KEY_ID') ?? '',
      planName: plan.name,
    };
  }

  // ============================================
  // PAYMENT VERIFICATION
  // ============================================

  @Trace()
  async verifyPayment(
    userId: string,
    orderId: string,
    razorpayPaymentId: string,
    razorpaySignature: string,
  ): Promise<VerifyPaymentResponse> {
    const secret = this.config.get<string>('RAZORPAY_KEY_SECRET');
    if (!secret) {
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
      throw new BadRequestException('Invalid payment signature');
    }

    // Look up the persisted order + plan before contacting Razorpay.
    const existing = await this.prisma.subscription.findFirst({
      where: { userId, razorpayOrderId: orderId },
      include: { plan: true },
    });

    if (!existing?.planId) {
      throw new NotFoundException('Subscription plan not found for this order');
    }

    // Idempotent: if already activated (e.g. via webhook or retry), return it.
    if (existing.status === SubscriptionStatus.ACTIVE) {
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
    try {
      payment = await this.razorpay.payments.fetch(razorpayPaymentId);
    } catch (error) {
      this.logger.error('Failed to fetch Razorpay payment', error);
      throw new BadRequestException('Failed to verify payment');
    }

    if (payment.order_id !== orderId) {
      throw new BadRequestException('Payment does not belong to this order');
    }

    if (payment.status !== 'captured') {
      throw new BadRequestException('Payment not captured');
    }

    if (
      Number(payment.amount) !== Number(existing.plan.price) ||
      (payment.currency && payment.currency !== existing.plan.currency)
    ) {
      throw new BadRequestException(
        'Payment amount does not match subscription plan',
      );
    }

    const plan = existing.plan;
    const now = new Date();
    const endsAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000); // 30 days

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

    this.logger.log(
      `Subscription activated for user ${userId}: tier=${plan.tier}, endsAt=${endsAt}`,
    );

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

  @Trace()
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

  @Trace()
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

  @Trace()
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

  @Trace()
  async handleWebhook(
    body: string | Record<string, unknown>,
    signature: string,
  ): Promise<{ success: boolean }> {
    const secret = this.config.get('RAZORPAY_WEBHOOK_SECRET') ?? '';

    // Verify webhook signature
    const isValid = (this.razorpay as any).utility.validateWebhookSignature(
      body,
      signature,
      secret,
    );

    if (!isValid) {
      this.logger.warn('Invalid Razorpay webhook signature');
      throw new BadRequestException('Invalid webhook signature');
    }

    const payload = typeof body === 'string' ? JSON.parse(body) : body;
    const event = payload.event;

    this.logger.log(`Razorpay webhook event: ${event}`);

    try {
      switch (event) {
        case 'payment.captured': {
          const payment = payload.payload.payment.entity;
          const orderId = payment.order_id;

          // Find subscription by razorpayOrderId
          const subscription = await this.prisma.subscription.findFirst({
            where: { razorpayOrderId: orderId },
            include: { plan: true },
          });

          // Webhook retries are common; only activate pending/expired orders and verify amount.
          if (
            subscription &&
            subscription.status === SubscriptionStatus.EXPIRED &&
            Number(payment.amount) === Number(subscription.plan.price)
          ) {
            const now = new Date();
            const endsAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
            await this.prisma.subscription.update({
              where: { id: subscription.id },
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

        case 'subscription.activated': {
          const sub = payload.payload.subscription.entity;
          await this.prisma.subscription.updateMany({
            where: { razorpaySubscriptionId: sub.id },
            data: { status: SubscriptionStatus.ACTIVE },
          });
          break;
        }

        case 'subscription.expired': {
          const sub = payload.payload.subscription.entity;
          await this.prisma.subscription.updateMany({
            where: { razorpaySubscriptionId: sub.id },
            data: { status: SubscriptionStatus.EXPIRED },
          });
          break;
        }

        case 'subscription.canceled': {
          const sub = payload.payload.subscription.entity;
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

  @Trace()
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
