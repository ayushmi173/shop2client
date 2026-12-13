import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../../src/lib/api';
import { Skeleton } from '../../src/components/ui';
import { useWorkerStore } from '../../src/stores/worker';
import { colors } from '../../src/theme/colors';
import {
  borderRadius,
  fontSize,
  fontWeight,
  spacing,
} from '../../src/theme/spacing';

interface CallStats {
  totalCalls: number;
  callsLast7Days: number;
}

export default function WorkerInsightsScreen() {
  const { dashboardData, fetchDashboard } = useWorkerStore();
  const [callStats, setCallStats] = useState<CallStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [leaderboardOptIn, setLeaderboardOptIn] = useState(false);
  const [savingLeaderboard, setSavingLeaderboard] = useState(false);

  const load = useCallback(async () => {
    try {
      const response = await api.get<CallStats>('/workers/me/call-events');
      if (response.data) setCallStats(response.data);
    } catch {
      // Keep the other insights independent from call logging.
    }
    try {
      const profile = await api.get<{ leaderboardOptIn?: boolean }>(
        '/workers/me/profile',
      );
      setLeaderboardOptIn(Boolean(profile.data?.leaderboardOptIn));
    } catch {
      // Preference failures should not block the rest of Insights.
    } finally {
      setLoading(false);
    }
  }, []);

  const toggleLeaderboard = async (enabled: boolean) => {
    setSavingLeaderboard(true);
    try {
      await api.put('/workers/me/profile', { leaderboardOptIn: enabled });
      setLeaderboardOptIn(enabled);
    } catch {
      Alert.alert('Could not update setting', 'Please try again in a moment.');
    } finally {
      setSavingLeaderboard(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      void Promise.all([fetchDashboard(), load()]);
    }, [fetchDashboard, load]),
  );

  const refresh = async () => {
    setRefreshing(true);
    await Promise.all([fetchDashboard(), load()]);
    setRefreshing(false);
  };

  const stats = dashboardData?.stats;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void refresh()}
          />
        }
      >
        <Text style={styles.eyebrow}>YOUR BUSINESS</Text>
        <Text style={styles.title}>Insights</Text>
        <Text style={styles.subtitle}>
          See how requests and customer calls are coming in.
        </Text>

        <Text style={styles.sectionTitle}>Customer calls</Text>
        <View style={styles.grid}>
          <MetricCard
            icon="call-outline"
            label="Calls started"
            value={loading || !callStats ? '—' : String(callStats.totalCalls)}
            tint={colors.success[50]}
            iconColor={colors.success[600]}
          />
          <MetricCard
            icon="calendar-outline"
            label="Last 7 days"
            value={
              loading || !callStats ? '—' : String(callStats.callsLast7Days)
            }
            tint={colors.primary[50]}
            iconColor={colors.primary[600]}
          />
        </View>
        <Text style={styles.note}>
          {callStats
            ? 'Counts calls launched from an accepted job in this app. Your phone handles the call, so connected status and call duration aren’t available here.'
            : 'Call activity is temporarily unavailable. Refresh to try again.'}
        </Text>

        <View style={styles.leaderboardPreference}>
          <View style={styles.preferenceCopy}>
            <Text style={styles.preferenceTitle}>Great Work leaderboard</Text>
            <Text style={styles.note}>
              Opt in to show your profile and recent work stats on public
              weekly, monthly and yearly boards. You can opt out anytime.
            </Text>
          </View>
          <Switch
            value={leaderboardOptIn}
            onValueChange={(value) => void toggleLeaderboard(value)}
            disabled={savingLeaderboard}
            accessibilityLabel="Show me on the Great Work leaderboard"
            trackColor={{
              false: colors.secondary[200],
              true: colors.primary[300],
            }}
            thumbColor={leaderboardOptIn ? colors.primary[600] : colors.white}
          />
        </View>

        <Text style={styles.sectionTitle}>Work activity</Text>
        <View style={styles.grid}>
          <MetricCard
            icon="briefcase-outline"
            label="New requests"
            value={String(stats?.pendingRequests ?? 0)}
            tint={colors.warning[50]}
            iconColor={colors.warning[600]}
          />
          <MetricCard
            icon="checkmark-done-outline"
            label="Jobs completed"
            value={String(stats?.completedJobs ?? 0)}
            tint={colors.primary[50]}
            iconColor={colors.primary[600]}
          />
          <MetricCard
            icon="star-outline"
            label="Customer rating"
            value={
              stats?.totalReviews
                ? `${stats.averageRating.toFixed(1)} · ${stats.totalReviews}`
                : 'New'
            }
            tint={colors.warning[50]}
            iconColor={colors.warning[600]}
          />
        </View>

        {loading && (
          <View style={{ gap: spacing.sm, marginTop: spacing.sm }}>
            <Skeleton width="100%" height={72} />
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function MetricCard({
  icon,
  label,
  value,
  tint,
  iconColor,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
  tint: string;
  iconColor: string;
}) {
  return (
    <View style={styles.card}>
      <View style={[styles.icon, { backgroundColor: tint }]}>
        <Ionicons name={icon} size={19} color={iconColor} />
      </View>
      <Text style={styles.value}>{value}</Text>
      <Text style={styles.label}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background.secondary },
  content: { padding: spacing.lg, paddingBottom: spacing['3xl'] },
  eyebrow: {
    color: colors.primary[600],
    fontSize: fontSize.xs,
    fontWeight: fontWeight.bold,
    letterSpacing: 1,
  },
  title: {
    marginTop: spacing.xs,
    color: colors.text.primary,
    fontSize: fontSize['2xl'],
    fontWeight: fontWeight.bold,
  },
  subtitle: {
    marginTop: spacing.xs,
    marginBottom: spacing.lg,
    color: colors.text.secondary,
    fontSize: fontSize.sm,
  },
  sectionTitle: {
    marginTop: spacing.md,
    marginBottom: spacing.sm,
    color: colors.text.primary,
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  card: {
    flexGrow: 1,
    flexBasis: '30%',
    minWidth: 105,
    minHeight: 122,
    padding: spacing.md,
    borderRadius: borderRadius.xl,
    backgroundColor: colors.white,
  },
  icon: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 18,
  },
  value: {
    marginTop: spacing.md,
    color: colors.text.primary,
    fontSize: fontSize.xl,
    fontWeight: fontWeight.bold,
  },
  label: {
    marginTop: spacing.xs,
    color: colors.text.secondary,
    fontSize: fontSize.xs,
  },
  note: {
    marginTop: spacing.sm,
    marginBottom: spacing.md,
    color: colors.text.tertiary,
    fontSize: fontSize.xs,
    lineHeight: 18,
  },
  leaderboardPreference: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: spacing.lg,
    padding: spacing.md,
    borderRadius: borderRadius.xl,
    backgroundColor: colors.white,
  },
  preferenceCopy: { flex: 1 },
  preferenceTitle: {
    color: colors.text.primary,
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
  },
  loading: { padding: spacing.lg },
});
