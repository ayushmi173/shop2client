import {
  BadRequestException,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ENV } from '../../config';
import { randomBytes } from 'crypto';
import { RedisKeys, RedisService } from '../../redis';
import { AuthService } from './auth.service';
import { OAuthProvider } from '../dto';
import { createLogger } from '../../common/logger/app-logger';
import { loggedFetch } from '../../common/logger/external-request';
import { redactText } from '../../common/logger/log-redact';
import { logStep } from '../../common/logger/trace-context';
import { Trace } from '../../common/logger/trace.decorator';

export interface OAuthProfile {
  provider: OAuthProvider;
  providerAccountId: string;
  email?: string;
  emailVerified: boolean;
  firstName: string;
  lastName?: string;
  displayName?: string;
  avatarUrl?: string;
}

export interface OAuthExchangeResult {
  user: {
    id: string;
    phone?: string;
    firstName: string;
    lastName?: string;
    email?: string;
    role: string;
    avatarUrl?: string;
  };
  tokens: {
    accessToken: string;
    refreshToken: string;
    expiresIn: number;
  };
  isNewUser: boolean;
  returnTo: string;
}

interface OAuthStateRecord {
  provider: OAuthProvider;
  redirectUri: string;
  returnTo: string;
}

interface OAuthExchangeRecord {
  userId: string;
  isNewUser: boolean;
  returnTo: string;
}

interface ProviderConfig {
  clientId: string;
  clientSecret: string;
  callbackUrl: string;
}

const STATE_TTL_SECONDS = 10 * 60;
const EXCHANGE_TTL_SECONDS = 2 * 60;
const REQUEST_TIMEOUT_MS = 15_000;

@Injectable()
export class OAuthService {
  private readonly logger = createLogger(OAuthService.name);

  constructor(
    private readonly config: ConfigService,
    private readonly redis: RedisService,
    private readonly authService: AuthService,
  ) {}

  /** Which providers have credentials configured. Drives the sign-in UI. */
  getConfiguredProviders() {
    return {
      google: this.isConfigured('google'),
      facebook: this.isConfigured('facebook'),
    };
  }

  isConfigured(provider: OAuthProvider): boolean {
    if (provider === 'google') {
      return Boolean(
        this.config.get(ENV.GOOGLE_CLIENT_ID) &&
          this.config.get(ENV.GOOGLE_CLIENT_SECRET),
      );
    }
    return Boolean(
      this.config.get(ENV.FACEBOOK_APP_ID) &&
        this.config.get(ENV.FACEBOOK_APP_SECRET),
    );
  }

  /**
   * Build the provider consent URL and remember the state so the callback can
   * be trusted (CSRF protection) and knows where to send the browser back.
   */
  @Trace('Building the social login URL')
  async createAuthorizationUrl(
    provider: OAuthProvider,
    options: { redirectUri?: string; returnTo?: string },
  ): Promise<string> {
    const config = this.providerConfig(provider);
    const state = randomBytes(24).toString('hex');
    const redirectUri = this.resolveFrontendRedirect(options.redirectUri);
    const returnTo = this.sanitizeReturnTo(options.returnTo);

    await this.redis.setJson<OAuthStateRecord>(
      RedisKeys.oauthState(state),
      { provider, redirectUri, returnTo },
      STATE_TTL_SECONDS,
    );

    if (provider === 'google') {
      const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
      url.searchParams.set('client_id', config.clientId);
      url.searchParams.set('redirect_uri', config.callbackUrl);
      url.searchParams.set('response_type', 'code');
      url.searchParams.set('scope', 'openid email profile');
      url.searchParams.set('state', state);
      url.searchParams.set('access_type', 'online');
      url.searchParams.set('prompt', 'select_account');
      return url.toString();
    }

    const version = this.config.get(ENV.FACEBOOK_GRAPH_VERSION, 'v24.0');
    const url = new URL(`https://www.facebook.com/${version}/dialog/oauth`);
    url.searchParams.set('client_id', config.clientId);
    url.searchParams.set('redirect_uri', config.callbackUrl);
    url.searchParams.set('response_type', 'code');
    url.searchParams.set('scope', 'email,public_profile');
    url.searchParams.set('state', state);
    return url.toString();
  }

  /**
   * Exchange the provider code for a profile, then resolve the matching user.
   * The returned one-time code is what the frontend trades for tokens.
   */
  @Trace('Handling the answer of the social provider')
  async handleCallback(
    provider: OAuthProvider,
    code: string | undefined,
    state: string | undefined,
  ): Promise<{ redirectUri: string; exchangeCode: string }> {
    logStep('consume_oauth_state', { provider });
    const stateRecord = await this.consumeState(provider, state);
    if (!code) {
      throw new BadRequestException('Missing authorization code');
    }

    const profile = await this.fetchProfile(provider, code);
    logStep('link_oauth_identity', { provider });
    const { user, isNewUser } = await this.authService.findOrCreateOAuthUser(
      profile,
    );

    logStep('store_one_time_exchange_code', {
      provider,
      userId: user.id,
      isNewUser,
    });
    const exchangeCode = randomBytes(32).toString('hex');
    await this.redis.setJson<OAuthExchangeRecord>(
      RedisKeys.oauthExchange(exchangeCode),
      { userId: user.id, isNewUser, returnTo: stateRecord.returnTo },
      EXCHANGE_TTL_SECONDS,
    );

    return { redirectUri: stateRecord.redirectUri, exchangeCode };
  }

  /** Trade a one-time OAuth code for a real user + token pair. */
  @Trace('Exchanging the one-time code for app tokens')
  async exchangeCode(code: string): Promise<OAuthExchangeResult> {
    logStep('load_one_time_code');
    const key = RedisKeys.oauthExchange(code);
    const record = await this.redis.getJson<OAuthExchangeRecord>(key);
    if (!record) {
      throw new UnauthorizedException(
        'This sign-in link has expired. Please try again.',
      );
    }

    // Single use, even if the token exchange below fails.
    await this.redis.del(key);

    logStep('load_oauth_user', { userId: record.userId });
    const user = await this.authService.getUserById(record.userId);
    if (!user || user.deletedAt || user.isBlocked) {
      throw new UnauthorizedException(
        'This account is no longer active. Please contact support.',
      );
    }

    logStep('issue_oauth_tokens', {
      userId: user.id,
      isNewUser: record.isNewUser,
    });
    const response = await this.authService.getAuthResponseForUser(
      user,
      record.isNewUser,
    );

    return { ...response, returnTo: record.returnTo };
  }

  /** Where to send the browser when the provider reports an error. */
  @Trace('Building the redirect after a social login error')
  async resolveErrorRedirect(
    provider: OAuthProvider,
    state: string | undefined,
    requestedRedirectUri?: string,
  ): Promise<string> {
    if (state) {
      const record = await this.redis.getJson<OAuthStateRecord>(
        RedisKeys.oauthState(state),
      );
      if (record && record.provider === provider) {
        await this.redis.del(RedisKeys.oauthState(state));
        return record.redirectUri;
      }
    }
    return this.resolveFrontendRedirect(requestedRedirectUri);
  }

  // ---------------------------------------------------------------------------
  // Provider calls
  // ---------------------------------------------------------------------------

  private async fetchProfile(
    provider: OAuthProvider,
    code: string,
  ): Promise<OAuthProfile> {
    logStep('fetch_provider_profile', { provider });
    const profile =
      provider === 'google'
        ? await this.fetchGoogleProfile(code)
        : await this.fetchFacebookProfile(code);
    logStep('provider_profile_received', {
      provider,
      hasEmail: Boolean(profile.email),
    });
    return profile;
  }

  private async fetchGoogleProfile(code: string): Promise<OAuthProfile> {
    const config = this.providerConfig('google');

    const tokenResponse = await this.postForm(
      'https://oauth2.googleapis.com/token',
      {
        code,
        client_id: config.clientId,
        client_secret: config.clientSecret,
        redirect_uri: config.callbackUrl,
        grant_type: 'authorization_code',
      },
      'Google token exchange failed',
      'google',
    );

    const accessToken = tokenResponse.access_token as string;
    if (!accessToken) {
      throw new UnauthorizedException('Google did not return an access token');
    }

    const infoResponse = await this.fetchJson(
      'https://openidconnect.googleapis.com/v1/userinfo',
      { headers: { Authorization: `Bearer ${accessToken}` } },
      'Google profile request failed',
      'google',
    );

    if (!infoResponse.sub) {
      throw new UnauthorizedException('Google did not return an account id');
    }

    const name = String(infoResponse.name || '').trim();
    const firstName =
      String(infoResponse.given_name || '').trim() ||
      name.split(/\s+/)[0] ||
      'MistriPe user';

    return {
      provider: 'google',
      providerAccountId: String(infoResponse.sub),
      email: this.normalizeEmail(infoResponse.email),
      emailVerified: infoResponse.email_verified === true,
      firstName: firstName.slice(0, 50),
      lastName:
        String(infoResponse.family_name || '')
          .trim()
          .slice(0, 50) || undefined,
      displayName: name || undefined,
      avatarUrl:
        typeof infoResponse.picture === 'string'
          ? infoResponse.picture
          : undefined,
    };
  }

  private async fetchFacebookProfile(code: string): Promise<OAuthProfile> {
    const config = this.providerConfig('facebook');
    const version = this.config.get(ENV.FACEBOOK_GRAPH_VERSION, 'v24.0');

    const tokenUrl = new URL(
      `https://graph.facebook.com/${version}/oauth/access_token`,
    );
    tokenUrl.searchParams.set('client_id', config.clientId);
    tokenUrl.searchParams.set('client_secret', config.clientSecret);
    tokenUrl.searchParams.set('redirect_uri', config.callbackUrl);
    tokenUrl.searchParams.set('code', code);

    const tokenResponse = await this.fetchJson(
      tokenUrl.toString(),
      {},
      'Facebook token exchange failed',
      'facebook',
    );
    const accessToken = tokenResponse.access_token as string;
    if (!accessToken) {
      throw new UnauthorizedException(
        'Facebook did not return an access token',
      );
    }

    const infoUrl = new URL(`https://graph.facebook.com/${version}/me`);
    infoUrl.searchParams.set(
      'fields',
      'id,name,email,first_name,last_name,picture.type(large)',
    );
    infoUrl.searchParams.set('access_token', accessToken);

    const info = await this.fetchJson(
      infoUrl.toString(),
      {},
      'Facebook profile request failed',
      'facebook',
    );

    if (!info.id) {
      throw new UnauthorizedException('Facebook did not return an account id');
    }

    const email = this.normalizeEmail(info.email);
    const firstName =
      String(info.first_name || '').trim() ||
      String(info.name || '')
        .trim()
        .split(/\s+/)[0] ||
      'MistriPe user';
    const pictureUrl =
      info.picture &&
      info.picture.data &&
      typeof info.picture.data.url === 'string'
        ? info.picture.data.url
        : undefined;

    return {
      provider: 'facebook',
      providerAccountId: String(info.id),
      email,
      // Facebook only exposes an email the user has confirmed on their account.
      emailVerified: Boolean(email),
      firstName: firstName.slice(0, 50),
      lastName:
        String(info.last_name || '')
          .trim()
          .slice(0, 50) || undefined,
      displayName: String(info.name || '').trim() || undefined,
      avatarUrl: pictureUrl,
    };
  }

  private async postForm(
    url: string,
    fields: Record<string, string>,
    errorMessage: string,
    provider: string,
  ): Promise<Record<string, any>> {
    return this.withTimeout(async (signal) => {
      const response = await loggedFetch({
        provider,
        operation: errorMessage,
        url,
        init: {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams(fields),
          signal,
        },
        logger: this.logger,
        context: OAuthService.name,
        timeoutMs: REQUEST_TIMEOUT_MS,
      });
      return this.readProviderResponse(response, errorMessage, provider);
    });
  }

  private async fetchJson(
    url: string,
    init: RequestInit,
    errorMessage: string,
    provider: string,
  ): Promise<Record<string, any>> {
    return this.withTimeout(async (signal) => {
      const response = await loggedFetch({
        provider,
        operation: errorMessage,
        url,
        init: { ...init, signal },
        logger: this.logger,
        context: OAuthService.name,
        timeoutMs: REQUEST_TIMEOUT_MS,
      });
      return this.readProviderResponse(response, errorMessage, provider);
    });
  }

  private async readProviderResponse(
    response: Response,
    errorMessage: string,
    provider: string,
  ): Promise<Record<string, any>> {
    const text = await response.text();
    if (!response.ok) {
      this.logger.warn('OAuth provider rejected the request', {
        event: 'external.request.rejected',
        provider,
        operation: errorMessage,
        status: response.status,
        detail: redactText(text.slice(0, 300)),
      });
      throw new UnauthorizedException(
        'The social sign-in provider rejected the request. Please try again.',
      );
    }
    try {
      return text ? JSON.parse(text) : {};
    } catch {
      throw new UnauthorizedException(
        'The social sign-in provider returned an unexpected response.',
      );
    }
  }

  private async withTimeout<T>(
    task: (signal: AbortSignal) => Promise<T>,
  ): Promise<T> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      return await task(controller.signal);
    } catch (error: any) {
      if (error?.name === 'AbortError') {
        throw new UnauthorizedException(
          'The social sign-in provider did not respond in time. Please try again.',
        );
      }
      // Network failures, timeouts and provider rejections are already logged
      // by loggedFetch/readProviderResponse.
      throw error;
    } finally {
      clearTimeout(timeout);
    }
  }

  // ---------------------------------------------------------------------------
  // State / redirect helpers
  // ---------------------------------------------------------------------------

  private async consumeState(
    provider: OAuthProvider,
    state: string | undefined,
  ): Promise<OAuthStateRecord> {
    if (!state) {
      throw new BadRequestException('Missing OAuth state');
    }
    const key = RedisKeys.oauthState(state);
    const record = await this.redis.getJson<OAuthStateRecord>(key);
    if (!record || record.provider !== provider) {
      throw new UnauthorizedException(
        'This sign-in link has expired. Please start again.',
      );
    }
    await this.redis.del(key);
    return record;
  }

  private providerConfig(provider: OAuthProvider): ProviderConfig {
    const backendUrl = this.config.get(
      ENV.BACKEND_URL,
      `http://localhost:${this.config.get(ENV.BACKEND_PORT, 3001)}`,
    );

    if (provider === 'google') {
      const clientId = this.config.get<string>(ENV.GOOGLE_CLIENT_ID);
      const clientSecret = this.config.get<string>(ENV.GOOGLE_CLIENT_SECRET);
      if (!clientId || !clientSecret) {
        throw new ServiceUnavailableException(
          'Google sign-in is not configured on this server',
        );
      }
      return {
        clientId,
        clientSecret,
        callbackUrl:
          this.config.get<string>(ENV.GOOGLE_CALLBACK_URL) ||
          `${backendUrl}/api/v1/auth/oauth/google/callback`,
      };
    }

    const appId = this.config.get<string>(ENV.FACEBOOK_APP_ID);
    const appSecret = this.config.get<string>(ENV.FACEBOOK_APP_SECRET);
    if (!appId || !appSecret) {
      throw new ServiceUnavailableException(
        'Facebook sign-in is not configured on this server',
      );
    }
    return {
      clientId: appId,
      clientSecret: appSecret,
      callbackUrl:
        this.config.get<string>(ENV.FACEBOOK_CALLBACK_URL) ||
        `${backendUrl}/api/v1/auth/oauth/facebook/callback`,
    };
  }

  /**
   * Only allow the browser to be returned to known frontend origins. The UI
   * asks for its own origin so localhost/ngrok/preview ports all work without
   * configuration; production origins must be allow-listed.
   */
  private resolveFrontendRedirect(requested?: string): string {
    const fallback = this.defaultFrontendCallback();
    if (!requested) return fallback;

    try {
      const url = new URL(requested);
      if (url.pathname !== '/auth/callback') return fallback;
      if (!this.isAllowedFrontendOrigin(url)) return fallback;
      return `${url.origin}/auth/callback`;
    } catch {
      return fallback;
    }
  }

  private isAllowedFrontendOrigin(url: URL): boolean {
    const allowed = new Set<string>();
    const configured = [
      this.config.get<string>(ENV.FRONTEND_URL),
      ...(this.config.get<string>(ENV.OAUTH_ALLOWED_ORIGINS) || '').split(','),
    ];

    for (const entry of configured) {
      const trimmed = entry?.trim();
      if (!trimmed) continue;
      try {
        allowed.add(new URL(trimmed).origin);
      } catch {
        // Ignore malformed configuration rather than crashing sign-in.
      }
    }

    if (allowed.has(url.origin)) return true;

    // Local development: any localhost port and temporary tunnel host is fine.
    if (this.config.get(ENV.NODE_ENV) !== 'production') {
      const hostname = url.hostname;
      if (
        ['localhost', '127.0.0.1', '::1', '[::1]'].includes(hostname) &&
        (url.protocol === 'http:' || url.protocol === 'https:')
      ) {
        return true;
      }
      if (
        url.protocol === 'https:' &&
        /\.ngrok(-free)?\.(dev|app|io)$/.test(hostname)
      ) {
        return true;
      }
    }

    return false;
  }

  private defaultFrontendCallback(): string {
    const frontendUrl = this.config.get<string>(
      ENV.FRONTEND_URL,
      'http://localhost:3000',
    );
    return `${frontendUrl.replace(/\/+$/, '')}/auth/callback`;
  }

  /** Never allow an external redirect after sign-in. */
  private sanitizeReturnTo(value?: string): string {
    if (!value) return '/';
    const trimmed = value.trim();
    if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return '/';
    if (trimmed.includes('\\')) return '/';
    return trimmed;
  }

  private normalizeEmail(value: unknown): string | undefined {
    if (typeof value !== 'string') return undefined;
    const email = value.trim().toLowerCase();
    return email.includes('@') ? email : undefined;
  }
}
