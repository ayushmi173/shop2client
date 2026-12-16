import { AppKeys } from './app-keys';

describe('AppKeys', () => {
  it('keeps the tracking share seed stable', () => {
    // Changing this string invalidates every previously shared tracking link.
    expect(AppKeys.trackingShareSeed('req_1', 'user_1')).toBe(
      'req_1:user_1:tracking',
    );
  });

  it('keeps the quotation seed stable and distinct from tracking', () => {
    expect(AppKeys.quotationPdfSeed('req_1', 'user_1')).toBe(
      'req_1:user_1:quotation-pdf',
    );
    expect(AppKeys.quotationPdfSeed('req_1', 'user_1')).not.toBe(
      AppKeys.trackingShareSeed('req_1', 'user_1'),
    );
  });

  it('exports the BullMQ queue name', () => {
    expect(AppKeys.notificationQueue).toBe('notification-queue');
  });
});
