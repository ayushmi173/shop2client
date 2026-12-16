import {
  isMockNotificationsAllowed,
  isMockNotificationsMisconfigured,
} from './mock-mode';

describe('mock notification mode', () => {
  it('allows mocks outside production', () => {
    expect(isMockNotificationsAllowed(undefined)).toBe(true);
    expect(isMockNotificationsAllowed('development')).toBe(true);
    expect(isMockNotificationsAllowed('test')).toBe(true);
  });

  it('never allows mocks in production', () => {
    expect(isMockNotificationsAllowed('production')).toBe(false);
    expect(isMockNotificationsAllowed(' Production ')).toBe(false);
    expect(isMockNotificationsAllowed('PRODUCTION')).toBe(false);
  });

  it('flags the production escape hatch as misconfigured', () => {
    expect(isMockNotificationsMisconfigured('production', 'true')).toBe(true);
    expect(isMockNotificationsMisconfigured('production', 'TRUE')).toBe(true);
    expect(isMockNotificationsMisconfigured('production', ' 1 ')).toBe(true);
    expect(isMockNotificationsMisconfigured('production', 'false')).toBe(false);
    expect(isMockNotificationsMisconfigured('production', '0')).toBe(false);
    expect(isMockNotificationsMisconfigured('development', 'true')).toBe(false);
    expect(isMockNotificationsMisconfigured(undefined, 'true')).toBe(false);
  });
});
