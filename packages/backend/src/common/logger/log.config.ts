import { ENV } from '../../config';

export type LogLevel = 'debug' | 'info' | 'warn' | 'error' | 'fatal';
export type LogFormat = 'json' | 'pretty';

export interface LoggingConfig {
  level: LogLevel;
  format: LogFormat;
  service: string;
  environment: string;
  slowRequestMs: number;
  slowQueryMs: number;
  slowExternalMs: number;
  logQueries: boolean;
  logQueryParams: boolean;
  /** Include sanitized SQL text in database records (`DEBUG_SQL=true`). */
  debugSql: boolean;
  logHttpRequests: boolean;
  /** Include redacted method arguments in `@Trace` start records. */
  logTraceArgs: boolean;
  /** Include a compact result summary in `@Trace` completion records. */
  logTraceResults: boolean;
  version: string;
}

const LEVEL_WEIGHT: Record<LogLevel, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
  fatal: 50,
};

function env(name: string): string | undefined {
  const value = process.env[name];
  return value && value.trim() ? value.trim() : undefined;
}

function boolEnv(name: string, fallback: boolean): boolean {
  const value = env(name)?.toLowerCase();
  if (value === undefined) return fallback;
  return value === '1' || value === 'true' || value === 'yes' || value === 'on';
}

function numberEnv(name: string, fallback: number): number {
  const parsed = Number(env(name));
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export function normalizeLogLevel(value?: string): LogLevel | undefined {
  const normalized = value?.trim().toLowerCase();
  if (
    normalized === 'debug' ||
    normalized === 'info' ||
    normalized === 'warn' ||
    normalized === 'error' ||
    normalized === 'fatal'
  ) {
    return normalized;
  }
  return undefined;
}

/**
 * Logging defaults are intentionally environment-aware:
 * - development: debug + human-readable lines
 * - test: warn only, so test output stays clean
 * - staging/production: info + one-line JSON for CloudWatch/Grafana/Loki
 *
 * Everything can be overridden with env vars, so an incident can raise the
 * level without a code deploy.
 */
export function getLoggingConfig(): LoggingConfig {
  const environment = env(ENV.NODE_ENV) || 'development';
  const isProduction =
    environment === 'production' || environment === 'staging';
  const level =
    normalizeLogLevel(env(ENV.LOG_LEVEL)) ??
    (environment === 'test' ? 'warn' : isProduction ? 'info' : 'debug');

  return {
    level,
    format:
      env(ENV.LOG_FORMAT) === 'json'
        ? 'json'
        : env(ENV.LOG_FORMAT) === 'pretty'
        ? 'pretty'
        : isProduction
        ? 'json'
        : 'pretty',
    service: env(ENV.SERVICE_NAME) || 'mistripe-api',
    environment,
    slowRequestMs: numberEnv(ENV.SLOW_REQUEST_MS, 1_000),
    slowQueryMs: numberEnv(ENV.PRISMA_SLOW_QUERY_MS, 200),
    slowExternalMs: numberEnv(ENV.SLOW_EXTERNAL_MS, 2_000),
    logQueries: boolEnv(ENV.PRISMA_LOG_QUERIES, !isProduction),
    logQueryParams: boolEnv(ENV.PRISMA_LOG_QUERY_PARAMS, false),
    debugSql: boolEnv(ENV.DEBUG_SQL, false),
    logHttpRequests: boolEnv(ENV.LOG_HTTP_REQUESTS, true),
    logTraceArgs: boolEnv(ENV.LOG_TRACE_ARGS, !isProduction),
    logTraceResults: boolEnv(ENV.LOG_TRACE_RESULTS, !isProduction),
    version:
      env(ENV.APP_VERSION) ||
      env('npm_package_version') ||
      process.env.npm_package_version ||
      'unknown',
  };
}

export function isLevelEnabled(
  level: LogLevel,
  configured = getLoggingConfig().level,
): boolean {
  return LEVEL_WEIGHT[level] >= LEVEL_WEIGHT[configured];
}

export function levelWeight(level: LogLevel): number {
  return LEVEL_WEIGHT[level];
}
