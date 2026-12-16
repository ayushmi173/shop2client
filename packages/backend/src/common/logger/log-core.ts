import {
  getLoggingConfig,
  isLevelEnabled,
  type LogLevel,
  type LoggingConfig,
} from './log.config';
import { redactText, redactValue, serializeError } from './log-redact';
import { getRequestContext } from '../context/request-context';

export type LogMeta = Record<string, unknown>;

export interface LogRecord extends LogMeta {
  timestamp: string;
  level: LogLevel;
  service: string;
  environment: string;
  version: string;
  context: string;
  message: string;
  requestId?: string;
  correlationId?: string;
  /** Alias of `correlationId`, kept for tracing tools and dashboards. */
  traceId?: string;
  userId?: string;
  role?: string;
  durationMs?: number;
  requestDurationMs?: number;
  jobId?: string;
  jobName?: string;
  attempt?: number;
  error?: Record<string, unknown>;
  /** Grouped trace arguments/results; business fields stay top-level. */
  metadata?: LogMeta;
}

const LEVEL_LABEL: Record<LogLevel, string> = {
  debug: 'DEBUG',
  info: 'INFO ',
  warn: 'WARN ',
  error: 'ERROR',
  fatal: 'FATAL',
};

const RESERVED_FIELDS = [
  'timestamp',
  'level',
  'service',
  'environment',
  'version',
  'context',
  'message',
  'error',
] as const;

const ANSI_CODES = {
  reset: '\u001b[0m',
  bold: '\u001b[1m',
  dim: '\u001b[2m',
  red: '\u001b[31m',
  green: '\u001b[32m',
  yellow: '\u001b[33m',
  blue: '\u001b[34m',
  magenta: '\u001b[35m',
  cyan: '\u001b[36m',
  gray: '\u001b[90m',
} as const;

type ColorName = keyof typeof ANSI_CODES;

const LEVEL_COLOR: Record<LogLevel, ColorName> = {
  debug: 'cyan',
  info: 'green',
  warn: 'yellow',
  error: 'red',
  fatal: 'red',
};

type Category = 'HTTP' | 'DB' | 'EXT' | 'JOB' | 'AUTH' | 'SVC' | 'NEST';

const CATEGORY_COLOR: Record<Category, ColorName> = {
  HTTP: 'magenta',
  DB: 'blue',
  EXT: 'magenta',
  JOB: 'blue',
  AUTH: 'yellow',
  SVC: 'cyan',
  NEST: 'gray',
};

const EXCLUDED_KEYS = new Set([
  'timestamp',
  'level',
  'service',
  'environment',
  'version',
  'context',
  'message',
  'error',
  'requestId',
  'correlationId',
  'traceId',
  'userId',
  'role',
  'durationMs',
  'requestDurationMs',
  'jobId',
  'jobName',
  'attempt',
  'metadata',
  'phase',
  'event',
  'slow',
  'thresholdMs',
  'query',
  'params',
  'traceDepth',
  'serviceMethod',
  'className',
  'methodName',
  'steps',
  'stepCount',
  'stepIndex',
  'elapsedMs',
  'description',
  'parentMethod',
]);

/**
 * Colour is only for an interactive terminal. Piped output (CloudWatch, Loki,
 * `| tee`, CI) and JSON stay free of escape codes. `NO_COLOR` and `FORCE_COLOR`
 * follow the de-facto conventions.
 */
function shouldUseColor(): boolean {
  const force = process.env.FORCE_COLOR;
  if (force !== undefined) {
    return force !== '0' && force.toLowerCase() !== 'false';
  }
  if (process.env.NO_COLOR !== undefined) return false;
  if (process.env.TERM === 'dumb') return false;
  return Boolean(process.stdout.isTTY);
}

function paint(text: string, color: ColorName, enabled: boolean): string {
  return enabled ? `${ANSI_CODES[color]}${text}${ANSI_CODES.reset}` : text;
}

function categoryOf(record: LogRecord): Category {
  const event = String(record.event ?? '');
  const context = String(record.context ?? '');
  if (event.startsWith('db.')) return 'DB';
  if (event.startsWith('http.') || context === 'HTTP') return 'HTTP';
  if (event.startsWith('external.')) return 'EXT';
  if (event.startsWith('job.') || record.jobId) return 'JOB';
  if (event.startsWith('auth.') || /auth|otp|oauth/i.test(context)) {
    return 'AUTH';
  }
  if (context === 'Nest') return 'NEST';
  return 'SVC';
}

function indicatorOf(record: LogRecord): string {
  const event = String(record.event ?? '');
  const phase = String(record.phase ?? '');
  if (record.level === 'error' || record.level === 'fatal') return '✖';
  if (record.level === 'warn') return '⚠';
  if (event.endsWith('.start') || phase === 'start') return '▶';
  if (
    event.endsWith('.end') ||
    event.endsWith('.complete') ||
    phase === 'end' ||
    phase === 'success'
  ) {
    return '✓';
  }
  if (event.startsWith('db.')) return '▸';
  if (event === 'trace.step') return '  ';
  return '•';
}

function indicatorColor(record: LogRecord): ColorName {
  if (record.level === 'error' || record.level === 'fatal') return 'red';
  if (record.level === 'warn') return 'yellow';
  const event = String(record.event ?? '');
  if (event.endsWith('.start') || event.startsWith('http.')) return 'cyan';
  if (event.endsWith('.end') || event.endsWith('.complete')) return 'green';
  if (event.startsWith('db.')) return 'blue';
  return 'gray';
}

function formatTime(timestamp: string): string {
  // ISO timestamps become a compact `HH:mm:ss.SSS`. Anything else is kept.
  const match = /T(\d{2}:\d{2}:\d{2}\.\d{3})/.exec(timestamp);
  return match?.[1] ?? timestamp;
}

function shortId(value: unknown): string {
  const text = String(value);
  return text.length > 12 ? `${text.slice(0, 8)}…` : text;
}

function asString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function asNumber(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value)
    ? value
    : undefined;
}

function humanizeStep(name: string): string {
  const words = name.replace(/[_-]+/g, ' ').trim();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : name;
}

function compactValue(value: unknown, max = 90): string {
  if (value === null) return 'null';
  if (value === undefined) return 'undefined';
  if (typeof value === 'string') {
    return value.length > max ? `${value.slice(0, max)}…` : value;
  }
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  try {
    const text = JSON.stringify(value);
    return text.length > max ? `${text.slice(0, max)}…` : text;
  } catch {
    return String(value);
  }
}

function formatRequestTag(
  record: LogRecord,
  color: boolean,
  showUser: boolean,
): string {
  const parts: string[] = [];
  if (record.jobId) {
    parts.push(`job=${shortId(record.jobId)}`);
  } else if (record.requestId) {
    parts.push(`req=${shortId(record.requestId)}`);
  }
  if (
    record.correlationId &&
    record.correlationId !== record.requestId &&
    record.correlationId !== record.traceId
  ) {
    parts.push(`corr=${shortId(record.correlationId)}`);
  }
  if (record.traceId && record.traceId !== record.correlationId) {
    parts.push(`trace=${shortId(record.traceId)}`);
  }
  if (showUser && record.userId) {
    parts.push(`user=${shortId(record.userId)}`);
  }
  if (showUser && record.role) parts.push(`role=${record.role}`);
  if (parts.length === 0) return '';
  return paint(parts.join(' '), 'gray', color);
}

function shouldShowUser(record: LogRecord): boolean {
  const event = String(record.event ?? '');
  return (
    record.level === 'error' ||
    record.level === 'fatal' ||
    event.startsWith('http.') ||
    event === 'trace.start' ||
    asNumber(record.traceDepth) === 0
  );
}

function formatExtras(record: LogRecord, used: Set<string>): string {
  const extras: string[] = [];
  const preferred = [
    'model',
    'operation',
    'transaction',
    'provider',
    'host',
    'status',
    'code',
    'errorName',
    'handler',
    'method',
    'httpMethod',
    'path',
    'planId',
    'subscriptionId',
    'orderId',
    'serviceRequestId',
    'requestNumber',
    'count',
    'tier',
    'amount',
    'currency',
    'attempt',
    'maxAttempts',
    'willRetry',
    'jobName',
  ];

  const keys = Object.keys(record).filter(
    (key) =>
      !EXCLUDED_KEYS.has(key) &&
      !used.has(key) &&
      record[key] !== undefined &&
      record[key] !== null,
  );
  keys.sort((a, b) => {
    const ai = preferred.indexOf(a);
    const bi = preferred.indexOf(b);
    if (ai === -1 && bi === -1) return a.localeCompare(b);
    if (ai === -1) return 1;
    if (bi === -1) return -1;
    return ai - bi;
  });

  for (const key of keys.slice(0, 8)) {
    extras.push(`${key}=${compactValue(record[key])}`);
  }
  if (keys.length > 8) extras.push(`+${keys.length - 8} fields`);
  return extras.join(' ');
}

function formatMetadata(record: LogRecord): string {
  const metadata = record.metadata;
  if (!metadata || typeof metadata !== 'object') return '';
  const parts: string[] = [];
  const args = (metadata as Record<string, unknown>).args;
  const result = (metadata as Record<string, unknown>).result;
  if (args && typeof args === 'object') {
    const values = Object.entries(args as Record<string, unknown>)
      .slice(0, 8)
      .map(([key, value]) => `${key}=${compactValue(value, 50)}`);
    parts.push(`args{${values.join(', ')}}`);
  }
  if (result !== undefined) {
    parts.push(`result=${compactValue(result, 120)}`);
  }
  const other = Object.entries(metadata as Record<string, unknown>)
    .filter(([key]) => key !== 'args' && key !== 'result')
    .slice(0, 4)
    .map(([key, value]) => `${key}=${compactValue(value, 60)}`);
  parts.push(...other);
  return parts.length > 0 ? ` ${parts.join(' ')}` : '';
}

function formatCause(cause: unknown): string | undefined {
  if (!cause) return undefined;
  if (typeof cause === 'string') return cause;
  if (cause instanceof Error) return `${cause.name}: ${cause.message}`;
  if (typeof cause === 'object') {
    const value = cause as { name?: unknown; message?: unknown };
    if (value.name || value.message) {
      return `${String(value.name ?? 'Error')}: ${String(value.message ?? '')}`;
    }
    return compactValue(cause, 300);
  }
  return String(cause);
}

function errorBlock(record: LogRecord, color: boolean): string {
  const error = record.error;
  if (!error) return '';
  if (record.level !== 'error' && record.level !== 'fatal') return '';

  const name = String(error.name ?? 'Error');
  const code =
    asString(record.code) ??
    asString(record.prismaCode) ??
    asString(record.driverCode) ??
    asString(error.code);
  const message = String(error.message ?? record.message ?? 'Unknown error');
  const serviceMethod =
    asString(record.serviceMethod) ??
    asString(record.className) ??
    String(record.context ?? '');
  const step = asString(record.step);
  const stepIndex = asNumber(record.stepIndex);
  const duration =
    asNumber(record.durationMs) ??
    asNumber(record.elapsedMs) ??
    asNumber(record.requestDurationMs);
  const cause = formatCause(error.cause);

  const rows: Array<[string, string]> = [];
  rows.push(['Name', `${name}${code ? ` (${code})` : ''}`]);
  rows.push(['Message', message]);
  if (serviceMethod) rows.push(['Service', serviceMethod]);
  if (step) {
    rows.push(['Last step', `${step}${stepIndex ? ` (#${stepIndex})` : ''}`]);
  } else if (record.methodName) {
    rows.push(['Last step', 'before the first checkpoint']);
  }
  const requestBits: string[] = [];
  if (record.requestId) requestBits.push(`req=${shortId(record.requestId)}`);
  if (record.traceId) requestBits.push(`trace=${shortId(record.traceId)}`);
  if (record.userId) requestBits.push(`user=${shortId(record.userId)}`);
  if (record.role) requestBits.push(`role=${record.role}`);
  if (requestBits.length > 0) rows.push(['Request', requestBits.join(' ')]);
  if (duration !== undefined) {
    rows.push(['Duration', `${Math.round(duration * 100) / 100}ms`]);
  }
  if (asString(record.reason)) rows.push(['Reason', String(record.reason)]);
  if (cause) rows.push(['Cause', cause]);

  const labelWidth = Math.max(...rows.map(([label]) => label.length));
  const body = rows
    .map(([label, value]) => {
      const padded = `${label}:`.padEnd(labelWidth + 1);
      return `  ${paint('│', 'red', color)} ${paint(
        padded,
        'gray',
        color,
      )} ${value}`;
    })
    .join('\n');

  const stack = String(error.stack ?? '');
  const stackLines = stack ? stack.split('\n') : [];
  const maxStackLines = 40;
  const shownStack = stackLines.slice(0, maxStackLines);
  const stackBody = shownStack
    .map((line) => `  ${paint('│', 'red', color)}   ${line}`)
    .join('\n');
  const stackNote =
    stackLines.length > maxStackLines
      ? `\n  ${paint('│', 'red', color)}   …[${
          stackLines.length - maxStackLines
        } more stack lines]`
      : '';

  const header = `  ${paint('┌─ Error ', 'red', color)}${paint(
    '─'.repeat(58),
    'red',
    color,
  )}`;
  const footer = `  ${paint('└'.padEnd(68, '─'), 'red', color)}`;

  return `\n${header}\n${body}${
    stackBody
      ? `\n  ${paint('│', 'red', color)} ${paint(
          'Stack:',
          'gray',
          color,
        )}\n${stackBody}${stackNote}`
      : ''
  }\n${footer}`;
}

function formatDatabaseMessage(record: LogRecord): {
  text: string;
  used: Set<string>;
} {
  const used = new Set<string>();
  const transaction = asString(record.transaction);
  if (transaction) {
    used.add('transaction');
    return {
      text: `${transaction.toUpperCase()} transaction`,
      used,
    };
  }

  const model = asString(record.model) ?? 'Database';
  const operation = asString(record.operation) ?? 'query';
  used.add('model');
  used.add('operation');
  const text = `${model}.${operation}()`;
  return { text, used };
}

function formatHttpMessage(record: LogRecord): {
  text: string;
  used: Set<string>;
} {
  const used = new Set<string>();
  const method = asString(record.method) ?? 'HTTP';
  const path = asString(record.path) ?? '';
  used.add('method');
  used.add('path');
  const event = String(record.event ?? '');
  const status = asNumber(record.status);
  if (status !== undefined) used.add('status');

  if (event.endsWith('.start')) {
    return { text: `${method} ${path}`.trim(), used };
  }
  if (status !== undefined) {
    return {
      text: `${method} ${path}`.trim() + ` → ${status}`,
      used,
    };
  }
  return { text: `${method} ${path}`.trim(), used };
}

function formatExternalMessage(record: LogRecord): {
  text: string;
  used: Set<string>;
} {
  const used = new Set<string>();
  const provider = asString(record.provider) ?? 'External';
  const explicitOperation = asString(record.operation);
  const operation = explicitOperation ?? asString(record.method) ?? 'request';
  used.add('provider');
  used.add('operation');
  if (!explicitOperation) used.add('method');
  const status = asNumber(record.status);
  if (status !== undefined) used.add('status');
  const event = String(record.event ?? '');
  const suffix =
    status !== undefined
      ? ` → ${status}`
      : event.endsWith('.failed')
      ? ' → failed'
      : event.endsWith('.timeout')
      ? ' → timeout'
      : '';
  return { text: `${provider} ${operation}${suffix}`, used };
}

function formatTraceMessage(record: LogRecord): {
  text: string;
  used: Set<string>;
} {
  const used = new Set<string>();
  const method =
    asString(record.serviceMethod) ??
    asString(record.method) ??
    asString(record.context) ??
    'method';
  used.add('serviceMethod');
  used.add('className');
  used.add('methodName');
  used.add('method');

  const event = String(record.event ?? '');
  if (event === 'trace.step') {
    const step = asString(record.step) ?? record.message;
    const index = asNumber(record.stepIndex);
    used.add('step');
    used.add('stepIndex');
    used.add('durationMs');
    used.add('elapsedMs');
    const label = `${index ? `${index}. ` : ''}${humanizeStep(step)}`;
    return { text: label, used };
  }

  if (event === 'trace.start') {
    const description = asString(record.description);
    used.add('description');
    used.add('parentMethod');
    return {
      text: `${method}()${description ? ` — ${description}` : ''}`,
      used,
    };
  }

  if (event === 'trace.end') {
    used.add('durationMs');
    used.add('stepCount');
    used.add('steps');
    return { text: `${method}()`, used };
  }

  if (event === 'trace.error') {
    used.add('step');
    used.add('stepIndex');
    used.add('stepCount');
    used.add('elapsedMs');
    used.add('durationMs');
    const step = asString(record.step);
    return {
      text: `${method}() failed${step ? ` at ${step}` : ''}`,
      used,
    };
  }

  return { text: String(record.message ?? ''), used };
}

interface FormattedMessage {
  text: string;
  used: Set<string>;
  /** Extra line(s) such as SQL or a human-friendly error section. */
  detail?: string;
}

function formatMessage(record: LogRecord): FormattedMessage {
  const event = String(record.event ?? '');
  if (event.startsWith('db.')) {
    const { text, used } = formatDatabaseMessage(record);
    const extras: string[] = [];
    if (asString(record.query)) {
      extras.push(`SQL ${redactText(String(record.query))}`);
    }
    if (asString(record.params)) {
      extras.push(`params ${redactText(String(record.params))}`);
    }
    return {
      text,
      used,
      detail:
        extras.length > 0
          ? extras.map((line) => `      ${line}`).join('\n')
          : undefined,
    };
  }
  if (event.startsWith('http.')) {
    return formatHttpMessage(record);
  }
  if (event.startsWith('external.')) {
    return formatExternalMessage(record);
  }
  if (event.startsWith('trace.')) {
    return formatTraceMessage(record);
  }
  return { text: String(record.message ?? ''), used: new Set<string>() };
}

/**
 * The single writer for every structured log line in the backend.
 *
 * It is deliberately dependency-free (no Nest DI, no external transport) so it
 * can be used from middleware, decorators, the Nest logger adapter and plain
 * utility modules alike. Output goes straight to stdout/stderr, which keeps
 * logging non-blocking with respect to request processing and works with the
 * existing CloudWatch/Grafana/Loki log shippers.
 */
class LogCore {
  private config: LoggingConfig = getLoggingConfig();

  /** Re-read environment variables, e.g. after dotenv/ConfigModule loads. */
  refresh(): LoggingConfig {
    this.config = getLoggingConfig();
    return this.config;
  }

  getConfig(): LoggingConfig {
    return this.config;
  }

  isEnabled(level: LogLevel): boolean {
    return isLevelEnabled(level, this.config.level);
  }

  log(
    level: LogLevel,
    context: string,
    message: unknown,
    meta?: LogMeta,
    error?: unknown,
  ): void {
    if (!this.isEnabled(level)) return;

    const requestContext = getRequestContext();
    const safeMeta = meta ? (redactValue(meta) as LogMeta) : {};

    // Callers must not be able to spoof the core envelope (level, timestamp,
    // service) by passing a field with the same name.
    for (const key of RESERVED_FIELDS) {
      delete safeMeta[key];
    }

    const record: LogRecord = {
      timestamp: new Date().toISOString(),
      level,
      service: this.config.service,
      environment: this.config.environment,
      version: this.config.version,
      context,
      message: redactText(stringifyMessage(message)),
      ...safeMeta,
    };

    if (requestContext) {
      record.requestId = requestContext.requestId;
      record.correlationId = requestContext.correlationId;
      // Do not overwrite an explicit traceId from a trace frame: background
      // work and one-off frames may not share the request context.
      if (!record.traceId) record.traceId = requestContext.correlationId;
      if (requestContext.userId) record.userId = requestContext.userId;
      if (requestContext.role) record.role = requestContext.role;
      if (requestContext.jobId) record.jobId = requestContext.jobId;
      if (requestContext.jobName) record.jobName = requestContext.jobName;
      if (requestContext.attempt !== undefined) {
        record.attempt = requestContext.attempt;
      }
      if (requestContext.startedAt) {
        record.requestDurationMs = Date.now() - requestContext.startedAt;
      }
    }

    if (!record.traceId && record.correlationId) {
      record.traceId = record.correlationId;
    }

    if (
      record.durationMs === undefined &&
      typeof meta?.durationMs === 'number'
    ) {
      record.durationMs = meta.durationMs;
    }

    const serialized = serializeError(error);
    if (serialized) record.error = serialized;

    this.write(record);
  }

  private write(record: LogRecord): void {
    try {
      const line =
        this.config.format === 'json'
          ? JSON.stringify(record)
          : this.pretty(record);

      // `error` and `fatal` go to stderr so platform log routers can split
      // them without parsing JSON.
      const stream =
        record.level === 'error' || record.level === 'fatal'
          ? process.stderr
          : process.stdout;
      stream.write(`${line}\n`);
    } catch (error) {
      // Logging must never take down the request path. Fall back to a minimal
      // line if a record cannot be serialized.
      process.stdout.write(
        `${new Date().toISOString()} ERROR [logger] Failed to write log record: ${
          error instanceof Error ? error.message : String(error)
        }\n`,
      );
    }
  }

  private pretty(record: LogRecord): string {
    const useColor = shouldUseColor();
    const category = categoryOf(record);
    const timestamp = paint(formatTime(record.timestamp), 'gray', useColor);
    const level = paint(
      LEVEL_LABEL[record.level],
      LEVEL_COLOR[record.level],
      useColor,
    );
    const categoryLabel = paint(
      category.padEnd(5),
      CATEGORY_COLOR[category],
      useColor,
    );
    const tagText = formatRequestTag(record, useColor, shouldShowUser(record));
    const tag = tagText ? `${tagText} ` : '';
    const indicator = paint(
      indicatorOf(record),
      indicatorColor(record),
      useColor,
    );

    const formatted = formatMessage(record);
    const message = formatted.text;
    const durationMs = asNumber(record.durationMs);
    const slowThreshold = this.config.slowRequestMs;
    const isSlow =
      record.slow === true ||
      record.event === 'db.query.slow' ||
      (durationMs !== undefined &&
        record.event !== 'trace.step' &&
        durationMs >= slowThreshold);

    // Indent nested trace frames so the call tree is visually scannable.
    const traceDepth = asNumber(record.traceDepth);
    const depthIndent =
      traceDepth !== undefined && traceDepth > 0
        ? paint('  '.repeat(traceDepth), 'gray', useColor)
        : '';

    let duration = '';
    if (record.event === 'trace.step' && durationMs !== undefined) {
      // Align checkpoint timings so a timeline can be scanned vertically.
      const label = message.length > 46 ? message : message.padEnd(46, '.');
      duration = paint(
        ` ${String(durationMs).padStart(7)}ms`,
        isSlow ? 'yellow' : 'gray',
        useColor,
      );
      const extras = formatExtras(record, formatted.used);
      const elapsed = asNumber(record.elapsedMs);
      const suffixParts: string[] = [];
      if (elapsed !== undefined) suffixParts.push(`+${elapsed}ms`);
      if (extras) suffixParts.push(extras);
      return `${timestamp} ${level} ${categoryLabel} ${tag}${indicator} ${depthIndent}${label}${duration}${
        suffixParts.length > 0
          ? paint(`  ${suffixParts.join(' ')}`, 'dim', useColor)
          : ''
      }${formatted.detail ? `\n${formatted.detail}` : ''}`;
    }

    if (durationMs !== undefined) {
      const suffix = isSlow ? ' (slow)' : '';
      const durationColor = isSlow ? 'yellow' : 'gray';
      duration = paint(
        String(record.event ?? '').startsWith('db.')
          ? ` | ${durationMs}ms${suffix}`
          : ` ${durationMs}ms${suffix}`,
        durationColor,
        useColor,
      );
      // Bold slow operations so they jump out when scanning.
      if (isSlow) {
        duration = paint(duration, 'bold', useColor);
      }
    }

    const used = new Set(formatted.used);
    used.add('event');
    const extras = formatExtras(record, used);
    const metadata = formatMetadata(record);
    const contextLabel =
      category === 'SVC' || category === 'NEST' || category === 'AUTH'
        ? paint(`[${record.context}] `, 'cyan', useColor)
        : '';

    const suffix = [
      extras ? paint(extras, 'dim', useColor) : '',
      metadata ? paint(metadata, 'dim', useColor) : '',
    ]
      .filter(Boolean)
      .join(' ');

    const errorText = errorBlock(record, useColor);

    return `${timestamp} ${level} ${categoryLabel} ${tag}${indicator} ${depthIndent}${contextLabel}${message}${duration}${
      suffix ? `  ${suffix}` : ''
    }${formatted.detail ? `\n${formatted.detail}` : ''}${errorText}`;
  }
}

function stringifyMessage(message: unknown): string {
  if (typeof message === 'string') return message;
  if (message instanceof Error) return message.message;
  try {
    return JSON.stringify(redactValue(message));
  } catch {
    return String(message);
  }
}

export const logCore = new LogCore();
