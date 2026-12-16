/**
 * Single source of truth for the UI's environment variables.
 *
 * Next.js only inlines `process.env.X` when the variable name is written
 * literally, so every variable is read once here and the rest of the app
 * imports `env` instead of touching `process.env` directly.
 *
 * A variable that is unavailable in the current runtime (for example
 * `BACKEND_URL` in a browser bundle) is `undefined`; callers must keep their
 * existing fallbacks.
 */

export const DEFAULT_MSG91_WIDGET_ID = '366c6d6f3157363735313536';

function trim(value: string | undefined): string | undefined {
  const result = value?.trim();
  return result ? result : undefined;
}

export const env = {
  nodeEnv: trim(process.env.NODE_ENV) ?? 'development',
  apiUrl: trim(process.env.NEXT_PUBLIC_API_URL),
  backendUrl: trim(process.env.BACKEND_URL),
  googleMapsApiKey: trim(process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY),
  msg91TokenAuth: trim(process.env.NEXT_PUBLIC_MSG91_TOKEN_AUTH),
  msg91WidgetId:
    trim(process.env.NEXT_PUBLIC_MSG91_WIDGET_ID) ?? DEFAULT_MSG91_WIDGET_ID,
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

/**
 * Checks that are cheap enough to run in the browser. Missing optional
 * variables degrade gracefully, so they are warnings; malformed values are
 * errors because they point at a broken deployment.
 */
export function findEnvIssues(): EnvIssue[] {
  const issues: EnvIssue[] = [];

  if (env.apiUrl && !isValidHttpUrl(env.apiUrl)) {
    issues.push({
      variable: 'NEXT_PUBLIC_API_URL',
      severity: 'error',
      message: `"${env.apiUrl}" is not a valid http(s) URL`,
    });
  }

  if (env.backendUrl && !isValidHttpUrl(env.backendUrl)) {
    issues.push({
      variable: 'BACKEND_URL',
      severity: 'error',
      message: `"${env.backendUrl}" is not a valid http(s) URL`,
    });
  }

  if (isProduction && !env.apiUrl && !env.backendUrl) {
    issues.push({
      variable: 'NEXT_PUBLIC_API_URL',
      severity: 'warning',
      message:
        'no API URL configured; requests use the same-origin /api rewrite (set this when the backend is on another origin)',
    });
  }

  if (!env.googleMapsApiKey) {
    issues.push({
      variable: 'NEXT_PUBLIC_GOOGLE_MAPS_API_KEY',
      severity: 'warning',
      message: 'address autocomplete will fall back to Photon',
    });
  }

  return issues;
}

/** Log configuration problems without crashing the UI. */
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
