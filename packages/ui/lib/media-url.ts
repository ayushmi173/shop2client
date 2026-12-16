import { api } from './api';

/**
 * Protected uploads (verification documents, voice notes) require auth.
 * Browsers load them via <img>/<audio> tags, which cannot set an
 * Authorization header, so the access token is appended as a query param.
 * The backend only accepts query tokens on those media paths
 * (see JwtStrategy). Never persist the returned URL — it carries a token.
 */
export function withAccessToken(url?: string | null): string | undefined {
  if (!url) return undefined;
  const token = api.getAccessToken();
  if (!token) return url;
  const sep = url.includes('?') ? '&' : '?';
  return `${url}${sep}access_token=${encodeURIComponent(token)}`;
}
