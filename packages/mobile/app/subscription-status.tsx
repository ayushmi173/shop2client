import React from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Pressable,
  Platform,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Button } from '../src/components/ui';
import { PageLoader } from '../src/components/ui/Spinner';
import { colors } from '../src/theme/colors';
import {
  spacing,
  fontSize,
  fontWeight,
  borderRadius,
} from '../src/theme/spacing';
import { api } from '../src/lib/api';

export default function SubscriptionStatusScreen() {
  const [subscription, setSubscription] = React.useState<{
    id: string;
    tier: string;
    status: string;
    startsAt: string;
    endsAt: string;
    trialEndsAt: string | null;
    autoRenew: boolean;
    planName: string;
    price: number;
    currency: string;
    daysRemaining: number;
  } | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    fetchStatus();
  }, []);

  const fetchStatus = async () => {
    try {
      const res = await api.get<any>('/subscription/status');
      setSubscription(res?.data ?? null);
    } catch (err: any) {
      setError(err?.error?.message || 'Failed to load subscription status');
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = async () => {
    const confirmed = await Alert.alert(
      'Cancel Subscription',
      'Are you sure you want to cancel your subscription? You will lose profile highlighting at the end of your billing period.',
      [
        { text: 'Keep Subscription', style: 'cancel' },
        {
          text: 'Cancel',
          style: 'destructive',
          onPress: async () => {
            setLoading(true);
            try {
              await api.post('/subscription/cancel');
              await fetchStatus();
            } catch (err: any) {
              setError(err?.error?.message || 'Failed to cancel subscription');
            } finally {
              setLoading(false);
            }
          },
        },
      ],
    );
  };

  const tierColors: Record<string, string> = {
    BASIC: colors.primary[600],
    STANDARD: colors.secondary[600],
    PREMIUM: colors.warning[600],
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.centered}>
          <PageLoader text="Loading subscription status…" />
        </View>
      </SafeAreaView>
    );
  }

  if (!subscription) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.content}>
          <View style={styles.emptyState}>
            <Ionicons
              name="card-outline"
              size={48}
              color={colors.text.tertiary}
            />
            <Text style={styles.emptyTitle}>No Active Subscription</Text>
            <Text style={styles.emptySubtitle}>
              You are on the free plan. Subscribe to highlight your profile.
            </Text>
          </View>
          <Button
            title="Choose a Plan"
            variant="primary"
            fullWidth
            onPress={() => (router as any).push('/subscribe')}
          />
        </View>
      </SafeAreaView>
    );
  }

  const isActive = subscription.status === 'ACTIVE';
  const tierColor = tierColors[subscription.tier] ?? colors.secondary[600];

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
              router.canGoBack() ? router.back() : router.replace('/profile')
            }
          >
            <Ionicons
              name="chevron-back-outline"
              size={20}
              color={colors.primary[600]}
            />
            <Text style={styles.backText}>Profile</Text>
          </Pressable>
          <Text style={styles.headerTitle}>Subscription</Text>
          <View style={styles.spacer} />
        </View>

        {error && (
          <View style={styles.errorContainer}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        <View style={styles.statusCard}>
          <View style={styles.statusHeader}>
            <View style={styles.tierBadge}>
              <View
                style={[styles.statusDot, { backgroundColor: tierColor }]}
              />
              <Text style={styles.tierText}>
                {subscription.tier.charAt(0) +
                  subscription.tier.slice(1).toLowerCase()}{' '}
                Plan
              </Text>
            </View>
            <Text style={styles.statusText}>
              {isActive
                ? 'Active'
                : subscription.status.charAt(0) +
                  subscription.status.slice(1).toLowerCase()}
            </Text>
          </View>

          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Plan</Text>
            <Text style={styles.detailValue}>{subscription.planName}</Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Amount</Text>
            <Text style={styles.detailValue}>
              ₹{(subscription.price / 100).toFixed(0)} {subscription.currency}
            </Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Days Remaining</Text>
            <Text style={styles.detailValue}>
              {subscription.daysRemaining} days
            </Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Auto-Renew</Text>
            <Text style={styles.detailValue}>
              {subscription.autoRenew ? 'On' : 'Off'}
            </Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Started</Text>
            <Text style={styles.detailValue}>
              {new Date(subscription.startsAt).toLocaleDateString()}
            </Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Renews On</Text>
            <Text style={styles.detailValue}>
              {new Date(subscription.endsAt).toLocaleDateString()}
            </Text>
          </View>
        </View>

        {isActive && (
          <View style={styles.actionSection}>
            <Button
              title="Cancel Subscription"
              variant="outline"
              fullWidth
              onPress={handleCancel}
            />
          </View>
        )}

        {!isActive && (
          <View style={styles.actionSection}>
            <Button
              title="Choose a Plan"
              variant="primary"
              fullWidth
              onPress={() => (router as any).push('/subscribe')}
            />
          </View>
        )}
      </ScrollView>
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
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: spacing['2xl'],
  },
  emptyTitle: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
    marginTop: spacing.lg,
  },
  emptySubtitle: {
    fontSize: fontSize.sm,
    color: colors.text.secondary,
    textAlign: 'center',
    marginTop: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  statusCard: {
    backgroundColor: colors.background.secondary,
    borderRadius: borderRadius.xl,
    padding: spacing.lg,
    marginHorizontal: spacing.lg,
    marginTop: spacing.lg,
  },
  statusHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  tierBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  tierText: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
  },
  statusText: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
    color: colors.success[600],
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.light,
  },
  detailLabel: {
    fontSize: fontSize.sm,
    color: colors.text.tertiary,
  },
  detailValue: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
  },
  actionSection: {
    marginHorizontal: spacing.lg,
    marginTop: spacing.lg,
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
});
