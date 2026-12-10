export function getApiBaseUrl(): string {
  if (typeof window === 'undefined') {
    return (
      process.env.BACKEND_URL ||
      process.env.NEXT_PUBLIC_API_URL ||
      'http://localhost:3001'
    ).replace(/\/$/, '');
  }
  if (process.env.NEXT_PUBLIC_API_URL) {
    return process.env.NEXT_PUBLIC_API_URL.replace(/\/$/, '');
  }
  // Standalone local Next.js dev server on :3004 talks to local NestJS on :3001;
  // on Vercel Services (or vercel dev), /api/* is rewritten on the same origin.
  if (window.location.port === '3004') {
    return 'http://localhost:3001';
  }
  return '';
}

export const API_BASE_URL = getApiBaseUrl();

interface ApiResponse<T> {
  success: boolean;
  data?: T;
  message?: string;
  error?: {
    code: string;
    message: string;
    details?: any;
  };
  meta?: {
    page: number;
    limit: number;
    totalItems: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPrevPage: boolean;
  };
}

class ApiClient {
  private get baseUrl(): string {
    return getApiBaseUrl();
  }
  private accessToken: string | null = null;
  private isRefreshing = false;
  private refreshPromise: Promise<string | null> | null = null;

  constructor(_baseUrl?: string) {}

  setAccessToken(token: string | null) {
    this.accessToken = token;
    if (token) {
      localStorage.setItem('accessToken', token);
    } else {
      localStorage.removeItem('accessToken');
    }
  }

  getAccessToken(): string | null {
    if (this.accessToken) return this.accessToken;
    if (typeof window !== 'undefined') {
      return localStorage.getItem('accessToken');
    }
    return null;
  }

  private async tryRefresh(): Promise<string | null> {
    if (this.refreshPromise) return this.refreshPromise;

    this.refreshPromise = (async () => {
      try {
        const { useAuthStore } = await import('@/stores/auth');
        const state = useAuthStore.getState();
        if (!state.tokens?.refreshToken) return null;

        const response = await fetch(`${this.baseUrl}/api/v1/auth/refresh`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ refreshToken: state.tokens.refreshToken }),
        });

        if (!response.ok) return null;

        const data = await response.json();
        if (data.success && data.data?.accessToken && data.data?.refreshToken) {
          // The backend rotates refresh tokens (the old one is revoked), so
          // the store must persist the whole pair, not just the access token.
          useAuthStore.getState().setTokens(data.data);
          this.setAccessToken(data.data.accessToken);
          return data.data.accessToken as string;
        }
        return null;
      } catch {
        return null;
      } finally {
        this.refreshPromise = null;
      }
    })();

    return this.refreshPromise;
  }

  /**
   * Decode the JWT exp claim so requests can refresh before they hit a 401.
   * Returns false for opaque tokens or when running on the server.
   */
  private isTokenExpiring(token: string, skewSeconds = 30): boolean {
    if (typeof window === 'undefined') return false;
    try {
      const payload = token.split('.')[1];
      if (!payload) return false;
      const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
      const padded = base64.padEnd(
        base64.length + ((4 - (base64.length % 4)) % 4),
        '=',
      );
      const claims = JSON.parse(atob(padded));
      if (typeof claims.exp !== 'number') return false;
      return claims.exp * 1000 - Date.now() <= skewSeconds * 1000;
    } catch {
      return false;
    }
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {},
    retryCount = 0,
  ): Promise<ApiResponse<T>> {
    const url = `${this.baseUrl}${endpoint}`;
    let token = this.getAccessToken();
    let refreshAttempted = false;

    // Refresh quietly a little before expiry so the common case never makes
    // the user's request fail first.
    if (token && this.isTokenExpiring(token)) {
      refreshAttempted = true;
      const refreshed = await this.tryRefresh();
      if (refreshed) token = refreshed;
    }

    const headers: HeadersInit = {
      'Content-Type': 'application/json',
      ...options.headers,
    };

    if (token) {
      (headers as Record<string, string>)['Authorization'] = `Bearer ${token}`;
    }

    try {
      const response = await fetch(url, {
        ...options,
        headers,
        credentials: 'include',
        // Authenticated API responses must never be served from the browser
        // cache. A cached 304 is not a 2xx response and breaks response.json().
        cache: 'no-store',
      });

      const raw = await response.text();
      let data: any;
      try {
        data = raw ? JSON.parse(raw) : { success: response.ok };
      } catch {
        data = {
          success: false,
          error: {
            code: `HTTP_${response.status}`,
            message: response.statusText || 'Unexpected server response',
          },
        };
      }

      if (!response.ok) {
        // Auto-refresh on 401 if we haven't retried yet
        if (response.status === 401 && retryCount === 0 && token) {
          const newToken = refreshAttempted ? null : await this.tryRefresh();
          if (newToken) {
            return this.request<T>(endpoint, options, 1);
          }

          // Refresh failed — the session is no longer usable.
          const { useAuthStore } = await import('@/stores/auth');
          useAuthStore.getState().clearAuth();
        }

        throw data;
      }

      return data;
    } catch (error: any) {
      if (error.error) {
        throw error;
      }
      throw {
        success: false,
        error: {
          code: 'NETWORK_ERROR',
          message: error.message || 'Network error occurred',
        },
      };
    }
  }

  async get<T>(endpoint: string): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, { method: 'GET' });
  }

  async post<T>(endpoint: string, body?: any): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, {
      method: 'POST',
      body: body ? JSON.stringify(body) : undefined,
    });
  }

  async put<T>(endpoint: string, body?: any): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, {
      method: 'PUT',
      body: body ? JSON.stringify(body) : undefined,
    });
  }

  async patch<T>(endpoint: string, body?: any): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, {
      method: 'PATCH',
      body: body ? JSON.stringify(body) : undefined,
    });
  }

  async delete<T>(endpoint: string): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, { method: 'DELETE' });
  }
}

export const api = new ApiClient(API_BASE_URL);
export type { ApiResponse };
