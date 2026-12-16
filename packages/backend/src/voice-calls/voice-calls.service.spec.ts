import { VoiceCallsService } from './voice-calls.service';
import { normalizeIndianPhone } from './providers/voice-provider.interface';

function makeService(overrides: {
  attempt?: any;
  claimedCount?: number;
} = {}) {
  const attempt = overrides.attempt ?? {
    id: 'attempt-1',
    serviceRequestId: 'req-1',
    workerId: 'worker-user-1',
    status: 'INITIATED',
    attemptNumber: 1,
    durationSec: null,
    recordingUrl: null,
  };
  const prisma: any = {
    callAttempt: {
      findUnique: jest.fn().mockResolvedValue(attempt),
      findFirst: jest.fn().mockResolvedValue(attempt),
      updateMany: jest
        .fn()
        .mockResolvedValue({ count: overrides.claimedCount ?? 1 }),
      update: jest.fn().mockResolvedValue(attempt),
      create: jest.fn().mockResolvedValue(attempt),
    },
    serviceRequest: {
      findFirst: jest.fn().mockResolvedValue({ id: 'req-1' }),
    },
  };
  const acceptRequest = jest.fn().mockResolvedValue({});
  const rejectRequest = jest.fn().mockResolvedValue({});
  const service = Object.create(VoiceCallsService.prototype) as any;
  service.logger = {
    info: jest.fn(),
    warn: jest.fn(),
    debug: jest.fn(),
    error: jest.fn(),
  };
  service.prisma = prisma;
  service.serviceRequests = { acceptRequest, rejectRequest };
  service.config = { get: (_k: string, dflt?: any) => dflt };
  service.voiceCallQueue = {
    enqueueConfirmation: jest.fn().mockResolvedValue({}),
  };
  service.preferences = {
    getOrCreate: jest.fn().mockResolvedValue({ voiceCalls: true }),
  };
  service.provider = { name: 'mock' };
  return { service, prisma, acceptRequest, rejectRequest, attempt };
}

describe('VoiceCallsService.parseDigit', () => {
  it('strips the quotes Exotel wraps digits in', () => {
    expect(VoiceCallsService.parseDigit('"1"')).toBe('1');
    expect(VoiceCallsService.parseDigit('"2"')).toBe('2');
    expect(VoiceCallsService.parseDigit(' 1 ')).toBe('1');
  });

  it('returns null for empty/garbage input', () => {
    expect(VoiceCallsService.parseDigit('')).toBeNull();
    expect(VoiceCallsService.parseDigit(undefined)).toBeNull();
    expect(VoiceCallsService.parseDigit('abc')).toBeNull();
  });
});

describe('VoiceCallsService.handleDigit', () => {
  it('press 1 accepts through the booking service', async () => {
    const { service, acceptRequest, rejectRequest } = makeService();
    await service.handleDigit({
      providerCallSid: 'sid-1',
      customField: 'req-1',
      digits: '"1"',
    });
    expect(acceptRequest).toHaveBeenCalledWith('req-1', 'worker-user-1', {
      note: expect.stringContaining('press 1'),
    });
    expect(rejectRequest).not.toHaveBeenCalled();
  });

  it('press 2 rejects through the booking service', async () => {
    const { service, acceptRequest, rejectRequest } = makeService();
    await service.handleDigit({
      providerCallSid: 'sid-1',
      customField: 'req-1',
      digits: '2',
    });
    expect(rejectRequest).toHaveBeenCalledWith(
      'req-1',
      'worker-user-1',
      expect.stringContaining('press 2'),
    );
    expect(acceptRequest).not.toHaveBeenCalled();
  });

  it('duplicate callback (already claimed) does not re-apply', async () => {
    const { service, acceptRequest } = makeService({ claimedCount: 0 });
    await service.handleDigit({
      providerCallSid: 'sid-1',
      customField: 'req-1',
      digits: '1',
    });
    expect(acceptRequest).not.toHaveBeenCalled();
  });

  it('no digit is a no-op (retry handled by status callback)', async () => {
    const { service, acceptRequest, prisma } = makeService();
    await service.handleDigit({ providerCallSid: 'sid-1', digits: '' });
    expect(prisma.callAttempt.updateMany).not.toHaveBeenCalled();
    expect(acceptRequest).not.toHaveBeenCalled();
  });
});

describe('VoiceCallsService.handleStatusCallback', () => {
  it('no-answer schedules a retry for a pending booking', async () => {
    const { service, prisma } = makeService();
    await service.handleStatusCallback({
      providerCallSid: 'sid-1',
      customField: 'req-1',
      status: 'no-answer',
    });
    expect(prisma.callAttempt.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: 'NO_ANSWER' }),
      }),
    );
    expect(service.voiceCallQueue.enqueueConfirmation).toHaveBeenCalledWith(
      { requestId: 'req-1', attemptNumber: 2 },
      expect.objectContaining({ delay: expect.any(Number) }),
    );
  });
});

describe('normalizeIndianPhone', () => {
  it('normalizes common formats to E.164', () => {
    expect(normalizeIndianPhone('9876543210')).toBe('+919876543210');
    expect(normalizeIndianPhone('09876543210')).toBe('+919876543210');
    expect(normalizeIndianPhone('91 98765 43210')).toBe('+919876543210');
    expect(normalizeIndianPhone('+91-9876543210')).toBe('+919876543210');
  });

  it('rejects unusable numbers', () => {
    expect(normalizeIndianPhone('123')).toBeNull();
    expect(normalizeIndianPhone('')).toBeNull();
    expect(normalizeIndianPhone(undefined)).toBeNull();
  });
});
