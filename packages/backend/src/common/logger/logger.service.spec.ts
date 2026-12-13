import { LoggerService } from './logger.service';
import { logCore } from './log-core';
import { runWithRequestContext } from '../context/request-context';

function captureOutput() {
  const stdout = jest
    .spyOn(process.stdout, 'write')
    .mockImplementation(() => true as never);
  const stderr = jest
    .spyOn(process.stderr, 'write')
    .mockImplementation(() => true as never);
  return { stdout, stderr };
}

function parseLine(
  spy: jest.SpyInstance,
  index = 0,
): Record<string, any> {
  const call = spy.mock.calls[index]?.[0];
  return JSON.parse(String(call));
}

describe('LoggerService', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env.LOG_LEVEL = 'debug';
    process.env.LOG_FORMAT = 'json';
    process.env.ENVIRONMENT = 'test';
    process.env.SERVICE_NAME = 'test-api';
    process.env.APP_VERSION = '9.9.9';
    logCore.refresh();
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    logCore.refresh();
    jest.restoreAllMocks();
  });

  it('writes one structured JSON record with base fields', () => {
    const { stdout } = captureOutput();
    const logger = new LoggerService();

    logger.log('hello world');

    const record = parseLine(stdout);
    expect(record.level).toBe('info');
    expect(record.message).toBe('hello world');
    expect(record.service).toBe('test-api');
    expect(record.version).toBe('9.9.9');
    expect(record.environment).toBe('test');
    expect(record.timestamp).toBeTruthy();
    expect(record.context).toBe('Nest');
  });

  it('reads request and correlation ids from AsyncLocalStorage', () => {
    const { stdout } = captureOutput();
    const logger = new LoggerService();

    runWithRequestContext(
      {
        requestId: 'req-7',
        correlationId: 'corr-7',
        method: 'GET',
        path: '/api/test',
        userId: 'user-7',
        role: 'USER',
        depth: 0,
      },
      () => logger.info('inside request'),
    );

    const record = parseLine(stdout);
    expect(record.requestId).toBe('req-7');
    expect(record.correlationId).toBe('corr-7');
    expect(record.userId).toBe('user-7');
    expect(record.role).toBe('USER');
  });

  it('redacts metadata before writing it', () => {
    const { stdout } = captureOutput();
    const logger = new LoggerService();

    logger.info('login', {
      password: 'super-secret',
      email: 'jane@example.com',
      phone: '+919876543210',
    });

    const raw = String(stdout.mock.calls[0][0]);
    const record = JSON.parse(raw);
    expect(record.password).toBe('[REDACTED]');
    expect(record.email).toBe('j***@example.com');
    expect(record.phone).toBe('+91******3210');
    expect(raw).not.toContain('super-secret');
  });

  it('keeps the original stack trace on errors and writes to stderr', () => {
    const { stderr } = captureOutput();
    const logger = new LoggerService();
    const error = new Error('boom');

    logger.error('handler failed', error.stack, 'TestContext');

    const record = parseLine(stderr);
    expect(record.level).toBe('error');
    expect(record.context).toBe('TestContext');
    expect(record.error.name).toBe('Error');
    expect(record.error.message).toBe('boom');
    expect(record.error.stack).toContain('Error: boom');
  });

  it('respects the configured level', () => {
    process.env.LOG_LEVEL = 'error';
    logCore.refresh();
    const { stdout } = captureOutput();
    const logger = new LoggerService();

    logger.debug('should not appear');
    logger.info('should not appear');

    expect(stdout).not.toHaveBeenCalled();
  });

  it('attaches object parameters as metadata', () => {
    const { stdout } = captureOutput();
    const logger = new LoggerService();

    logger.log('with meta', { jobId: 'job-1' });

    const record = parseLine(stdout);
    expect(record.jobId).toBe('job-1');
  });

  it('colorizes pretty output only when colour is enabled', () => {
    process.env.LOG_FORMAT = 'pretty';
    process.env.FORCE_COLOR = '1';
    logCore.refresh();
    const { stdout } = captureOutput();
    const logger = new LoggerService();

    logger.info('colorful');

    const line = String(stdout.mock.calls[0][0]);
    expect(line).toContain('\u001b[32m'); // green INFO
    expect(line).toContain('\u001b[36m'); // cyan context
    expect(line).toContain('\u001b[0m'); // reset
  });

  it('leaves pretty output plain when colour is disabled', () => {
    process.env.LOG_FORMAT = 'pretty';
    process.env.NO_COLOR = '1';
    delete process.env.FORCE_COLOR;
    logCore.refresh();
    const { stdout } = captureOutput();
    const logger = new LoggerService();

    logger.info('plain');

    const line = String(stdout.mock.calls[0][0]);
    expect(line).not.toContain('\u001b[');
  });
});
