import React from 'react';
import { View, Text, StyleSheet, Pressable, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { Button, Card } from '../src/components/ui';
import { colors } from '../src/theme/colors';
import {
  spacing,
  fontSize,
  fontWeight,
  borderRadius,
} from '../src/theme/spacing';

export default function SubscriptionSuccessScreen() {
  const params = useLocalSearchParams<{
    tier?: string;
    planName?: string;
  }>();

  const tier = params.tier ?? 'STANDARD';
  const planName = params.planName ?? 'Standard';

  const tierColors: Record<string, string> = {
    BASIC: colors.primary[600],
    STANDARD: colors.secondary[600],
    PREMIUM: colors.warning[600],
  };

  const tierLabels: Record<string, string> = {
    BASIC: 'Basic',
    STANDARD: 'Standard',
    PREMIUM: 'Premium',
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.content}>
        <View style={styles.checkCircle}>
          <Ionicons
            name="checkmark-circle-outline"
            size={64}
            color={colors.success[600]}
          />
        </View>
        <Text style={styles.title}>Subscription Active</Text>
        <Text style={styles.subtitle}>
          Your {tierLabels[tier] ?? 'Standard'} plan is now active.
        </Text>

        <Card variant="outlined" style={styles.planCard}>
          <View style={styles.planContent}>
            <View style={styles.tierBadge}>
              <View
                style={[
                  styles.tierBadgeDot,
                  {
                    backgroundColor: tierColors[tier] ?? colors.secondary[600],
                  },
                ]}
              />
              <Text style={styles.tierBadgeText}>
                {tierLabels[tier] ?? 'Standard'} Plan
              </Text>
            </View>
            <Text style={styles.planName}>{planName}</Text>
            <Text style={styles.planActive}>
              Active &bull; Auto-renews monthly
            </Text>
          </View>
        </Card>

        <View style={styles.benefits}>
          <Text style={styles.benefitsTitle}>What's included:</Text>
          {tier === 'BASIC' && (
            <>
              <BenefitItem
                icon="checkmark-outline"
                text="Verified badge emphasis"
              />
              <BenefitItem
                icon="checkmark-outline"
                text="Search priority boost"
              />
              <BenefitItem
                icon="checkmark-outline"
                text="Profile view analytics"
              />
            </>
          )}
          {tier === 'STANDARD' && (
            <>
              <BenefitItem
                icon="checkmark-outline"
                text="Verified badge emphasis"
              />
              <BenefitItem
                icon="checkmark-outline"
                text="Highlighted card border"
              />
              <BenefitItem
                icon="checkmark-outline"
                text="Featured category placement"
              />
              <BenefitItem
                icon="checkmark-outline"
                text="Recently active emphasis"
              />
            </>
          )}
          {tier === 'PREMIUM' && (
            <>
              <BenefitItem icon="checkmark-outline" text="Top 3 search slots" />
              <BenefitItem icon="checkmark-outline" text="Home screen banner" />
              <BenefitItem
                icon="checkmark-outline"
                text="Emphasized call button"
              />
              <BenefitItem
                icon="checkmark-outline"
                text="Instant job notifications"
              />
            </>
          )}
        </View>

        <Button
          title="View My Profile"
          variant="primary"
          fullWidth
          onPress={() => router.push('/profile')}
        />
        <Pressable
          style={styles.skipButton}
          onPress={() => router.push('/profile')}
        >
          <Text style={styles.skipText}>Not now, view profile</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

function BenefitItem({ icon, text }: { icon: string; text: string }) {
  return (
    <View style={styles.benefitRow} key={text}>
      <Ionicons name={icon as any} size={18} color={colors.success[600]} />
      <Text style={styles.benefitText}>{text}</Text>
    </View>
  );
}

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
  checkCircle: {
    alignSelf: 'center',
    marginBottom: spacing.lg,
  },
  title: {
    fontSize: fontSize['2xl'],
    fontWeight: fontWeight.bold,
    color: colors.text.primary,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  subtitle: {
    fontSize: fontSize.base,
    color: colors.text.secondary,
    textAlign: 'center',
    marginBottom: spacing.xl,
  },
  planCard: {
    marginHorizontal: spacing.lg,
    marginBottom: spacing.lg,
  },
  planContent: {
    padding: spacing.md,
  },
  tierBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  tierBadgeDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  tierBadgeText: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
  },
  planName: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
    marginBottom: 4,
  },
  planActive: {
    fontSize: fontSize.sm,
    color: colors.text.secondary,
  },
  benefits: {
    marginHorizontal: spacing.lg,
    marginBottom: spacing.xl,
  },
  benefitsTitle: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
    marginBottom: spacing.md,
  },
  benefitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  benefitText: {
    fontSize: fontSize.sm,
    color: colors.text.secondary,
  },
  skipButton: {
    alignItems: 'center',
    paddingVertical: spacing.md,
  },
  skipText: {
    fontSize: fontSize.sm,
    color: colors.text.secondary,
    textDecorationLine: 'underline',
  },
});
