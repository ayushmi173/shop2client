import { useEffect, useRef, useState } from 'react';
import { View, ActivityIndicator, StyleSheet, Platform } from 'react-native';
import {
  Stack,
  useRootNavigationState,
  useRouter,
  useSegments,
} from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { useAuthStore } from '../src/stores/auth';
import { useLanguageStore } from '../src/stores/language';
import { colors } from '../src/theme/colors';
import { registerForPush } from '../src/lib/notifications';
import { reportEnvIssues } from '../src/lib/env';
import { NetworkBanner } from '../src/components/ui/NetworkBanner';

// Prevent splash screen from auto-hiding (only on native)
if (Platform.OS !== 'web') {
  SplashScreen.preventAutoHideAsync();
}

// Routes that require a signed-in user. Kept at module scope so the auth guard
// effect has a stable dependency instead of a new array on every render.
const PROTECTED_ROUTES = [
  'profile',
  'favorites',
  'messages',
  'notifications',
  'document-upload',
  'book-service',
  'payment',
  'subscription-status',
  'worker/register',
];

export default function RootLayout() {
  const { initialize, isAuthenticated } = useAuthStore();
  const { initialize: initLanguage } = useLanguageStore();
  const [isReady, setIsReady] = useState(false);
  const router = useRouter();
  const segments = useSegments();
  const navigationState = useRootNavigationState();
  const entryHandled = useRef(false);

  useEffect(() => {
    async function init() {
      try {
        reportEnvIssues();
        await initialize();
        await initLanguage();
      } catch (e) {
        console.error('Init error:', e);
      } finally {
        setIsReady(true);
        if (Platform.OS !== 'web') {
          try {
            await SplashScreen.hideAsync();
          } catch {}
        }
      }
    }

    // Add a small delay for web to ensure window is available
    if (Platform.OS === 'web') {
      setTimeout(init, 100);
    } else {
      init();
    }
  }, [initialize, initLanguage]);

  useEffect(() => {
    if (!isReady || !isAuthenticated || Platform.OS === 'web') return;
    registerForPush().catch((error) => {
      console.warn('Push notification registration failed:', error);
    });
  }, [isReady, isAuthenticated]);

  // First launch lands on the onboarding slides, then the welcome screen, so
  // signed-out users actually see sign in / create account. This runs once per
  // app start; after it, guests can browse the tabs freely.
  useEffect(() => {
    if (!isReady || !navigationState?.key || entryHandled.current) return;
    entryHandled.current = true;

    if (isAuthenticated) return;

    (async () => {
      try {
        const [seenOnboarding, seenWelcome] = await Promise.all([
          AsyncStorage.getItem('hasSeenOnboarding'),
          AsyncStorage.getItem('hasSeenWelcome'),
        ]);
        // The onboarding flow is designed for the native app. Expo web is
        // also used as a desktop preview, where forcing a first-launch
        // onboarding redirect makes the app appear stuck on a stretched
        // mobile-only screen.
        if (Platform.OS !== 'web' && seenOnboarding !== 'true') {
          router.replace('/onboarding');
        } else if (seenWelcome !== 'true') {
          router.replace('/welcome');
        }
      } catch {
        // Storage unavailable: keep the default entry (tabs).
      }
    })();
  }, [isReady, navigationState?.key, isAuthenticated, router]);

  useEffect(() => {
    if (!isReady || !navigationState?.key) return;
    // Typed routes make `segments` a union of tuples, so index 1 is not
    // accessible on every member; view it as a plain string array here.
    const segs = segments as unknown as string[];
    const current = segs[0] ?? '';
    const isProtected =
      PROTECTED_ROUTES.includes(current) ||
      (segs[0] === '(tabs)' &&
        ['profile', 'requests', 'messages'].includes(segs[1] ?? ''));
    if (isProtected && !isAuthenticated) {
      router.replace('/auth/login');
    }
  }, [isReady, navigationState?.key, segments, isAuthenticated, router]);

  if (!isReady) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.primary[600]} />
      </View>
    );
  }

  return (
    <>
      <StatusBar style="dark" />
      <NetworkBanner />
      <Stack
        screenOptions={{
          headerStyle: {
            backgroundColor: colors.white,
          },
          headerTintColor: colors.text.primary,
          headerTitleStyle: {
            fontWeight: '600',
          },
          headerShadowVisible: false,
          // Every screen renders its own header inside the layout, so the
          // native stack header would duplicate it.
          headerShown: false,
          contentStyle: {
            backgroundColor: colors.background.primary,
          },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="onboarding" options={{ headerShown: false }} />
        <Stack.Screen name="welcome" options={{ headerShown: false }} />
        <Stack.Screen
          name="auth"
          options={{
            headerShown: false,
            presentation: 'modal',
          }}
        />
        <Stack.Screen
          name="worker/[id]"
          options={{
            headerShown: false,
            headerBackTitle: 'Back',
          }}
        />
        <Stack.Screen
          name="worker/register"
          options={{
            title: 'Become a Worker',
            headerShown: true,
            headerBackTitle: 'Back',
            presentation: 'card',
          }}
        />
        <Stack.Screen
          name="payment"
          options={{
            title: 'Payment',
            headerShown: true,
            headerBackTitle: 'Back',
            presentation: 'card',
          }}
        />
        <Stack.Screen
          name="repeat-booking"
          options={{ headerShown: false, presentation: 'card' }}
        />
        <Stack.Screen
          name="subscription-success"
          options={{
            title: 'Subscription',
            headerShown: true,
            headerBackTitle: 'Back',
            presentation: 'card',
          }}
        />
      </Stack>
    </>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.white,
  },
});
