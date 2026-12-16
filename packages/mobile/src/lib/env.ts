/**
 * Single source of truth for the mobile app's public environment variables.
 *
 * Expo inlines `process.env.EXPO_PUBLIC_*` at build time, so each variable is
 * read once here with its full name and the rest of the app imports `env`
 * instead of touching `process.env` directly.
 */

export const DEFAULT_API_URL = 'http://localhost:3001/api/v1';
export const DEFAULT_MSG91_WIDGET_ID = '366c6d6f3157363735313536';

function trim(value: string | undefined): string | undefined {
  const result = value?.trim();
  return result ? result : undefined;
}

const rawApiUrl = trim(process.env.EXPO_PUBLIC_API_URL);

export const env = {
  nodeEnv: trim(process.env.NODE_ENV) ?? 'development',
  apiUrl: rawApiUrl ?? DEFAULT_API_URL,
  googleMapsApiKey: trim(process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY) ?? '',
  msg91TokenAuth: trim(process.env.EXPO_PUBLIC_MSG91_TOKEN_AUTH) ?? '',
  msg91WidgetId:
    trim(process.env.EXPO_PUBLIC_MSG91_WIDGET_ID) ?? DEFAULT_MSG91_WIDGET_ID,
  webUrl: trim(process.env.EXPO_PUBLIC_WEB_URL) ?? '',
} as const;

export const isProduction = env.nodeEnv === 'production';

export type EnvIssue = {
  variable: string;
  severity: 'error' | 'warning';
  message: string;
};

function isValidHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

function isLocalhost(value: string): boolean {
  return /\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])(:|\/|$)/i.test(value);
}

export function findEnvIssues(): EnvIssue[] {
  const issues: EnvIssue[] = [];

  if (!isValidHttpUrl(env.apiUrl)) {
    issues.push({
      variable: 'EXPO_PUBLIC_API_URL',
      severity: 'error',
      message: `"${env.apiUrl}" is not a valid http(s) URL`,
    });
  } else if (isProduction && isLocalhost(env.apiUrl)) {
    issues.push({
      variable: 'EXPO_PUBLIC_API_URL',
      severity: 'error',
      message:
        'production build points at localhost; set it to the public API URL',
    });
  }

  if (!rawApiUrl && !isProduction) {
    issues.push({
      variable: 'EXPO_PUBLIC_API_URL',
      severity: 'warning',
      message: `not set; using ${DEFAULT_API_URL}`,
    });
  }

  if (!env.googleMapsApiKey) {
    issues.push({
      variable: 'EXPO_PUBLIC_GOOGLE_MAPS_API_KEY',
      severity: 'warning',
      message: 'address autocomplete will fall back to Photon',
    });
  }

  if (!env.msg91TokenAuth) {
    issues.push({
      variable: 'EXPO_PUBLIC_MSG91_TOKEN_AUTH',
      severity: 'warning',
      message: 'the MSG91 OTP widget is disabled',
    });
  }

  if (!env.webUrl) {
    issues.push({
      variable: 'EXPO_PUBLIC_WEB_URL',
      severity: 'warning',
      message: 'tracking share links infer the web URL from the API URL',
    });
  }

  return issues;
}

/** Log configuration problems without crashing the app. */
export function reportEnvIssues(
  logger: Pick<Console, 'warn' | 'error'> = console,
): EnvIssue[] {
  const issues = findEnvIssues();
  for (const issue of issues) {
    // Warnings are development hints; errors matter in every environment.
    if (issue.severity === 'warning' && isProduction) continue;
    const line = `[env] ${issue.variable}: ${issue.message}`;
    if (issue.severity === 'error') logger.error(line);
    else logger.warn(line);
  }
  return issues;
}
