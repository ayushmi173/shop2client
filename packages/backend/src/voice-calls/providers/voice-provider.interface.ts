export const VOICE_PROVIDER_CLIENT = 'VOICE_PROVIDER_CLIENT';

export interface PlaceCallInput {
  /** Worker phone to call (any local format; providers normalize). */
  toPhone: string;
  /** Opaque value echoed back in every webhook for this call (requestId). */
  customField: string;
  /** Absolute URL Exotel posts terminal status events to. */
  statusCallbackUrl: string;
}

export interface PlaceCallResult {
  success: boolean;
  providerCallSid?: string;
  error?: string;
}

/**
 * Telephony provider used for outbound booking-confirmation calls.
 * Implementations: ExotelVoiceProvider (real), MockVoiceProvider (local dev
 * and whenever Exotel credentials are not configured).
 */
export interface VoiceProviderClient {
  readonly name: string;
  placeConfirmationCall(input: PlaceCallInput): Promise<PlaceCallResult>;
}

/** Normalize an Indian phone to E.164 (+91XXXXXXXXXX). Returns null if unusable. */
export function normalizeIndianPhone(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let digits = raw.replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith('91')) return `+${digits}`;
  if (raw.trim().startsWith('+') && digits.length >= 11) return `+${digits}`;
  return null;
}
