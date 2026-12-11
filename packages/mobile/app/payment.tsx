import React from 'react';
import { View, Text, StyleSheet, Pressable, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as WebBrowser from 'expo-web-browser';
import { router, useLocalSearchParams } from 'expo-router';
import { Button } from '../src/components/ui';
import { Spinner, PageLoader } from '../src/components/ui';
import { colors } from '../src/theme/colors';
import {
  spacing,
  fontSize,
  fontWeight,
  borderRadius,
} from '../src/theme/spacing';
import { api } from '../src/lib/api';

export default function PaymentScreen() {
  const params = useLocalSearchParams<{
    orderId?: string;
    amount?: string;
    currency?: string;
    keyId?: string;
    planName?: string;
    tier?: string;
    requestId?: string;
    description?: string;
  }>();

  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const hasLaunchedRef = React.useRef(false);

  const orderId = params.orderId ?? '';
  const amount = Number(params.amount) || 0;
  const currency = params.currency ?? 'INR';
  const keyId = params.keyId ?? '';
  const planName = params.planName ?? params.description ?? '';
  const tier = params.tier ?? '';
  const requestId = params.requestId ?? '';

  React.useEffect(() => {
    if (!hasLaunchedRef.current && orderId) {
      hasLaunchedRef.current = true;
      void openCheckout();
    }
  }, [orderId]);

  const openCheckout = async () => {
    setLoading(true);
    setError(null);

    try {
      const redirectUri = 'mistripe://payment-callback';
      const checkoutUrl = `${API_BASE_URL}/subscription/checkout?order_id=${encodeURIComponent(
        orderId,
      )}&key_id=${encodeURIComponent(
        keyId,
      )}&amount=${amount}&currency=${encodeURIComponent(
        currency,
      )}&plan_name=${encodeURIComponent(
        planName,
      )}&redirect_url=${encodeURIComponent(redirectUri)}`;

      const result = await WebBrowser.openAuthSessionAsync(
        checkoutUrl,
        redirectUri,
      );

      if (result.type === 'success') {
        const url = new URL(result.url);
        const razorpayPaymentId = url.searchParams.get('razorpay_payment_id');
        const razorpaySignature = url.searchParams.get('razorpay_signature');
        const errorParam = url.searchParams.get('error');

        if (errorParam) {
          setError('Payment was cancelled');
          setLoading(false);
          return;
        }

        if (razorpayPaymentId && razorpaySignature) {
          await verifyPayment(orderId, razorpayPaymentId, razorpaySignature);
        } else {
          setError('Payment verification failed: missing payment details');
          setLoading(false);
        }
      } else if (result.type === 'cancel') {
        setError('Payment was cancelled');
        setLoading(false);
      }
    } catch (err: any) {
      setError(err?.error?.message || 'Failed to open payment checkout');
      setLoading(false);
    }
  };

  const verifyPayment = async (
    orderId: string,
    paymentId: string,
    signature: string,
  ) => {
    try {
      if (requestId) {
        await api.post(`/service-requests/${requestId}/payment/verify`, {
          orderId,
          razorpayPaymentId: paymentId,
          razorpaySignature: signature,
        });
        router.replace('/(tabs)/requests');
        return;
      }

      await api.post<{
        data: {
          subscription: {
            id: string;
            tier: string;
            status: string;
            endsAt: string;
          };
        };
      }>('/subscription/verify', {
        orderId,
        razorpayPaymentId: paymentId,
        razorpaySignature: signature,
      });

      router.push({
        pathname: '/subscription-success',
        params: {
          tier,
          planName,
        },
      });
    } catch (err: any) {
      setError(err?.error?.message || 'Payment verification failed');
      setLoading(false);
    }
  };

  if (error) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.content}>
          <Ionicons
            name="alert-circle-outline"
            size={48}
            color={colors.error[600]}
          />
          <Text style={styles.errorTitle}>Payment Error</Text>
          <Text style={styles.errorText}>{error}</Text>
          <Button
            title="Try Again"
            variant="primary"
            fullWidth
            onPress={() => {
              void openCheckout();
            }}
          />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.content}>
        <View style={styles.header}>
          <Ionicons name="card-outline" size={32} color={colors.primary[600]} />
          <Text style={styles.title}>Processing Payment</Text>
          <Text style={styles.subtitle}>Secure checkout via Razorpay</Text>
        </View>

        <View style={styles.orderCard}>
          <Text style={styles.orderLabel}>Plan</Text>
          <Text style={styles.orderValue}>{planName}</Text>
          <Text style={styles.orderLabel}>Amount</Text>
          <Text style={styles.orderAmount}>₹{(amount / 100).toFixed(0)}</Text>
        </View>

        <View style={styles.loadingContainer}>
          <PageLoader text="Opening checkout…" />
        </View>
      </View>
    </SafeAreaView>
  );
}

// The mobile API client and checkout page both use the versioned API prefix.
// Keep it here as well so checkout requests do not accidentally hit the
// backend root (`/subscription/checkout` instead of `/api/v1/subscription/checkout`).
const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL || 'http://localhost:3001/api/v1';

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background.primary,
  },
  content: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    justifyContent: 'center',
  },
  header: {
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  title: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
    marginTop: spacing.md,
  },
  subtitle: {
    fontSize: fontSize.sm,
    color: colors.text.secondary,
    marginTop: spacing.xs,
  },
  orderCard: {
    backgroundColor: colors.background.secondary,
    borderRadius: borderRadius.xl,
    padding: spacing.lg,
    marginBottom: spacing.lg,
  },
  orderLabel: {
    fontSize: fontSize.sm,
    color: colors.text.tertiary,
    marginBottom: 4,
  },
  orderValue: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
    marginBottom: spacing.md,
  },
  orderAmount: {
    fontSize: fontSize['2xl'],
    fontWeight: fontWeight.bold,
    color: colors.primary[600],
  },
  loadingContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.lg,
  },
  loadingText: {
    fontSize: fontSize.base,
    color: colors.text.secondary,
    marginTop: spacing.md,
  },
  errorTitle: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
    marginTop: spacing.lg,
    textAlign: 'center',
  },
  errorText: {
    fontSize: fontSize.sm,
    color: colors.text.secondary,
    textAlign: 'center',
    marginTop: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
});
