# Backend Logging & Observability

Production-grade, structured logging for the NestJS API. Every request, database
query, background job and outbound integration emits one JSON record (or a
readable line in development) with a shared request/correlation id.

## Quick start

Nothing is required in development: logs are human-readable and include request
ids. For staging/production, JSON is the default and every line can be shipped
to CloudWatch, Grafana/Loki or any stdout collector.

```bash
# Development
LOG_LEVEL=debug
LOG_FORMAT=pretty

# Staging / production
LOG_LEVEL=info
LOG_FORMAT=json
SERVICE_NAME=mistripe-api
APP_VERSION=1.2.3
SLOW_REQUEST_MS=1000
PRISMA_SLOW_QUERY_MS=200
PRISMA_LOG_QUERIES=false
PRISMA_LOG_QUERY_PARAMS=false
LOG_HTTP_REQUESTS=true
```

`LOG_LEVEL` defaults to `debug` in development, `warn` in tests and `info` in
staging/production. All values can be overridden without a deploy.

## Record shape

```json
{
  "timestamp": "2026-12-13T10:00:00.000Z",
  "level": "error",
  "service": "mistripe-api",
  "environment": "production",
  "version": "1.2.3",
  "context": "ServiceRequestsService",
  "message": "Request failed",
  "requestId": "7f1c…",
  "correlationId": "checkout-42",
  "userId": "usr_123",
  "role": "WORKER",
  "durationMs": 812.4,
  "event": "http.request.error",
  "status": 500,
  "error": {
    "name": "PrismaClientKnownRequestError",
    "message": "Unique constraint failed",
    "stack": "…",
    "cause": { "message": "…" }
  }
}
```

Fields are stable, so dashboards and alerts can filter on `level`, `event`,
`context`, `status`, `durationMs`, `correlationId` and `jobName`.

## Correlation ids

`RequestContextMiddleware` accepts or generates two ids and echoes both:

| Header             | Meaning                                                       |
| ------------------ | ------------------------------------------------------------- |
| `X-Request-Id`     | Unique per HTTP call                                          |
| `X-Correlation-Id` | Groups retries, webhooks and queue jobs into one workflow     |

Both are stored with `AsyncLocalStorage`, so every nested service, Prisma query
and outbound call sees them. Queue jobs copy the correlation id into their
payload; the processor restores it with `runWithBackgroundContext`.

## What gets logged

| Area            | Records                                                                 |
| --------------- | ----------------------------------------------------------------------- |
| HTTP            | request start, completion (status, duration), slow request, error status |
| Exceptions      | status, code, stack, cause, request context (full stack in dev only)    |
| Prisma          | slow queries, optional debug queries, connection retries, warnings      |
| Background jobs | start, success/failure, duration, attempt/retry, job id and name        |
| External APIs   | provider, host, status, latency, failures and timeouts                  |
| Service methods | `@Trace()` start/end with duration, nested as a call tree               |
| Health          | `/api/v1/health` dependency checks                                      |
| Diagnostics     | `/api/v1/diagnostics` runtime/logging config, **no secrets**            |

Failed requests are logged exactly once by `GlobalExceptionFilter`. The HTTP
interceptor never logs them again, so stacks do not duplicate.

## Sensitive data

Logging redacts before writing:

- keys matching `password`, `token`, `authorization`, `apiKey`, `cookie`,
  `session`, `otp`, `pin`, `cvv`, `aadhaar`, `signature`, `refreshToken`, …
- bearer/basic tokens and long opaque tokens in free text
- email addresses and Indian phone numbers
- deep objects (depth/array/length limits) and circular references

OTP values, message bodies, passwords and request bodies are never logged.
Use `maskPhoneNumber` / `maskEmailAddress` when a support log needs a partial
identifier.

## Using the logger

```ts
import { createLogger } from '../common/logger/app-logger';

private readonly logger = createLogger(MyService.name);

this.logger.info('Job assigned', { requestId, workerId, durationMs });
this.logger.warn('Provider slow', { provider: 'msg91', durationMs });
this.logger.error('Payment failed', error, { orderId });
this.logger.debug('Cache miss', { key });
```

Add `@Trace('Short description')` to service methods that are expensive or
important. Arguments and return values are never logged. Use
`startTimer()` for ad-hoc timing and include `durationMs`.

## Debugging a production incident

1. **Find the request.** Search `requestId` or `correlationId` from the client
   error report / `X-Request-Id` response header.
2. **Follow the flow.** Every line for that request shares the same id. Queue
   jobs use `jobId` and the same `correlationId`.
3. **Find the failure.** Filter `level:error` and read `error.name`,
   `error.message`, `error.stack`, `error.cause`, `code` and `status`.
4. **Find slowness.** Filter `event:"http.request.complete"` and sort by
   `durationMs`, or `event:"db.query.slow"` for queries.
5. **Check retries.** `event:"job.errored"` includes `attempt`, `maxAttempts`
   and `willRetry`.

### CloudWatch Logs Insights

```sql
fields @timestamp, level, context, message, requestId, correlationId, durationMs
| filter correlationId = "checkout-42"
| sort @timestamp asc
```

```sql
fields @timestamp, context, message, durationMs, status, path
| filter event = "http.request.complete" and durationMs > 1000
| sort durationMs desc
| limit 50
```

### Grafana / Loki

```logql
{service="mistripe-api"} | json | level="error"
```

```logql
{service="mistripe-api"} | json | event="db.query.slow" | line_format "{{.durationMs}}ms {{.query}}"
```

## Tests

```bash
yarn workspace @mistripe/backend test --runInBand
```

Covered: redaction, correlation propagation, logger levels/format, request
interceptor, exception classification and production error masking.

## Design notes

- Output is a single `stdout.write`/`stderr.write` per record; logging never
  awaits I/O and cannot block a request.
- The logger is dependency-free (`logCore`) with a DI-friendly `LoggerService`
  façade, so middleware, decorators, Prisma and plain utilities can all use it.
- Nest's own framework logs are routed through the same adapter in `main.ts`.
- Adding a field to a log is non-breaking; changing field names is a dashboard
  contract change.
