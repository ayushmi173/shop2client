function isProductionEnv(nodeEnv?: string): boolean {
  return (
    String(nodeEnv ?? '')
      .trim()
      .toLowerCase() === 'production'
  );
}

function isEnabled(value?: string): boolean {
  const normalized = String(value ?? '')
    .trim()
    .toLowerCase();
  return normalized === 'true' || normalized === '1' || normalized === 'yes';
}

/**
 * Mock SMS/WhatsApp/push delivery exists for local development and tests.
 *
 * It must never be enabled in production: a mock send reports success without
 * delivering anything, so an OTP or booking alert silently never arrives. The
 * `ALLOW_MOCK_NOTIFICATIONS` flag is therefore intentionally ignored when
 * `NODE_ENV` is `production`.
 */
export function isMockNotificationsAllowed(nodeEnv?: string): boolean {
  return !isProductionEnv(nodeEnv);
}

/**
 * True when a production deployment still has the mock escape hatch set. This
 * is surfaced by the health endpoint so the misconfiguration is visible even
 * though the runtime ignores it.
 */
export function isMockNotificationsMisconfigured(
  nodeEnv?: string,
  allowMockNotifications?: string,
): boolean {
  return isProductionEnv(nodeEnv) && isEnabled(allowMockNotifications);
}
