import { useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { notifyNetworkStatus } from '../components/ui/NetworkBanner';
import { ApiResponse } from '../types';
import { env } from './env';

const API_BASE_URL = env.apiUrl;

const TOKEN_KEY = 'accessToken';
const REFRESH_TOKEN_KEY = 'refreshToken';

class ApiClient {
  private baseUrl: string;
  private accessToken: string | null = null;
  private tokenLoaded: boolean = false;
  private refreshPromise: Promise<string | null> | null = null;
  private inFlightRequests = new Map<string, Promise<ApiResponse<any>>>();
  private activeRequests = 0;
  private listeners = new Set<() => void>();
  private onAuthExpired?: () => void;

  private notifyListeners() {
    this.listeners.forEach((listener) => listener());
  }

  isProcessing = (): boolean => {
    return this.activeRequests > 0;
  };

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  private async trackRequest<T>(
    fn: () => Promise<ApiResponse<T>>,
  ): Promise<ApiResponse<T>> {
    this.activeRequests += 1;
    if (this.activeRequests === 1) {
      this.notifyListeners();
    }
    try {
      return await fn();
    } finally {
      this.activeRequests = Math.max(0, this.activeRequests - 1);
      if (this.activeRequests === 0) {
        this.notifyListeners();
      }
    }
  }

  private dedupeRequest<T>(
    key: string,
    fn: () => Promise<ApiResponse<T>>,
  ): Promise<ApiResponse<T>> {
    const existing = this.inFlightRequests.get(key);
    if (existing) return existing as Promise<ApiResponse<T>>;

    const promise = this.trackRequest(fn).finally(() => {
      this.inFlightRequests.delete(key);
    });
    this.inFlightRequests.set(key, promise);
    return promise;
  }

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl;
    // Don't load token in constructor to avoid SSR issues
  }

  private async loadToken() {
    if (this.tokenLoaded) return;
    // Skip on server-side rendering
    if (Platform.OS === 'web' && typeof window === 'undefined') {
      return;
    }
    try {
      this.accessToken = await AsyncStorage.getItem(TOKEN_KEY);
      this.tokenLoaded = true;
    } catch (error) {
      console.error('Error loading token:', error);
    }
  }

  async setAccessToken(token: string | null, refreshToken?: string | null) {
    this.accessToken = token;
    this.tokenLoaded = true;
    try {
      if (token) {
        await AsyncStorage.setItem(TOKEN_KEY, token);
        if (refreshToken) {
          await AsyncStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
        }
      } else {
        await AsyncStorage.multiRemove([TOKEN_KEY, REFRESH_TOKEN_KEY]);
      }
    } catch (error) {
      console.error('Error saving token:', error);
    }
  }

  async getRefreshToken(): Promise<string | null> {
    if (Platform.OS === 'web' && typeof window === 'undefined') return null;
    try {
      return await AsyncStorage.getItem(REFRESH_TOKEN_KEY);
    } catch {
      return null;
    }
  }

  setAuthExpiredHandler(handler: () => void) {
    this.onAuthExpired = handler;
  }

  private async clearExpiredSession() {
    await this.setAccessToken(null);
    this.onAuthExpired?.();
  }

  async getAccessToken(): Promise<string | null> {
    await this.loadToken();
    if (this.accessToken) return this.accessToken;
    // Skip on server-side rendering
    if (Platform.OS === 'web' && typeof window === 'undefined') {
      return null;
    }
    try {
      return await AsyncStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  }

  private async parseJsonSafe(response: Response): Promise<any> {
    const raw = await response.text();
    if (!raw) return { success: response.ok };
    try {
      return JSON.parse(raw);
    } catch {
      return {
        success: false,
        error: {
          code: `HTTP_${response.status}`,
          message: response.statusText || 'Unexpected server response',
        },
      };
    }
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {},
  ): Promise<ApiResponse<T>> {
    const url = `${this.baseUrl}${endpoint}`;
    try {
      let token = await this.getAccessToken();
      let response = await this.fetchWithToken(url, options, token);
      let data = await this.parseJsonSafe(response);

      if (
        response.status === 401 &&
        token &&
        !endpoint.includes('/auth/refresh')
      ) {
        const refreshedToken = await this.refreshAccessToken(token);
        if (refreshedToken) {
          token = refreshedToken;
          response = await this.fetchWithToken(url, options, token);
          data = await this.parseJsonSafe(response);
        }
      }

      if (!response.ok) throw data;
      notifyNetworkStatus(false);
      return data;
    } catch (error: any) {
      if (error.error) {
        notifyNetworkStatus(false);
        throw error;
      }
      notifyNetworkStatus(true);
      throw {
        success: false,
        error: {
          code: error.code || 'NETWORK_ERROR',
          message: error.message || 'Network error occurred',
          details: error.code || error.message,
        },
      };
    }
  }

  private async fetchWithToken(
    url: string,
    options: RequestInit,
    token: string | null,
  ): Promise<Response> {
    const headers: HeadersInit = {
      'Content-Type': 'application/json',
      ...options.headers,
    };
    if (token)
      (headers as Record<string, string>).Authorization = `Bearer ${token}`;
    else delete (headers as Record<string, string>).Authorization;
    return fetch(url, { ...options, headers });
  }

  private async refreshAccessToken(
    rejectedToken: string | null,
  ): Promise<string | null> {
    // Requests rejected with an older token can reuse the token another
    // concurrent request has already refreshed.
    const latestToken = await this.getAccessToken();
    if (latestToken && latestToken !== rejectedToken) return latestToken;
    if (this.refreshPromise) return this.refreshPromise;

    this.refreshPromise = (async () => {
      const refreshToken = await this.getRefreshToken();
      if (!refreshToken) {
        await this.clearExpiredSession();
        return null;
      }

      try {
        const response = await fetch(`${this.baseUrl}/auth/refresh`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken }),
        });
        const result = await response.json();
        const tokens = result?.data;
        if (!response.ok || !tokens?.accessToken || !tokens?.refreshToken) {
          if (response.status === 401) await this.clearExpiredSession();
          return null;
        }
        await this.setAccessToken(tokens.accessToken, tokens.refreshToken);
        return tokens.accessToken as string;
      } catch {
        // Keep stored credentials on network errors so the next request can retry.
        return null;
      }
    })();

    try {
      return await this.refreshPromise;
    } finally {
      this.refreshPromise = null;
    }
  }

  async get<T>(endpoint: string): Promise<ApiResponse<T>> {
    return this.dedupeRequest<T>(`GET:${endpoint}`, () =>
      this.request<T>(endpoint, { method: 'GET' }),
    );
  }

  async post<T>(endpoint: string, body?: any): Promise<ApiResponse<T>> {
    const serialized = body !== undefined ? JSON.stringify(body) : '';
    return this.dedupeRequest<T>(`POST:${endpoint}:${serialized}`, () =>
      this.request<T>(endpoint, {
        method: 'POST',
        body: body ? serialized : undefined,
      }),
    );
  }

  /**
   * Upload multipart/form-data (e.g. profile images, verification docs).
   * Do not set Content-Type manually so fetch adds the multipart boundary.
   */
  async upload<T>(
    endpoint: string,
    formData: FormData,
  ): Promise<ApiResponse<T>> {
    return this.dedupeRequest<T>(`UPLOAD:${endpoint}`, async () => {
      const url = `${this.baseUrl}${endpoint}`;

      try {
        let token = await this.getAccessToken();
        const sendUpload = (authToken: string | null) => {
          const headers: HeadersInit = {};
          if (authToken)
            (
              headers as Record<string, string>
            ).Authorization = `Bearer ${authToken}`;
          return fetch(url, { method: 'POST', headers, body: formData });
        };
        let response = await sendUpload(token);
        let data = await this.parseJsonSafe(response);
        if (
          response.status === 401 &&
          token &&
          !endpoint.includes('/auth/refresh')
        ) {
          const refreshedToken = await this.refreshAccessToken(token);
          if (refreshedToken) {
            token = refreshedToken;
            response = await sendUpload(token);
            data = await this.parseJsonSafe(response);
          }
        }

        if (!response.ok) throw data;
        notifyNetworkStatus(false);
        return data;
      } catch (error: any) {
        if (error.error) {
          notifyNetworkStatus(false);
          throw error;
        }
        notifyNetworkStatus(true);
        throw {
          success: false,
          error: {
            code: 'UPLOAD_ERROR',
            message: error.message || 'Upload failed',
            details: error.code || error.message,
          },
        };
      }
    });
  }

  async put<T>(endpoint: string, body?: any): Promise<ApiResponse<T>> {
    const serialized = body !== undefined ? JSON.stringify(body) : '';
    return this.dedupeRequest<T>(`PUT:${endpoint}:${serialized}`, () =>
      this.request<T>(endpoint, {
        method: 'PUT',
        body: body ? serialized : undefined,
      }),
    );
  }

  async patch<T>(endpoint: string, body?: any): Promise<ApiResponse<T>> {
    const serialized = body !== undefined ? JSON.stringify(body) : '';
    return this.dedupeRequest<T>(`PATCH:${endpoint}:${serialized}`, () =>
      this.request<T>(endpoint, {
        method: 'PATCH',
        body: body ? serialized : undefined,
      }),
    );
  }

  async delete<T>(endpoint: string): Promise<ApiResponse<T>> {
    return this.dedupeRequest<T>(`DELETE:${endpoint}`, () =>
      this.request<T>(endpoint, { method: 'DELETE' }),
    );
  }
}

export const api = new ApiClient(API_BASE_URL);
export function useApiProcessing(): boolean {
  return useSyncExternalStore(api.subscribe, api.isProcessing, () => false);
}
export { API_BASE_URL };
