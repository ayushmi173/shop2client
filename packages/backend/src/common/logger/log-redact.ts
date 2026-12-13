/**
 * Redaction helpers for logs.
 *
 * Logs are shipped to CloudWatch/Grafana and may outlive the request, so
 * secrets and personal data must never be written in clear text. Keys are
 * matched case-insensitively and values are masked even when a caller logs a
 * whole DTO by accident.
 */

const SENSITIVE_KEY_PATTERN =
  /\b(pass(word|wd|phrase)?|pwd|secret|token|authorization|authkey|api[-_]?key|access[-_]?key|private[-_]?key|cookie|session|otp|pin|cvv|cvc|card[-_]?number|aadhaar|aadhar|pan[-_]?number|signature|razorpay.*signature|refresh[-_]?token)\b/i;

const EMAIL_PATTERN = /\b([A-Z0-9._%+-]{1,64})@([A-Z0-9.-]+\.[A-Z]{2,})\b/gi;
const BEARER_PATTERN = /\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]{8,}/gi;
const LONG_TOKEN_PATTERN = /\b[A-Za-z0-9_-]{40,}\b/g;
const PHONE_PATTERN = /(?<!\d)(?:\+?91[-\s]?)?([6-9]\d{9})(?!\d)/g;

// `Error.cause` is typed only in the ES2022 library.
function readCause(error: unknown): unknown {
  return (error as Error & { cause?: unknown }).cause;
}

const MAX_STRING_LENGTH = 2_000;
const MAX_DEPTH = 4;
const MAX_ARRAY_ITEMS = 20;

export function isSensitiveKey(key: string): boolean {
  return SENSITIVE_KEY_PATTERN.test(key);
}

export function maskEmail(value: string): string {
  return value.replace(
    EMAIL_PATTERN,
    (_match, local: string, domain: string) => {
      const visible = local.slice(0, 1);
      return `${visible}***@${domain}`;
    },
  );
}

export function maskPhone(value: string): string {
  return value.replace(PHONE_PATTERN, (_match, digits: string) => {
    return `+91******${digits.slice(-4)}`;
  });
}

/** Mask a phone number without assuming it contains a country code. */
export function maskPhoneNumber(phone?: string | null): string | undefined {
  if (!phone) return undefined;
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 4) return '***';
  return `${digits.slice(
    0,
    Math.min(2, digits.length - 4),
  )}******${digits.slice(-4)}`;
}

/** Mask an email address without regex over a larger payload. */
export function maskEmailAddress(email?: string | null): string | undefined {
  if (!email) return undefined;
  const [local, domain] = email.split('@');
  if (!domain) return '***';
  return `${local?.slice(0, 1) ?? '*'}***@${domain}`;
}

function truncate(value: string): string {
  if (value.length <= MAX_STRING_LENGTH) return value;
  return `${value.slice(0, MAX_STRING_LENGTH)}…[truncated ${
    value.length - MAX_STRING_LENGTH
  } chars]`;
}

/** Scrub secrets and personal data from a free-form log message. */
export function redactText(value: string): string {
  return truncate(
    value
      .replace(BEARER_PATTERN, '$1 [REDACTED]')
      .replace(LONG_TOKEN_PATTERN, '[REDACTED_TOKEN]')
      .replace(EMAIL_PATTERN, (_match, local: string, domain: string) => {
        return `${local.slice(0, 1)}***@${domain}`;
      })
      .replace(PHONE_PATTERN, (_match, digits: string) => {
        return `+91******${digits.slice(-4)}`;
      }),
  );
}

function redactError(error: Error, depth: number): Record<string, unknown> {
  const candidate = error as Error & {
    code?: unknown;
    status?: unknown;
    statusCode?: unknown;
  };
  return {
    name: error.name,
    message: redactText(error.message),
    stack: error.stack ? redactText(error.stack) : undefined,
    ...(candidate.code !== undefined ? { code: candidate.code } : {}),
    ...(candidate.status !== undefined ? { status: candidate.status } : {}),
    ...(candidate.statusCode !== undefined
      ? { statusCode: candidate.statusCode }
      : {}),
    cause:
      depth < MAX_DEPTH && readCause(error)
        ? redactValue(readCause(error), depth + 1)
        : undefined,
  };
}

/**
 * Deep-redact arbitrary values before they reach a log line. Handles circular
 * references, Error objects, Dates, Buffers, and very large payloads.
 */
export function redactValue(
  value: unknown,
  depth = 0,
  seen = new WeakSet<object>(),
): unknown {
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') return redactText(value);
  if (
    typeof value === 'number' ||
    typeof value === 'boolean' ||
    typeof value === 'bigint'
  ) {
    return value;
  }
  if (typeof value === 'function') return '[Function]';
  if (value instanceof Date) return value.toISOString();
  if (value instanceof Error) return redactError(value, depth);
  if (Buffer.isBuffer(value)) return `[Buffer ${value.length} bytes]`;

  if (depth >= MAX_DEPTH) return '[MaxDepth]';
  if (Array.isArray(value)) {
    const items = value
      .slice(0, MAX_ARRAY_ITEMS)
      .map((item) => redactValue(item, depth + 1, seen));
    if (value.length > MAX_ARRAY_ITEMS) {
      items.push(`…[${value.length - MAX_ARRAY_ITEMS} more items]`);
    }
    return items;
  }

  if (typeof value === 'object') {
    if (seen.has(value as object)) return '[Circular]';
    seen.add(value as object);
    const result: Record<string, unknown> = {};
    for (const [key, child] of Object.entries(
      value as Record<string, unknown>,
    )) {
      result[key] = isSensitiveKey(key)
        ? '[REDACTED]'
        : redactValue(child, depth + 1, seen);
    }
    return result;
  }

  return String(value);
}

/** Convert an exception into a stable, log-safe shape. */
export function serializeError(
  error: unknown,
  depth = 0,
): Record<string, unknown> | undefined {
  if (!error) return undefined;
  if (error instanceof Error) {
    return redactError(error, depth);
  }
  if (typeof error === 'string') {
    return { name: 'Error', message: redactText(error) };
  }
  if (typeof error === 'object') {
    return redactValue(error, depth) as Record<string, unknown>;
  }
  return { name: 'Error', message: String(error) };
}

/**
 * Prisma's `query` event includes the parameter array as a string. Even the
 * SQL template can contain literals in raw queries, so both sides are scrubbed.
 */
export function sanitizeSql(sql: string): string {
  return truncate(redactText(sql).replace(/\s+/g, ' ').trim());
}
