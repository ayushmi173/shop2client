import { createHmac } from 'crypto';
import { BadRequestException } from '@nestjs/common';
import { ServiceRequestsService } from './service-requests.service';
import { ENV } from '../config';

const SECRET = 'test-webhook-secret';

function sign(body: string): string {
  return createHmac('sha256', SECRET).update(body).digest('hex');
}

function makeService(options?: {
  secret?: string | undefined;
  nodeEnv?: string;
}) {
  const service = Object.create(
    ServiceRequestsService.prototype,
  ) as ServiceRequestsService;

  (service as any).logger = {
    warn: jest.fn(),
    log: jest.fn(),
    error: jest.fn(),
    debug: jest.fn(),
  };
  (service as any).config = {
    get: jest.fn((key: string) => {
      if (key === ENV.RAZORPAY_WEBHOOK_SECRET) {
        return options && 'secret' in options ? options.secret : SECRET;
      }
      if (key === ENV.NODE_ENV) return options?.nodeEnv ?? 'test';
      return undefined;
    }),
  };
  (service as any).prisma = {
    servicePayment: {
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
  };
  (service as any).markPaymentPaid = jest
    .fn()
    .mockResolvedValue({ id: 'payment_1', status: 'PAID' });

  return service;
}

describe('ServiceRequestsService.handlePaymentWebhook', () => {
  it('marks the booking paid on a valid payment.captured event', async () => {
    const service = makeService();
    const body = JSON.stringify({
      event: 'payment.captured',
      payload: {
        payment: {
          entity: {
            id: 'pay_1',
            order_id: 'order_1',
            method: 'upi',
            amount: 50000,
          },
        },
      },
    });

    await expect(
      service.handlePaymentWebhook(body, sign(body)),
    ).resolves.toEqual({ success: true });
    expect((service as any).markPaymentPaid).toHaveBeenCalledWith(
      'order_1',
      'pay_1',
      'upi',
      undefined,
    );
  });

  it('rejects an invalid signature', async () => {
    const service = makeService();
    const body = JSON.stringify({ event: 'payment.captured', payload: {} });

    await expect(
      service.handlePaymentWebhook(body, 'deadbeef'),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect((service as any).markPaymentPaid).not.toHaveBeenCalled();
  });

  it('marks the payment failed on payment.failed', async () => {
    const service = makeService();
    const body = JSON.stringify({
      event: 'payment.failed',
      payload: {
        payment: {
          entity: {
            id: 'pay_2',
            order_id: 'order_2',
            error_description: 'Card declined',
          },
        },
      },
    });

    await expect(
      service.handlePaymentWebhook(body, sign(body)),
    ).resolves.toEqual({ success: true });
    expect(
      (service as any).prisma.servicePayment.updateMany,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { orderId: 'order_2', status: 'CREATED' },
        data: expect.objectContaining({
          status: 'FAILED',
          failureReason: 'Card declined',
        }),
      }),
    );
  });

  it('acknowledges unknown events without side effects', async () => {
    const service = makeService();
    const body = JSON.stringify({ event: 'payment.authorized', payload: {} });

    await expect(
      service.handlePaymentWebhook(body, sign(body)),
    ).resolves.toEqual({ success: true });
    expect((service as any).markPaymentPaid).not.toHaveBeenCalled();
  });

  it('fails closed in production when the webhook secret is missing', async () => {
    const service = makeService({ secret: undefined, nodeEnv: 'production' });
    const body = JSON.stringify({ event: 'payment.captured', payload: {} });

    await expect(
      service.handlePaymentWebhook(body, sign(body)),
    ).rejects.toThrow(/webhook secret is not configured/i);
  });

  it('skips processing outside production when the secret is missing', async () => {
    const service = makeService({ secret: undefined, nodeEnv: 'development' });
    const body = JSON.stringify({ event: 'payment.captured', payload: {} });

    await expect(service.handlePaymentWebhook(body, '')).resolves.toEqual({
      success: true,
    });
    expect((service as any).markPaymentPaid).not.toHaveBeenCalled();
  });
});
