/**
 * Stable string keys that are shared by writers and verifiers.
 *
 * Redis cache keys live in `redis/redis-keys.ts`. The values here are not Redis
 * keys: they are HMAC message seeds and BullMQ queue names. Keeping them in one
 * place means a token writer and its verifier can never drift, and renaming a
 * queue updates producers and workers together.
 */
export const AppKeys = {
  /** HMAC seed for a booking's public live-tracking share token. */
  trackingShareSeed: (requestId: string, userId: string) =>
    `${requestId}:${userId}:tracking`,
  /** HMAC seed for a quotation PDF link. */
  quotationPdfSeed: (requestId: string, userId: string) =>
    `${requestId}:${userId}:quotation-pdf`,
  /** BullMQ queue that carries SMS/WhatsApp/push/booking jobs. */
  notificationQueue: 'notification-queue',
  /** BullMQ queue that carries outbound booking-confirmation voice calls. */
  voiceCallQueue: 'voice-call-queue',
} as const;
