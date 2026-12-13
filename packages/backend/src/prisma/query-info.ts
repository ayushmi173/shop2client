/**
 * Small, dependency-free SQL classifier for database logs.
 *
 * The logger shows `Notification.count()` by default instead of a long query.
 * Full SQL is only emitted when `DEBUG_SQL=true`, and parameters stay redacted.
 */

export type TransactionOperation =
  | 'BEGIN'
  | 'COMMIT'
  | 'ROLLBACK'
  | 'SAVEPOINT'
  | 'RELEASE';

export interface QueryInfo {
  /** SELECT, INSERT, UPDATE, DELETE or a transaction command. */
  operation: string;
  /** Prisma model/table inferred from the statement. */
  model?: string;
  /** Set for BEGIN/COMMIT/ROLLBACK/SAVEPOINT/RELEASE statements. */
  transaction?: TransactionOperation;
  isTransaction: boolean;
}

const TRANSACTION_PATTERN =
  /^(BEGIN|COMMIT|ROLLBACK|SAVEPOINT|RELEASE(?:\s+SAVEPOINT)?)\b/i;

const MODEL_PATTERNS: Array<{ operation: string; pattern: RegExp }> = [
  {
    operation: 'SELECT',
    pattern:
      /\bFROM\s+(?:"?[A-Za-z0-9_]+"?\.)?"?([A-Za-z0-9_]+)"?/i,
  },
  {
    operation: 'INSERT',
    pattern:
      /\bINTO\s+(?:"?[A-Za-z0-9_]+"?\.)?"?([A-Za-z0-9_]+)"?/i,
  },
  {
    operation: 'UPDATE',
    pattern:
      /^\s*UPDATE\s+(?:"?[A-Za-z0-9_]+"?\.)?"?([A-Za-z0-9_]+)"?/i,
  },
  {
    operation: 'DELETE',
    pattern:
      /\bFROM\s+(?:"?[A-Za-z0-9_]+"?\.)?"?([A-Za-z0-9_]+)"?/i,
  },
];

export function parseQueryInfo(sql: string): QueryInfo {
  const normalized = String(sql ?? '').trim();
  const transactionMatch = TRANSACTION_PATTERN.exec(normalized);
  if (transactionMatch) {
    const raw = transactionMatch[1].toUpperCase();
    const transaction = raw.startsWith('RELEASE')
      ? 'RELEASE'
      : (raw as TransactionOperation);
    return {
      operation: transaction,
      transaction,
      isTransaction: true,
    };
  }

  const operationMatch = /^(SELECT|INSERT|UPDATE|DELETE)\b/i.exec(
    normalized,
  );
  const operation = operationMatch?.[1]?.toUpperCase() ?? 'QUERY';

  for (const candidate of MODEL_PATTERNS) {
    if (candidate.operation !== operation) continue;
    const match = candidate.pattern.exec(normalized);
    if (match?.[1]) {
      return { operation, model: match[1], isTransaction: false };
    }
  }

  return { operation, isTransaction: false };
}
