import {
  isSensitiveKey,
  maskEmailAddress,
  maskPhoneNumber,
  redactText,
  redactValue,
  sanitizeSql,
  serializeError,
} from './log-redact';

describe('log-redact', () => {
  it('flags secret-bearing field names case-insensitively', () => {
    expect(isSensitiveKey('password')).toBe(true);
    expect(isSensitiveKey('Authorization')).toBe(true);
    expect(isSensitiveKey('refreshToken')).toBe(true);
    expect(isSensitiveKey('otp')).toBe(true);
    expect(isSensitiveKey('displayName')).toBe(false);
  });

  it('redacts standalone pin but not substrings like stepIndex/mapping', () => {
    expect(isSensitiveKey('pin')).toBe(true);
    expect(isSensitiveKey('stepIndex')).toBe(false);
    expect(isSensitiveKey('mapping')).toBe(false);
    const value = redactValue({ pin: '1234', stepIndex: 2 }) as Record<
      string,
      any
    >;
    expect(value.pin).toBe('[REDACTED]');
    expect(value.stepIndex).toBe(2);
  });

  it('masks known secrets, emails and phone numbers in objects', () => {
    const value = redactValue({
      password: 'hunter2',
      nested: {
        authorization: 'Bearer abcdefghijklmnop',
        email: 'john.doe@example.com',
        phone: '+919876543210',
      },
    }) as Record<string, any>;

    expect(value.password).toBe('[REDACTED]');
    expect(value.nested.authorization).toBe('[REDACTED]');
    expect(value.nested.email).toBe('j***@example.com');
    expect(value.nested.phone).toBe('+91******3210');
  });

  it('redacts bearer tokens and long tokens in free text', () => {
    const text = redactText(
      'call failed Authorization: Bearer abcdefghijklmnopqrstuvwxyz0123456789',
    );
    expect(text).toContain('[REDACTED]');
    expect(text).not.toContain('abcdefghijklmnopqrstuvwxyz0123456789');
  });

  it('handles circular objects without throwing', () => {
    const circular: Record<string, unknown> = { name: 'root' };
    circular.self = circular;
    const result = redactValue(circular) as Record<string, unknown>;
    expect(result.name).toBe('root');
    expect(result.self).toBe('[Circular]');
  });

  it('preserves the original error stack when serializing', () => {
    const error = new Error('database exploded');
    const serialized = serializeError(error);
    expect(serialized?.name).toBe('Error');
    expect(serialized?.message).toBe('database exploded');
    expect(String(serialized?.stack)).toContain('database exploded');
  });

  it('keeps the original cause chain', () => {
    const cause = new Error('connection refused');
    const error = Object.assign(new Error('query failed'), { cause });
    const serialized = serializeError(error) as Record<string, any>;
    expect(serialized.cause.name).toBe('Error');
    expect(serialized.cause.message).toBe('connection refused');
  });

  it('collapses SQL whitespace', () => {
    expect(sanitizeSql('SELECT  *\n  FROM   "User"\nWHERE id = $1')).toBe(
      'SELECT * FROM "User" WHERE id = $1',
    );
  });

  it('masks standalone phones and emails', () => {
    expect(maskPhoneNumber('+919876543210')).toBe('91******3210');
    expect(maskEmailAddress('jane@example.com')).toBe('j***@example.com');
  });
});
