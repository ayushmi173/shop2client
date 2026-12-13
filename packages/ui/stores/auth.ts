import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { User, AuthTokens } from '@/types';
import { API_BASE_URL, api } from '@/lib/api';

interface AuthState {
  user: User | null;
  tokens: AuthTokens | null;
  appMode: 'USER' | 'WORKER';
  isLoading: boolean;
  isAuthenticated: boolean;
  hydrated: boolean;

  // Actions
  setAuth: (user: User, tokens: AuthTokens) => void;
  setAppMode: (mode: 'USER' | 'WORKER') => void;
  setTokens: (tokens: AuthTokens) => void;
  clearAuth: () => void;
  logout: () => Promise<void>;
  refreshTokens: () => Promise<void>;
  setHydrated: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      tokens: null,
      appMode: 'USER',
      isLoading: false,
      isAuthenticated: false,
      hydrated: false,

      setAuth: (user, tokens) => {
        api.setAccessToken(tokens.accessToken);
        set({
          user,
          tokens,
          appMode: user.role === 'WORKER' ? 'WORKER' : 'USER',
          isAuthenticated: true,
          isLoading: false,
        });
      },

      setAppMode: (mode) => {
        const { user } = get();
        set({
          appMode:
            mode === 'WORKER' && user?.role === 'WORKER' ? 'WORKER' : 'USER',
        });
      },

      /**
       * Persist a rotated token pair. Refresh tokens are single-use on the
       * backend, so both values must be replaced together.
       */
      setTokens: (tokens) => {
        api.setAccessToken(tokens.accessToken);
        set({ tokens, isAuthenticated: true });
      },

      /** Drop local session state without calling the API (safe in interceptors). */
      clearAuth: () => {
        api.setAccessToken(null);
        set({
          user: null,
          tokens: null,
          appMode: 'USER',
          isAuthenticated: false,
          isLoading: false,
        });
      },

      setHydrated: () => {
        set({ hydrated: true });
      },

      logout: async () => {
        const { tokens } = get();
        const accessToken = api.getAccessToken();

        // Clear the UI immediately; the server call is best-effort and must
        // not be allowed to trigger the auto-refresh interceptor.
        get().clearAuth();

        if (!tokens?.refreshToken) return;

        try {
          await fetch(`${API_BASE_URL}/api/v1/auth/logout`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...(accessToken
                ? { Authorization: `Bearer ${accessToken}` }
                : {}),
            },
            body: JSON.stringify({ refreshToken: tokens.refreshToken }),
          });
        } catch {
          // Ignore network errors on logout.
        }
      },

      refreshTokens: async () => {
        const { tokens } = get();
        if (!tokens?.refreshToken) return;

        try {
          const response = await api.post<AuthTokens>('/api/v1/auth/refresh', {
            refreshToken: tokens.refreshToken,
          });

          if (response.success && response.data) {
            get().setTokens(response.data);
          }
        } catch {
          // If refresh fails the session is gone; don't leave stale state.
          get().clearAuth();
        }
      },
    }),
    {
      name: 'localconnect-auth',
      partialize: (state) => ({
        user: state.user,
        tokens: state.tokens,
        appMode: state.appMode,
        isAuthenticated: state.isAuthenticated,
      }),
      onRehydrateStorage: () => (state) => {
        if (state) {
          state.hydrated = true;
          // The access token is also mirrored into localStorage by the API
          // client but that copy doesn't survive a full reload from the store.
          if (state.tokens?.accessToken) {
            api.setAccessToken(state.tokens.accessToken);
          }
        }
      },
    },
  ),
);

// Keep tabs in sync. Refresh tokens rotate, so without this a second tab can
// hold a revoked token and log the user out on its next refresh.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key !== 'localconnect-auth') return;

    if (!event.newValue) {
      useAuthStore.getState().clearAuth();
      return;
    }

    try {
      const persisted = JSON.parse(event.newValue) as {
        state?: {
          user?: User | null;
          tokens?: AuthTokens | null;
          isAuthenticated?: boolean;
        };
      };
      const next = persisted.state;
      if (!next) return;

      api.setAccessToken(next.tokens?.accessToken ?? null);
      useAuthStore.setState({
        user: next.user ?? null,
        tokens: next.tokens ?? null,
        isAuthenticated: Boolean(next.isAuthenticated),
      });
    } catch {
      // Ignore malformed persisted state from older builds.
    }
  });
}
