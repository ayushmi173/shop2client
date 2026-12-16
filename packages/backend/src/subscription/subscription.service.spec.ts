import { createHmac } from 'crypto';
import { BadRequestException } from '@nestjs/common';
import { SubscriptionService } from './subscription.service';
import { ENV } from '../config';

const SECRET = 'test-webhook-secret';

function sign(body: string): string {
  return createHmac('sha256', SECRET).update(body).digest('hex');
}

function makeService(options?: {
  secret?: string | undefined;
  nodeEnv?: string;
  subscription?: unknown;
}) {
  const prisma = {
    subscription: {
      findFirst: jest.fn().mockResolvedValue(options?.subscription ?? null),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
  };
  const config = {
    get: jest.fn((key: string) => {
      if (key === ENV.RAZORPAY_WEBHOOK_SECRET) {
        return options && 'secret' in options ? options.secret : SECRET;
      }
      if (key === ENV.NODE_ENV) return options?.nodeEnv ?? 'test';
      return undefined;
    }),
  };
  const cacheStore = {};
  const service = new SubscriptionService(
    prisma as never,
    config as never,
    cacheStore as never,
  );
  return { service, prisma };
}

function capturedPayload(bodyoverrides?: Record<string, unknown>): string {
  return JSON.stringify({
    event: 'payment.captured',
    payload: {
      payment: {
        entity: {
          id: 'pay_123',
          order_id: 'order_sub_1',
          amount: 1000,
          currency: 'INR',
          ...bodyoverrides,
        },
      },
    },
  });
}

const pendingSubscription = {
  id: 'sub_1',
  status: 'EXPIRED',
  tier: 'BASIC',
  plan: { id: 'plan_1', tier: 'BASIC', price: 1000, currency: 'INR' },
};

describe('SubscriptionService.handleWebhook', () => {
  it('activates a pending order when payment.captured matches the plan', async () => {
    const { service, prisma } = makeService({
      subscription: pendingSubscription,
    });
    const body = capturedPayload();

    await expect(service.handleWebhook(body, sign(body))).resolves.toEqual({
      success: true,
    });

    expect(prisma.subscription.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'sub_1', status: 'EXPIRED' },
        data: expect.objectContaining({
          status: 'ACTIVE',
          tier: 'BASIC',
          canceledAt: null,
        }),
      }),
    );
  });

  it('rejects an invalid signature before touching the database', async () => {
    const { service, prisma } = makeService({
      subscription: pendingSubscription,
    });
    const body = capturedPayload();

    await expect(
      service.handleWebhook(body, 'deadbeef'),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.subscription.findFirst).not.toHaveBeenCalled();
  });

  it('refuses to process webhooks when the secret is not configured', async () => {
    const { service } = makeService({ secret: undefined });
    const body = capturedPayload();

    await expect(service.handleWebhook(body, sign(body))).rejects.toThrow(
      /webhook secret is not configured/i,
    );
  });

  it('rejects a malformed JSON payload with a valid signature', async () => {
    const { service } = makeService();
    const body = '{not-json';

    await expect(service.handleWebhook(body, sign(body))).rejects.toThrow(
      /Invalid webhook payload/,
    );
  });

  it('does nothing for a booking order id it does not know', async () => {
    const { service, prisma } = makeService({ subscription: null });
    const body = capturedPayload();

    await expect(service.handleWebhook(body, sign(body))).resolves.toEqual({
      success: true,
    });
    expect(prisma.subscription.updateMany).not.toHaveBeenCalled();
  });

  it('does not activate when the captured amount does not match the plan', async () => {
    const { service, prisma } = makeService({
      subscription: pendingSubscription,
    });
    const body = capturedPayload({ amount: 9999 });

    await expect(service.handleWebhook(body, sign(body))).resolves.toEqual({
      success: true,
    });
    expect(prisma.subscription.updateMany).not.toHaveBeenCalled();
  });

  it('is idempotent for an already active subscription', async () => {
    const { service, prisma } = makeService({
      subscription: { ...pendingSubscription, status: 'ACTIVE' },
    });
    const body = capturedPayload();

    await expect(service.handleWebhook(body, sign(body))).resolves.toEqual({
      success: true,
    });
    expect(prisma.subscription.updateMany).not.toHaveBeenCalled();
  });

  it('handles Razorpay subscription.cancelled (double "l")', async () => {
    const { service, prisma } = makeService();
    const body = JSON.stringify({
      event: 'subscription.cancelled',
      payload: { subscription: { entity: { id: 'sub_rzp_1' } } },
    });

    await expect(service.handleWebhook(body, sign(body))).resolves.toEqual({
      success: true,
    });
    expect(prisma.subscription.updateMany).toHaveBeenCalledWith({
      where: { razorpaySubscriptionId: 'sub_rzp_1' },
      data: expect.objectContaining({ status: 'CANCELED' }),
    });
  });

  it('acknowledges unknown events so Razorpay stops retrying', async () => {
    const { service, prisma } = makeService();
    const body = JSON.stringify({ event: 'payment.authorized', payload: {} });

    await expect(service.handleWebhook(body, sign(body))).resolves.toEqual({
      success: true,
    });
    expect(prisma.subscription.updateMany).not.toHaveBeenCalled();
  });
});
