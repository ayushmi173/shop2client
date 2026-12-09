import React, { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { PageLoader } from '../../src/components/ui/Spinner';
import { JobRequestCard } from '../../src/components/workers';
import { useWorkerStore } from '../../src/stores/worker';
import { colors } from '../../src/theme/colors';
import { fontSize, fontWeight, spacing } from '../../src/theme/spacing';

export default function WorkerScheduleScreen() {
  const { dashboardData, fetchDashboard, isLoadingDashboard, startWork, completeWork } =
    useWorkerStore();
  const [refreshing, setRefreshing] = useState(false);

  useFocusEffect(
    useCallback(() => {
      void fetchDashboard();
    }, [fetchDashboard]),
  );

  const refresh = async () => {
    setRefreshing(true);
    await fetchDashboard();
    setRefreshing(false);
  };

  if (isLoadingDashboard && !dashboardData) {
    return <PageLoader text="Loading your schedule…" />;
  }

  const jobs = [...(dashboardData?.activeJobs ?? [])].sort((a, b) => {
    const aDate = a.preferredDate ? new Date(a.preferredDate).getTime() : Number.MAX_SAFE_INTEGER;
    const bDate = b.preferredDate ? new Date(b.preferredDate).getTime() : Number.MAX_SAFE_INTEGER;
    return aDate - bDate;
  });

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} />}
      >
        <Text style={styles.eyebrow}>YOUR WORK</Text>
        <Text style={styles.title}>Schedule</Text>
        <Text style={styles.subtitle}>Accepted jobs and work in progress, in date order.</Text>

        {jobs.length ? (
          jobs.map((request) => (
            <JobRequestCard
              key={request.id}
              request={request}
              variant="active"
              onStart={startWork}
              onComplete={completeWork}
            />
          ))
        ) : (
          <View style={styles.emptyCard}>
            <Ionicons name="calendar-outline" size={30} color={colors.primary[600]} />
            <Text style={styles.emptyTitle}>Nothing scheduled yet</Text>
            <Text style={styles.emptyText}>
              When you accept a request, its time and address will appear here.
            </Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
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
  emptyCard: {
    alignItems: 'center',
    padding: spacing['2xl'],
    borderRadius: 18,
    backgroundColor: colors.white,
  },
  emptyTitle: {
    marginTop: spacing.md,
    color: colors.text.primary,
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
  },
  emptyText: {
    marginTop: spacing.xs,
    color: colors.text.secondary,
    fontSize: fontSize.sm,
    lineHeight: 21,
    textAlign: 'center',
  },
});
