import { z } from 'zod';

/**
 * Single list of all environment variable names used by the backend.
 * Use these constants instead of writing the variable name as a string.
 */
export const ENV = {
  NODE_ENV: 'NODE_ENV',
  BACKEND_PORT: 'BACKEND_PORT',
  BACKEND_URL: 'BACKEND_URL',
  FRONTEND_URL: 'FRONTEND_URL',
  SWAGGER_ACCESS_KEY: 'SWAGGER_ACCESS_KEY',

  DATABASE_URL: 'DATABASE_URL',

  REDIS_URL: 'REDIS_URL',
  REDIS_HOST: 'REDIS_HOST',
  REDIS_PORT: 'REDIS_PORT',
  REDIS_PASSWORD: 'REDIS_PASSWORD',
  REDIS_DB: 'REDIS_DB',
  REDIS_TLS: 'REDIS_TLS',
  BULLMQ_REDIS_URL: 'BULLMQ_REDIS_URL',
  BULLMQ_REDIS_HOST: 'BULLMQ_REDIS_HOST',
  BULLMQ_REDIS_PORT: 'BULLMQ_REDIS_PORT',
  BULLMQ_REDIS_PASSWORD: 'BULLMQ_REDIS_PASSWORD',
  BULLMQ_REDIS_TLS: 'BULLMQ_REDIS_TLS',

  JWT_SECRET_KEY: 'JWT_SECRET_KEY',
  JWT_ACCESS_TOKEN_EXPIRY: 'JWT_ACCESS_TOKEN_EXPIRY',
  JWT_REFRESH_TOKEN_EXPIRY: 'JWT_REFRESH_TOKEN_EXPIRY',
  PASSWORD_ENCRYPTION_KEY: 'PASSWORD_ENCRYPTION_KEY',
  TRACKING_SECRET: 'TRACKING_SECRET',

  OTP_EXPIRY_MINUTES: 'OTP_EXPIRY_MINUTES',
  OTP_MAX_ATTEMPTS: 'OTP_MAX_ATTEMPTS',
  ALLOW_MOCK_NOTIFICATIONS: 'ALLOW_MOCK_NOTIFICATIONS',

  GOOGLE_CLIENT_ID: 'GOOGLE_CLIENT_ID',
  GOOGLE_CLIENT_SECRET: 'GOOGLE_CLIENT_SECRET',
  GOOGLE_CALLBACK_URL: 'GOOGLE_CALLBACK_URL',
  FACEBOOK_APP_ID: 'FACEBOOK_APP_ID',
  FACEBOOK_APP_SECRET: 'FACEBOOK_APP_SECRET',
  FACEBOOK_CALLBACK_URL: 'FACEBOOK_CALLBACK_URL',
  FACEBOOK_GRAPH_VERSION: 'FACEBOOK_GRAPH_VERSION',
  OAUTH_ALLOWED_ORIGINS: 'OAUTH_ALLOWED_ORIGINS',

  RAZORPAY_KEY_ID: 'RAZORPAY_KEY_ID',
  RAZORPAY_KEY_SECRET: 'RAZORPAY_KEY_SECRET',
  RAZORPAY_WEBHOOK_SECRET: 'RAZORPAY_WEBHOOK_SECRET',
  RAZORPAY_ROUTE_ACCOUNT_ID: 'RAZORPAY_ROUTE_ACCOUNT_ID',

  SMS_PROVIDER: 'SMS_PROVIDER',
  VOICE_PROVIDER: 'VOICE_PROVIDER',
  MSG91_AUTHKEY: 'MSG91_AUTHKEY',
  MSG91_SENDER_ID: 'MSG91_SENDER_ID',
  TWILIO_ACCOUNT_SID: 'TWILIO_ACCOUNT_SID',
  TWILIO_AUTH_TOKEN: 'TWILIO_AUTH_TOKEN',
  TWILIO_PHONE_NUMBER: 'TWILIO_PHONE_NUMBER',
  WHATSAPP_ACCESS_TOKEN: 'WHATSAPP_ACCESS_TOKEN',
  WHATSAPP_PHONE_NUMBER_ID: 'WHATSAPP_PHONE_NUMBER_ID',
  WHATSAPP_TEMPLATE_OTP: 'WHATSAPP_TEMPLATE_OTP',
  WHATSAPP_TEMPLATE_BOOKING_REQUEST: 'WHATSAPP_TEMPLATE_BOOKING_REQUEST',
  EXOTEL_ACCOUNT_SID: 'EXOTEL_ACCOUNT_SID',
  EXOTEL_API_KEY: 'EXOTEL_API_KEY',
  EXOTEL_API_SECRET: 'EXOTEL_API_SECRET',
  EXOTEL_SENDER_ID: 'EXOTEL_SENDER_ID',
  EXOTEL_SMS_TEMPLATE_ID: 'EXOTEL_SMS_TEMPLATE_ID',
  EXOTEL_DLT_ENTITY_ID: 'EXOTEL_DLT_ENTITY_ID',
  EXOTEL_VIRTUAL_NUMBER: 'EXOTEL_VIRTUAL_NUMBER',
  EXOTEL_FLOW_URL: 'EXOTEL_FLOW_URL',
  EXOTEL_APP_ID: 'EXOTEL_APP_ID',
  EXOTEL_WEBHOOK_SECRET: 'EXOTEL_WEBHOOK_SECRET',
  VOICE_CALL_MAX_ATTEMPTS: 'VOICE_CALL_MAX_ATTEMPTS',
  VOICE_CALL_RETRY_DELAY_MINUTES: 'VOICE_CALL_RETRY_DELAY_MINUTES',
  VOICE_CALL_START_HOUR: 'VOICE_CALL_START_HOUR',
  VOICE_CALL_END_HOUR: 'VOICE_CALL_END_HOUR',
  BOOKING_CALL_AFTER_MINUTES: 'BOOKING_CALL_AFTER_MINUTES',
  BOOKING_RESPONSE_DEADLINE_MINUTES: 'BOOKING_RESPONSE_DEADLINE_MINUTES',
  EXPO_ACCESS_TOKEN: 'EXPO_ACCESS_TOKEN',

  AI_PROVIDER: 'AI_PROVIDER',
  AI_OLLAMA_URL: 'AI_OLLAMA_URL',
  AI_OLLAMA_MODEL: 'AI_OLLAMA_MODEL',
  AI_TIMEOUT_MS: 'AI_TIMEOUT_MS',
  OPENAI_API_KEY: 'OPENAI_API_KEY',
  OPENAI_MODEL: 'OPENAI_MODEL',
  OPENAI_TRANSCRIBE_MODEL: 'OPENAI_TRANSCRIBE_MODEL',
  GROQ_API_KEY: 'GROQ_API_KEY',
  GROQ_MODEL: 'GROQ_MODEL',
  GROQ_TRANSCRIBE_MODEL: 'GROQ_TRANSCRIBE_MODEL',

  RECURRING_JOBS_ENABLED: 'RECURRING_JOBS_ENABLED',
  RECURRING_TICK_MS: 'RECURRING_TICK_MS',

  MAX_FILE_SIZE: 'MAX_FILE_SIZE',

  LOG_LEVEL: 'LOG_LEVEL',
  LOG_FORMAT: 'LOG_FORMAT',
  SERVICE_NAME: 'SERVICE_NAME',
  APP_VERSION: 'APP_VERSION',
  SLOW_REQUEST_MS: 'SLOW_REQUEST_MS',
  PRISMA_SLOW_QUERY_MS: 'PRISMA_SLOW_QUERY_MS',
  PRISMA_LOG_QUERIES: 'PRISMA_LOG_QUERIES',
  PRISMA_LOG_QUERY_PARAMS: 'PRISMA_LOG_QUERY_PARAMS',
  DEBUG_SQL: 'DEBUG_SQL',
  SLOW_EXTERNAL_MS: 'SLOW_EXTERNAL_MS',
  LOG_TRACE_ARGS: 'LOG_TRACE_ARGS',
  LOG_TRACE_RESULTS: 'LOG_TRACE_RESULTS',
  LOG_HTTP_REQUESTS: 'LOG_HTTP_REQUESTS',


} as const;

export type EnvKey = (typeof ENV)[keyof typeof ENV];

/** Every declared environment variable, in declaration order. */
export const ENV_KEYS = Object.values(ENV) as EnvKey[];

const emptyToUndefined = (value: unknown) =>
  typeof value === 'string' && value.trim() === '' ? undefined : value;

const optionalString = z.preprocess(emptyToUndefined, z.string().optional());
const requiredString = z
  .string({ required_error: 'is required' })
  .trim()
  .min(1, 'must not be empty');
const optionalUrl = z.preprocess(emptyToUndefined, z.string().url().optional());
const optionalNumber = z.preprocess(
  emptyToUndefined,
  z.string().regex(/^\d+$/, 'must be a number').optional(),
);
const optionalBoolean = z.preprocess(
  emptyToUndefined,
  z.enum(['true', 'false', '1', '0', 'yes', 'no', 'on', 'off']).optional(),
);
const optionalEnum = <T extends [string, ...string[]]>(values: T) =>
  z.preprocess(emptyToUndefined, z.enum(values).optional());

/**
 * Rules for every environment variable. Empty values are treated as unset.
 */
const envObject = z
  .object({
    [ENV.NODE_ENV]: optionalEnum([
      'development',
      'test',
      'production',
      'staging',
    ]),
    [ENV.BACKEND_PORT]: optionalNumber,
    [ENV.BACKEND_URL]: optionalUrl,
    [ENV.FRONTEND_URL]: optionalUrl,
    [ENV.SWAGGER_ACCESS_KEY]: optionalString,

    [ENV.DATABASE_URL]: requiredString,

    [ENV.REDIS_URL]: optionalUrl,
    [ENV.REDIS_HOST]: optionalString,
    [ENV.REDIS_PORT]: optionalNumber,
    [ENV.REDIS_PASSWORD]: optionalString,
    [ENV.REDIS_DB]: optionalNumber,
    [ENV.REDIS_TLS]: optionalBoolean,
    [ENV.BULLMQ_REDIS_URL]: optionalUrl,
    [ENV.BULLMQ_REDIS_HOST]: optionalString,
    [ENV.BULLMQ_REDIS_PORT]: optionalNumber,
    [ENV.BULLMQ_REDIS_PASSWORD]: optionalString,
    [ENV.BULLMQ_REDIS_TLS]: optionalBoolean,

    [ENV.JWT_SECRET_KEY]: optionalString,
    [ENV.JWT_ACCESS_TOKEN_EXPIRY]: optionalString,
    [ENV.JWT_REFRESH_TOKEN_EXPIRY]: optionalString,
    [ENV.PASSWORD_ENCRYPTION_KEY]: optionalString,
    [ENV.TRACKING_SECRET]: optionalString,

    [ENV.OTP_EXPIRY_MINUTES]: optionalNumber,
    [ENV.OTP_MAX_ATTEMPTS]: optionalNumber,
    [ENV.ALLOW_MOCK_NOTIFICATIONS]: optionalBoolean,

    [ENV.GOOGLE_CLIENT_ID]: optionalString,
    [ENV.GOOGLE_CLIENT_SECRET]: optionalString,
    [ENV.GOOGLE_CALLBACK_URL]: optionalUrl,
    [ENV.FACEBOOK_APP_ID]: optionalString,
    [ENV.FACEBOOK_APP_SECRET]: optionalString,
    [ENV.FACEBOOK_CALLBACK_URL]: optionalUrl,
    [ENV.FACEBOOK_GRAPH_VERSION]: optionalString,
    [ENV.OAUTH_ALLOWED_ORIGINS]: optionalString,

    [ENV.RAZORPAY_KEY_ID]: optionalString,
    [ENV.RAZORPAY_KEY_SECRET]: optionalString,
    [ENV.RAZORPAY_WEBHOOK_SECRET]: optionalString,
    [ENV.RAZORPAY_ROUTE_ACCOUNT_ID]: optionalString,

    [ENV.SMS_PROVIDER]: optionalEnum(['mock', 'msg91', 'twilio', 'exotel']),
    [ENV.VOICE_PROVIDER]: optionalEnum(['disabled', 'twilio', 'exotel', 'mock']),
    [ENV.EXOTEL_ACCOUNT_SID]: optionalString,
    [ENV.EXOTEL_API_KEY]: optionalString,
    [ENV.EXOTEL_API_SECRET]: optionalString,
    [ENV.EXOTEL_SENDER_ID]: optionalString,
    [ENV.EXOTEL_SMS_TEMPLATE_ID]: optionalString,
    [ENV.EXOTEL_DLT_ENTITY_ID]: optionalString,
    [ENV.EXOTEL_VIRTUAL_NUMBER]: optionalString,
    [ENV.EXOTEL_FLOW_URL]: optionalString,
    [ENV.EXOTEL_APP_ID]: optionalString,
    [ENV.EXOTEL_WEBHOOK_SECRET]: optionalString,
    [ENV.VOICE_CALL_MAX_ATTEMPTS]: optionalNumber,
    [ENV.VOICE_CALL_RETRY_DELAY_MINUTES]: optionalNumber,
    [ENV.VOICE_CALL_START_HOUR]: optionalNumber,
    [ENV.VOICE_CALL_END_HOUR]: optionalNumber,
    [ENV.MSG91_AUTHKEY]: optionalString,
    [ENV.MSG91_SENDER_ID]: optionalString,
    [ENV.TWILIO_ACCOUNT_SID]: optionalString,
    [ENV.TWILIO_AUTH_TOKEN]: optionalString,
    [ENV.TWILIO_PHONE_NUMBER]: optionalString,
    [ENV.WHATSAPP_ACCESS_TOKEN]: optionalString,
    [ENV.WHATSAPP_PHONE_NUMBER_ID]: optionalString,
    [ENV.WHATSAPP_TEMPLATE_OTP]: optionalString,
    [ENV.WHATSAPP_TEMPLATE_BOOKING_REQUEST]: optionalString,
    [ENV.BOOKING_CALL_AFTER_MINUTES]: optionalNumber,
    [ENV.BOOKING_RESPONSE_DEADLINE_MINUTES]: optionalNumber,
    [ENV.EXPO_ACCESS_TOKEN]: optionalString,

    [ENV.AI_PROVIDER]: optionalEnum(['rules', 'ollama']),
    [ENV.AI_OLLAMA_URL]: optionalUrl,
    [ENV.AI_OLLAMA_MODEL]: optionalString,
    [ENV.AI_TIMEOUT_MS]: optionalNumber,
    [ENV.OPENAI_API_KEY]: optionalString,
    [ENV.OPENAI_MODEL]: optionalString,
    [ENV.OPENAI_TRANSCRIBE_MODEL]: optionalString,
    [ENV.GROQ_API_KEY]: optionalString,
    [ENV.GROQ_MODEL]: optionalString,
    [ENV.GROQ_TRANSCRIBE_MODEL]: optionalString,

    [ENV.RECURRING_JOBS_ENABLED]: optionalBoolean,
    [ENV.RECURRING_TICK_MS]: optionalNumber,

    [ENV.MAX_FILE_SIZE]: optionalNumber,

    [ENV.LOG_LEVEL]: optionalEnum(['debug', 'info', 'warn', 'error', 'fatal']),
    [ENV.LOG_FORMAT]: optionalEnum(['json', 'pretty']),
    [ENV.SERVICE_NAME]: optionalString,
    [ENV.APP_VERSION]: optionalString,
    [ENV.SLOW_REQUEST_MS]: optionalNumber,
    [ENV.PRISMA_SLOW_QUERY_MS]: optionalNumber,
    [ENV.PRISMA_LOG_QUERIES]: optionalBoolean,
    [ENV.PRISMA_LOG_QUERY_PARAMS]: optionalBoolean,
    [ENV.DEBUG_SQL]: optionalBoolean,
    [ENV.SLOW_EXTERNAL_MS]: optionalNumber,
    [ENV.LOG_TRACE_ARGS]: optionalBoolean,
    [ENV.LOG_TRACE_RESULTS]: optionalBoolean,
    [ENV.LOG_HTTP_REQUESTS]: optionalBoolean,


  })
  .passthrough();

/**
 * Cross-field rules that cannot be expressed per variable. Exported so tests
 * and startup both use the exact same schema.
 */
export const envSchema = envObject.superRefine((env, ctx) => {
  if (
    env[ENV.NODE_ENV] === 'production' &&
    !env[ENV.PASSWORD_ENCRYPTION_KEY] &&
    !env[ENV.JWT_SECRET_KEY]
  ) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: [ENV.JWT_SECRET_KEY],
      message:
        'PASSWORD_ENCRYPTION_KEY or JWT_SECRET_KEY must be set in production',
    });
  }
});

/** Declared variables covered by the schema, used to detect drift in tests. */
export const ENV_SCHEMA_KEYS = Object.keys(envObject.shape) as EnvKey[];

/**
 * Validates the loaded env. Returns the input unchanged so existing code keeps
 * reading the original string values.
 */
export function validateEnv(
  config: Record<string, unknown>,
): Record<string, unknown> {
  const result = envSchema.safeParse(config);
  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `- ${issue.path.join('.') || '(env)'}: ${issue.message}`)
      .join('\n');
    throw new Error(`Invalid environment configuration:\n${details}`);
  }
  return config;
}
