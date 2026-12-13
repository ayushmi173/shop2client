import { logCore } from './log-core';

function captureOutput() {
  const stdout = jest
    .spyOn(process.stdout, 'write')
    .mockImplementation(() => true as never);
  const stderr = jest
    .spyOn(process.stderr, 'write')
    .mockImplementation(() => true as never);
  return { stdout, stderr };
}

function lines(spy: jest.SpyInstance): string[] {
  return spy.mock.calls.map((call) => String(call[0]));
}

describe('log-core formatting', () => {
  const originalEnv = { ...process.env };

  function usePretty(): void {
    process.env.LOG_LEVEL = 'debug';
    process.env.LOG_FORMAT = 'pretty';
    process.env.ENVIRONMENT = 'test';
    process.env.NO_COLOR = '1';
    delete process.env.FORCE_COLOR;
    logCore.refresh();
  }

  beforeEach(usePretty);

  afterEach(() => {
    process.env = { ...originalEnv };
    logCore.refresh();
    jest.restoreAllMocks();
  });

  it('renders an HTTP start line with method, path and ▶', () => {
    const { stdout } = captureOutput();

    logCore.log('info', 'HTTP', 'Request started', {
      event: 'http.request.start',
      method: 'GET',
      path: '/api/v1/workers',
      requestId: 'req-123456789',
    });

    const line = lines(stdout)[0];
    expect(line).toContain('INFO');
    expect(line).toContain('▶');
    expect(line).toContain('GET /api/v1/workers');
    expect(line).not.toContain('event=');
  });

  it('renders HTTP completion with the status and duration', () => {
    const { stdout } = captureOutput();

    logCore.log('info', 'HTTP', 'Request completed', {
      event: 'http.request.complete',
      method: 'POST',
      path: '/api/v1/bookings',
      status: 201,
      durationMs: 42.5,
    });

    const line = lines(stdout)[0];
    expect(line).toContain('✓');
    expect(line).toContain('POST /api/v1/bookings → 201');
    expect(line).toContain('42.5ms');
  });

  it('shows the Prisma model and operation without SQL by default', () => {
    const { stdout } = captureOutput();

    logCore.log('debug', 'PrismaService', 'Database query', {
      event: 'db.query',
      model: 'Notification',
      operation: 'SELECT',
      durationMs: 1.24,
    });

    const line = lines(stdout)[0];
    expect(line).toContain('DB');
    expect(line).toContain('Notification.SELECT()');
    expect(line).toContain('| 1.24ms');
    expect(line).not.toContain('SELECT * FROM');
  });

  it('shows sanitized SQL on a second line when supplied', () => {
    const { stdout } = captureOutput();

    logCore.log('debug', 'PrismaService', 'Database query', {
      event: 'db.query',
      model: 'User',
      operation: 'SELECT',
      durationMs: 0.8,
      query: 'SELECT * FROM "User" WHERE "phone" = $1',
    });

    const output = lines(stdout)[0];
    expect(output.split('\n').filter(Boolean)).toHaveLength(2);
    expect(output).toContain('SQL SELECT * FROM "User" WHERE "phone" = $1');
  });

  it('highlights slow queries', () => {
    const { stdout } = captureOutput();

    logCore.log('warn', 'PrismaService', 'Slow database query', {
      event: 'db.query.slow',
      model: 'ServiceRequest',
      operation: 'SELECT',
      durationMs: 812,
      thresholdMs: 200,
      slow: true,
    });

    const line = lines(stdout)[0];
    expect(line).toContain('⚠');
    expect(line).toContain('ServiceRequest.SELECT()');
    expect(line).toContain('(slow)');
  });

  it('renders external provider calls with status and host', () => {
    const { stdout } = captureOutput();

    logCore.log('debug', 'RazorpayService', 'Completed', {
      event: 'external.request',
      provider: 'razorpay',
      operation: 'orders.create',
      method: 'POST',
      host: 'api.razorpay.com',
      status: 200,
      durationMs: 180,
    });

    const line = lines(stdout)[0];
    expect(line).toContain('EXT');
    expect(line).toContain('razorpay orders.create → 200');
    expect(line).toContain('host=api.razorpay.com');
  });

  it('aligns numbered trace checkpoints', () => {
    const { stdout } = captureOutput();

    logCore.log('debug', 'BookingService', 'Step 1: Load customer', {
      event: 'trace.step',
      step: 'load_customer',
      stepIndex: 1,
      durationMs: 12.5,
      elapsedMs: 12.5,
    });

    const line = lines(stdout)[0];
    expect(line).toContain('SVC');
    expect(line).toContain('1. Load customer');
    expect(line).toContain('12.5ms');
    expect(line).toContain('+12.5ms');
  });

  it('indents nested trace frames by traceDepth', () => {
    const { stdout } = captureOutput();

    logCore.log('debug', 'Service', 'Step 2: Nested call', {
      event: 'trace.step',
      step: 'nested_call',
      stepIndex: 2,
      durationMs: 5,
      elapsedMs: 10,
      traceDepth: 2,
    });

    const line = lines(stdout)[0];
    expect(line).toContain('    2. Nested call');
  });

  it('renders slow operations with bold color when colour is enabled', () => {
    process.env.FORCE_COLOR = '1';
    logCore.refresh();
    const { stdout } = captureOutput();

    logCore.log('warn', 'PrismaService', 'Slow database query', {
      event: 'db.query.slow',
      model: 'ServiceRequest',
      operation: 'SELECT',
      durationMs: 812,
      thresholdMs: 200,
      slow: true,
    });

    const line = lines(stdout)[0];
    expect(line).toContain('\u001b[1m'); // bold
    expect(line).toContain('(slow)');
    delete process.env.FORCE_COLOR;
    logCore.refresh();
  });

  it('renders a premium error section with context and stack', () => {
    const { stderr } = captureOutput();
    const error = new Error('Unique constraint failed');

    logCore.log(
      'error',
      'BookingService',
      'Booking failed',
      {
        event: 'trace.error',
        serviceMethod: 'BookingService.create',
        step: 'persist_booking',
        stepIndex: 3,
        requestId: 'req-1',
        traceId: 'corr-1',
        role: 'WORKER',
        durationMs: 87.5,
        code: 'P2002',
      },
      error,
    );

    const output = lines(stderr)[0];
    expect(output).toContain('┌─ Error');
    expect(output).toContain('Name:');
    expect(output).toContain('Error (P2002)');
    expect(output).toContain('Message:');
    expect(output).toContain('Unique constraint failed');
    expect(output).toContain('Service:');
    expect(output).toContain('BookingService.create');
    expect(output).toContain('Last step:');
    expect(output).toContain('persist_booking (#3)');
    expect(output).toContain('Stack:');
    expect(output).toContain('└');
  });

  it('keeps JSON output pure and structured', () => {
    process.env.LOG_FORMAT = 'json';
    logCore.refresh();
    const { stdout } = captureOutput();

    logCore.log('info', 'HTTP', 'Request completed', {
      event: 'http.request.complete',
      method: 'GET',
      path: '/api/v1/health',
      status: 200,
      durationMs: 3,
      requestId: 'req-1',
      correlationId: 'corr-1',
    });

    const raw = lines(stdout)[0];
    expect(raw).not.toContain('\u001b[');
    const record = JSON.parse(raw);
    expect(record).toMatchObject({
      level: 'info',
      context: 'HTTP',
      event: 'http.request.complete',
      status: 200,
      durationMs: 3,
      requestId: 'req-1',
      correlationId: 'corr-1',
      traceId: 'corr-1',
    });
    expect(record.timestamp).toBeTruthy();
  });

  it('never lets metadata spoof the log envelope', () => {
    process.env.LOG_FORMAT = 'json';
    logCore.refresh();
    const { stdout } = captureOutput();

    logCore.log('info', 'RealContext', 'real message', {
      level: 'fatal',
      context: 'Spoofed',
      message: 'spoofed',
      timestamp: 'not-a-timestamp',
    });

    const record = JSON.parse(lines(stdout)[0]);
    expect(record.level).toBe('info');
    expect(record.context).toBe('RealContext');
    expect(record.message).toBe('real message');
    expect(record.timestamp).not.toBe('not-a-timestamp');
  });
});
