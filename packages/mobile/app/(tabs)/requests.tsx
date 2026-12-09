import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Card } from '../../src/components/ui';
import { api } from '../../src/lib/api';
import { ServiceRequest } from '../../src/types';
import { colors } from '../../src/theme/colors';
import { borderRadius, fontSize, fontWeight, spacing } from '../../src/theme/spacing';

export default function CustomerRequestsScreen() {
  const [requests, setRequests] = useState<ServiceRequest[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [now, setNow] = useState(Date.now());

  const loadRequests = useCallback(async () => {
    setError('');
    try {
      const response = await api.get<ServiceRequest[]>('/service-requests/my-requests?page=1&limit=50');
      setRequests(response.data ?? []);
    } catch (loadError: any) {
      setError(loadError?.error?.message || 'Could not load your bookings.');
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadRequests();
    }, [loadRequests]),
  );

  useEffect(() => {
    if (!requests.some((request) => request.status === 'IN_PROGRESS' && request.checkedInAt)) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [requests]);

  const refresh = () => {
    setRefreshing(true);
    void loadRequests();
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
      >
        <Text style={styles.eyebrow}>YOUR SERVICES</Text>
        <Text style={styles.title}>Bookings</Text>
        <Text style={styles.subtitle}>Track requests and share job codes with your worker.</Text>

        {isLoading ? (
          <View style={styles.centered}>
            <ActivityIndicator color={colors.primary[600]} />
          </View>
        ) : error ? (
          <Card style={styles.infoCard}>
            <Text style={styles.infoText}>{error}</Text>
          </Card>
        ) : requests.length === 0 ? (
          <View style={styles.empty}>
            <Ionicons name="receipt-outline" size={32} color={colors.primary[600]} />
            <Text style={styles.emptyTitle}>No bookings yet</Text>
            <Text style={styles.infoText}>When you request a service, it will appear here.</Text>
          </View>
        ) : (
          requests.map((request) => (
            <RequestCard key={request.id} request={request} now={now} />
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function RequestCard({ request, now }: { request: ServiceRequest; now: number }) {
  const statusColor =
    request.status === 'COMPLETED'
      ? colors.success[600]
      : request.status === 'CANCELLED' || request.status === 'REJECTED'
        ? colors.error[600]
        : colors.primary[600];
  const checkInCode = request.checkInOtp;
  const checkOutCode = request.checkOutOtp;
  const checkedInAt = request.checkedInAt ? new Date(request.checkedInAt).getTime() : null;
  const elapsedSeconds = checkedInAt ? Math.max(0, Math.floor((now - checkedInAt) / 1000)) : 0;
  const elapsedTime = [
    Math.floor(elapsedSeconds / 3600),
    Math.floor((elapsedSeconds % 3600) / 60),
    elapsedSeconds % 60,
  ]
    .map((part) => String(part).padStart(2, '0'))
    .join(':');

  return (
    <Card style={styles.requestCard}>
      <View style={styles.cardHeader}>
        <View style={styles.cardTitleWrap}>
          <Text style={styles.profession}>{request.profession.name}</Text>
          <Text style={styles.requestTitle}>{request.title}</Text>
        </View>
        <Text style={[styles.status, { color: statusColor }]}>
          {request.status.replace('_', ' ')}
        </Text>
      </View>

      <Text style={styles.description}>{request.description}</Text>

      <View style={styles.detailRow}>
        <Ionicons name="calendar-outline" size={16} color={colors.text.tertiary} />
        <Text style={styles.detailText}>
          {request.preferredDate
            ? new Date(request.preferredDate).toLocaleDateString('en-IN', {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              })
            : 'Date not specified'}
          {request.preferredTimeSlot ? ` · ${request.preferredTimeSlot}` : ''}
        </Text>
      </View>

      {request.status === 'ACCEPTED' && request.verificationMode === 'QUICK' && (
        <CodePanel
          title="Quick check-in"
          message="This booking uses Quick mode. No check-in code is required."
        />
      )}
      {request.status === 'ACCEPTED' && request.verificationMode !== 'QUICK' && (
        <CodePanel
          title="Check-in code"
          message={
            checkInCode
              ? 'Give this code to your worker when they arrive to start the job timer.'
              : 'Your worker has checked in, or the code is no longer needed.'
          }
          code={checkInCode}
        />
      )}
      {request.status === 'IN_PROGRESS' && request.verificationMode === 'QUICK' && (
        <CodePanel
          title="Work in progress"
          message="Quick mode is enabled, so no check-out code is required."
          timer={request.checkedInAt ? elapsedTime : undefined}
        />
      )}
      {request.status === 'IN_PROGRESS' && request.verificationMode !== 'QUICK' && (
        <CodePanel
          title="Check-out code"
          message={
            checkOutCode
              ? 'Share this code with your worker when the work is finished.'
              : 'The check-out code will appear here after your worker checks in. Pull down to refresh.'
          }
          code={checkOutCode}
          timer={request.checkedInAt ? elapsedTime : undefined}
        />
      )}
      {request.status === 'COMPLETED' && request.serviceDurationMinutes != null && (
        <View style={styles.completedRow}>
          <Ionicons name="timer-outline" size={17} color={colors.success[600]} />
          <Text style={styles.completedText}>
            Recorded work time: {request.serviceDurationMinutes} min
          </Text>
        </View>
      )}
    </Card>
  );
}

function CodePanel({
  title,
  message,
  code,
  timer,
}: {
  title: string;
  message: string;
  code?: string;
  timer?: string;
}) {
  return (
    <View style={styles.codePanel}>
      <Text style={styles.codeTitle}>{title}</Text>
      <Text style={styles.codeMessage}>{message}</Text>
      {timer && (
        <Text style={styles.timer}>
          Job timer · {timer}
        </Text>
      )}
      {code && <Text selectable style={styles.code}>{code}</Text>}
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
  centered: { padding: spacing['2xl'], alignItems: 'center' },
  requestCard: { marginBottom: spacing.md },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  cardTitleWrap: { flex: 1 },
  profession: {
    color: colors.primary[600],
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
  },
  requestTitle: {
    marginTop: 2,
    color: colors.text.primary,
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
  },
  status: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.bold,
  },
  description: {
    marginTop: spacing.sm,
    color: colors.text.secondary,
    fontSize: fontSize.sm,
    lineHeight: 20,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  detailText: { color: colors.text.secondary, fontSize: fontSize.sm, flex: 1 },
  codePanel: {
    marginTop: spacing.md,
    padding: spacing.md,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.primary[50],
  },
  codeTitle: {
    color: colors.text.primary,
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
  },
  codeMessage: {
    marginTop: spacing.xs,
    color: colors.text.secondary,
    fontSize: fontSize.xs,
    lineHeight: 18,
  },
  code: {
    alignSelf: 'flex-start',
    marginTop: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.md,
    overflow: 'hidden',
    backgroundColor: colors.white,
    color: colors.primary[700],
    fontSize: fontSize['2xl'],
    fontWeight: fontWeight.bold,
    letterSpacing: 5,
  },
  timer: {
    marginTop: spacing.sm,
    color: colors.primary[700],
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
    fontVariant: ['tabular-nums'],
  },
  completedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  completedText: {
    color: colors.success[700],
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
  },
  empty: {
    alignItems: 'center',
    padding: spacing['2xl'],
    borderRadius: borderRadius.xl,
    backgroundColor: colors.white,
  },
  emptyTitle: {
    marginTop: spacing.md,
    color: colors.text.primary,
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
  },
  infoCard: { marginTop: spacing.md },
  infoText: {
    color: colors.text.secondary,
    fontSize: fontSize.sm,
    lineHeight: 20,
    textAlign: 'center',
  },
});
