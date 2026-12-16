import { createHmac } from 'crypto';
import { OtpService } from './otp.service';

function makeService() {
  const config = {
    get: (key: string) =>
      key === 'JWT_SECRET_KEY' ? 'test-secret' : undefined,
  };
  const service = Object.create(OtpService.prototype) as OtpService;
  (service as any).config = config;
  return service as any;
}

describe('OtpService hashing', () => {
  it('stores only the HMAC of the code and matches it back', () => {
    const service = makeService();
    const expected = createHmac('sha256', 'test-secret')
      .update('123456')
      .digest('hex');

    expect(service.hashOtp('123456')).toBe(expected);
    expect(service.hashOtp('123456')).not.toBe('123456');
    expect(service.otpMatches('123456', expected)).toBe(true);
  });

  it('rejects wrong codes and malformed stored hashes', () => {
    const service = makeService();
    const stored = service.hashOtp('123456');

    expect(service.otpMatches('654321', stored)).toBe(false);
    expect(service.otpMatches('123456', 'not-hex')).toBe(false);
    expect(service.otpMatches('123456', '')).toBe(false);
  });
});
