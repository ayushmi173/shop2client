import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { api } from '../lib/api';
import { User, AuthResponse } from '../types';

interface AuthState {
  user: User | null;
  appMode: 'USER' | 'WORKER';
  isLoading: boolean;
  isAuthenticated: boolean;

  // Actions
  initialize: () => Promise<void>;
  sendOTP: (
    phone: string,
  ) => Promise<{ success: boolean; message?: string; devOtp?: string }>;
  verifyOTP: (
    phone: string,
    otp: string,
  ) => Promise<{ success: boolean; isNewUser?: boolean; message?: string }>;
  verifyMsg91Token: (
    accessToken: string,
    phone?: string,
  ) => Promise<{ success: boolean; isNewUser?: boolean; message?: string }>;
  updateProfile: (data: {
    firstName: string;
    lastName?: string;
    email?: string;
    avatarUrl?: string;
  }) => Promise<boolean>;
  logout: () => Promise<void>;
  setUser: (user: User | null) => void;
  setAppMode: (mode: 'USER' | 'WORKER') => Promise<void>;
}

const USER_KEY = 'user';
const APP_MODE_KEY = 'appMode';

// Safe storage helper for web SSR
const safeGetItem = async (key: string): Promise<string | null> => {
  if (Platform.OS === 'web' && typeof window === 'undefined') {
    return null;
  }
  try {
    return await AsyncStorage.getItem(key);
  } catch {
    return null;
  }
};

const safeSetItem = async (key: string, value: string): Promise<void> => {
  if (Platform.OS === 'web' && typeof window === 'undefined') {
    return;
  }
  try {
    await AsyncStorage.setItem(key, value);
  } catch {
    // Ignore storage errors
  }
};

const safeRemoveItem = async (key: string): Promise<void> => {
  if (Platform.OS === 'web' && typeof window === 'undefined') {
    return;
  }
  try {
    await AsyncStorage.removeItem(key);
  } catch {
    // Ignore storage errors
  }
};

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  appMode: 'USER',
  isLoading: true,
  isAuthenticated: false,

  initialize: async () => {
    try {
      // Skip on SSR
      if (Platform.OS === 'web' && typeof window === 'undefined') {
        set({ isLoading: false });
        return;
      }

      const token = await api.getAccessToken();
      const userJson = await safeGetItem(USER_KEY);

      if (token && userJson) {
        try {
          const user = JSON.parse(userJson);
          const savedMode = await safeGetItem(APP_MODE_KEY);
          const appMode =
            user.role === 'WORKER' && savedMode === 'USER'
              ? 'USER'
              : user.role === 'WORKER'
              ? 'WORKER'
              : 'USER';
          set({ user, appMode, isAuthenticated: true, isLoading: false });
        } catch {
          set({ isLoading: false });
        }
      } else {
        set({ isLoading: false });
      }
    } catch (error) {
      console.error('Auth initialization error:', error);
      set({ isLoading: false });
    }
  },

  sendOTP: async (phone: string) => {
    try {
      // The API returns the code as `data.otp` only when the SMS provider is
      // not live (development or mock), so the app can show it on screen.
      const response = await api.post<{ expiresIn: number; otp?: string }>(
        '/auth/otp/send',
        {
          phone,
        },
      );
      return {
        success: response.success,
        message: response.message,
        devOtp: response.data?.otp,
      };
    } catch (error: any) {
      return {
        success: false,
        message: error.error?.message || 'Failed to send OTP',
      };
    }
  },

  verifyOTP: async (phone: string, otp: string) => {
    try {
      const response = await api.post<AuthResponse>('/auth/otp/verify', {
        phone,
        otp,
      });

      if (response.success && response.data) {
        const { user, tokens, isNewUser } = response.data;

        await api.setAccessToken(tokens.accessToken, tokens.refreshToken);
        await safeSetItem(USER_KEY, JSON.stringify(user));

        const appMode = user.role === 'WORKER' ? 'WORKER' : 'USER';
        await safeSetItem(APP_MODE_KEY, appMode);
        set({ user, appMode, isAuthenticated: true });

        return { success: true, isNewUser };
      }

      return {
        success: false,
        message: 'Invalid or expired OTP. Please check the code and try again.',
      };
    } catch (error: any) {
      // Keep the API reason so the OTP screen can show it.
      return {
        success: false,
        message:
          error?.error?.message ||
          error?.message ||
          'Could not verify the code. Please try again.',
      };
    }
  },

  verifyMsg91Token: async (accessToken: string, phone?: string) => {
    try {
      const response = await api.post<AuthResponse>('/auth/otp/msg91/verify', {
        accessToken,
        ...(phone ? { phone } : {}),
      });

      if (response.success && response.data) {
        const { user, tokens, isNewUser } = response.data;

        await api.setAccessToken(tokens.accessToken, tokens.refreshToken);
        await safeSetItem(USER_KEY, JSON.stringify(user));

        const appMode = user.role === 'WORKER' ? 'WORKER' : 'USER';
        await safeSetItem(APP_MODE_KEY, appMode);
        set({ user, appMode, isAuthenticated: true });

        return { success: true, isNewUser };
      }

      return {
        success: false,
        message: 'Invalid or expired OTP. Please try again.',
      };
    } catch (error: any) {
      return {
        success: false,
        message:
          error?.error?.message ||
          error?.message ||
          'MSG91 verification failed',
      };
    }
  },

  updateProfile: async (data) => {
    try {
      const response = await api.put<User>('/auth/me', data);

      if (response.success && response.data) {
        const user = response.data;
        await safeSetItem(USER_KEY, JSON.stringify(user));
        set({ user });
        return true;
      }

      return false;
    } catch {
      return false;
    }
  },

  logout: async () => {
    try {
      await api.post('/auth/logout', {
        refreshToken: await api.getRefreshToken(),
      });
    } catch {
      // Ignore logout errors
    } finally {
      await api.setAccessToken(null);
      await safeRemoveItem(USER_KEY);
      await safeRemoveItem(APP_MODE_KEY);
      set({ user: null, appMode: 'USER', isAuthenticated: false });
    }
  },

  setUser: (user) => {
    const appMode = user?.role === 'WORKER' ? 'WORKER' : 'USER';
    set({ user, appMode, isAuthenticated: !!user });

    if (user) {
      safeSetItem(USER_KEY, JSON.stringify(user));
      safeSetItem(APP_MODE_KEY, appMode);
    } else {
      safeRemoveItem(USER_KEY);
      safeRemoveItem(APP_MODE_KEY);
    }
  },

  setAppMode: async (appMode) => {
    const user = get().user;
    if (appMode === 'WORKER' && user?.role !== 'WORKER') return;
    await safeSetItem(APP_MODE_KEY, appMode);
    set({ appMode });
  },
}));

api.setAuthExpiredHandler(() => {
  safeRemoveItem(USER_KEY);
  useAuthStore.setState({
    user: null,
    isAuthenticated: false,
    isLoading: false,
  });
});
