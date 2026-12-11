import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Platform,
} from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Card, Button, Badge } from '../src/components/ui';
import { colors } from '../src/theme/colors';
import {
  spacing,
  fontSize,
  fontWeight,
  borderRadius,
} from '../src/theme/spacing';
import { api } from '../src/lib/api';

const TIERS = [
  {
    tier: 'BASIC',
    name: 'Basic',
    price: '₹10',
    pricePeriod: '/month',
    description: 'Verified badge emphasis and slight search priority',
    features: [
      'Verified badge emphasis',
      'Slight search priority boost',
      'Profile view analytics',
    ],
    color: colors.primary[600],
    bg: colors.primary[50],
    icon: 'checkmark-circle-outline' as keyof typeof Ionicons.glyphMap,
  },
  {
    tier: 'STANDARD',
    name: 'Standard',
    price: '₹20',
    pricePeriod: '/month',
    description: 'Highlighted card border and featured category placement',
    features: [
      'All Basic benefits',
      'Highlighted card border',
      'Featured category placement',
      'Recently active emphasis',
    ],
    color: colors.secondary[600],
    bg: colors.secondary[50],
    icon: 'star-outline' as keyof typeof Ionicons.glyphMap,
    popular: true,
  },
  {
    tier: 'PREMIUM',
    name: 'Premium',
    price: '₹50',
    pricePeriod: '/month',
    description: 'Top search slots and home screen banner',
    features: [
      'All Standard benefits',
      'Top 3 search result slots',
      'Home screen featured banner',
      'Emphasized WhatsApp call button',
      'Instant job notifications',
    ],
    color: colors.warning[600],
    bg: colors.warning[50],
    icon: 'trophy-outline' as keyof typeof Ionicons.glyphMap,
  },
];

export default function SubscribeScreen() {
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const handleSelect = async (tier: string) => {
    setLoading(true);
    setError(null);
    try {
      // Get plans to find the plan ID for this tier
      const plansRes = await api.get<any>('/subscription/plans');
      const plans = plansRes?.data ?? [];
      const plan = Array.isArray(plans)
        ? plans.find((p: any) => p.tier === tier)
        : null;

      if (!plan) {
        throw new Error('Plan not found');
      }

      // Create Razorpay order
      const orderRes = await api.post<any>('/subscription/create-order', {
        planId: plan.id,
      });

      const order = orderRes?.data;

      if (!order) {
        throw new Error('Failed to create order');
      }

      // Navigate to payment screen with order details
      router.push({
        pathname: '/payment',
        params: {
          orderId: order.orderId,
          amount: String(order.amount),
          currency: order.currency,
          keyId: order.keyId,
          planName: order.planName,
          tier,
        },
      });
    } catch (err: any) {
      setError(err?.error?.message || 'Failed to create payment order');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        <View style={styles.headerBar}>
          <Pressable
            style={styles.backButton}
            onPress={() =>
              router.canGoBack() ? router.back() : router.replace('/dashboard')
            }
          >
            <Ionicons
              name="chevron-back-outline"
              size={20}
              color={colors.primary[600]}
            />
            <Text style={styles.backText}>Worker Profile</Text>
          </Pressable>
          <Text style={styles.headerTitle}>Choose a Plan</Text>
          <View style={styles.spacer} />
        </View>

        <Card variant="outlined" style={styles.introCard}>
          <View style={styles.introContent}>
            <Ionicons
              name="ribbon-outline"
              size={32}
              color={colors.primary[600]}
            />
            <Text style={styles.introTitle}>Go Pro with MistriPe</Text>
            <Text style={styles.introText}>
              Subscribe monthly to highlight your profile, get more customer
              visibility, and grow your service business.
            </Text>
          </View>
        </Card>

        {error && (
          <View style={styles.errorContainer}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        <Text style={styles.sectionTitle}>Select a plan</Text>

        {TIERS.map((tier) => (
          <Pressable
            key={tier.tier}
            style={[styles.tierCard, tier.popular && styles.tierCardPopular]}
            onPress={() => handleSelect(tier.tier)}
          >
            {tier.popular && (
              <View style={styles.popularBadge}>
                <Text style={styles.popularText}>Most Popular</Text>
              </View>
            )}
            <View style={styles.tierHeader}>
              <View style={styles.tierIcon}>
                <Ionicons name={tier.icon} size={28} color={tier.color} />
              </View>
              <View style={styles.tierInfo}>
                <Text style={styles.tierName}>{tier.name}</Text>
                <Text style={styles.tierDescription}>{tier.description}</Text>
              </View>
              <View style={styles.tierPrice}>
                <Text style={styles.tierPriceMain}>{tier.price}</Text>
                <Text style={styles.tierPricePeriod}>{tier.pricePeriod}</Text>
              </View>
            </View>
            <View style={styles.tierFeatures}>
              {tier.features.map((feature, i) => (
                <Pressable key={i} style={styles.featureRow}>
                  <Ionicons
                    name="checkmark-outline"
                    size={16}
                    color={colors.success[600]}
                  />
                  <Text style={styles.featureText}>{feature}</Text>
                </Pressable>
              ))}
            </View>
          </Pressable>
        ))}

        <View style={styles.footer}>
          <Text style={styles.footerText}>
            All plans are monthly subscriptions. Cancel anytime.
          </Text>
        </View>
      </ScrollView>

      {loading && (
        <View style={styles.overlay}>
          <View style={styles.spinner}>
            <Ionicons
              name="refresh-outline"
              size={32}
              color={colors.primary[600]}
              style={styles.spinIcon}
            />
            <Text style={styles.spinnerText}>Processing...</Text>
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background.primary,
  },
  content: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl,
    flexGrow: 1,
  },
  headerBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
    backgroundColor: colors.background.primary,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.light,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  backText: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
    color: colors.primary[600],
  },
  headerTitle: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
  },
  spacer: {
    width: 32,
  },
  introCard: {
    marginHorizontal: spacing.lg,
    marginTop: spacing.lg,
  },
  introContent: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    padding: spacing.md,
  },
  introTitle: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
  },
  introText: {
    fontSize: fontSize.sm,
    color: colors.text.secondary,
    lineHeight: fontSize.sm * 1.6,
    marginTop: spacing.xs,
  },
  errorContainer: {
    marginHorizontal: spacing.lg,
    marginTop: spacing.md,
    backgroundColor: colors.error[50],
    borderWidth: 1,
    borderColor: colors.error[200],
    borderRadius: borderRadius.md,
    padding: spacing.md,
  },
  errorText: {
    fontSize: fontSize.sm,
    color: colors.error[600],
  },
  sectionTitle: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
    paddingHorizontal: spacing.lg,
    marginTop: spacing.lg,
    marginBottom: spacing.md,
  },
  tierCard: {
    backgroundColor: colors.background.secondary,
    borderWidth: 1,
    borderColor: colors.border.light,
    borderRadius: borderRadius.xl,
    marginHorizontal: spacing.lg,
    marginBottom: spacing.md,
    overflow: 'hidden',
  },
  tierCardPopular: {
    borderColor: colors.primary[600],
    borderWidth: 2,
  },
  popularBadge: {
    position: 'absolute',
    top: -8,
    left: spacing.md,
    backgroundColor: colors.primary[600],
    paddingHorizontal: spacing.md,
    paddingVertical: 4,
    borderRadius: 20,
  },
  popularText: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.bold,
    color: colors.white,
  },
  tierHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: spacing.md,
  },
  tierIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.primary[50],
    alignItems: 'center',
    justifyContent: 'center',
  },
  tierInfo: {
    flex: 1,
    marginHorizontal: spacing.md,
  },
  tierName: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
  },
  tierDescription: {
    fontSize: fontSize.sm,
    color: colors.text.secondary,
    marginTop: 2,
  },
  tierPrice: {
    alignItems: 'flex-end',
  },
  tierPriceMain: {
    fontSize: fontSize['2xl'],
    fontWeight: fontWeight.bold,
    color: colors.text.primary,
  },
  tierPricePeriod: {
    fontSize: fontSize.sm,
    color: colors.text.secondary,
  },
  tierFeatures: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: 6,
  },
  featureText: {
    fontSize: fontSize.sm,
    color: colors.text.secondary,
  },
  footer: {
    alignItems: 'center',
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.lg,
  },
  footerText: {
    fontSize: fontSize.xs,
    color: colors.text.tertiary,
    textAlign: 'center',
  },
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  spinner: {
    backgroundColor: colors.background.primary,
    padding: spacing.lg,
    borderRadius: borderRadius.xl,
    alignItems: 'center',
  },
  spinIcon: {
    marginBottom: spacing.sm,
  },
  spinnerText: {
    fontSize: fontSize.sm,
    color: colors.text.secondary,
  },
});
