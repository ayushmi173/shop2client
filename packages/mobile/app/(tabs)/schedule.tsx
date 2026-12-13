import React, { useCallback, useState } from 'react';
import {
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Button, Card } from '../../src/components/ui';
import {
  RequestCardSkeleton,
  ShimmerList,
} from '../../src/components/ui/Skeleton';
import { JobRequestCard } from '../../src/components/workers';
import { api } from '../../src/lib/api';
import { useWorkerStore } from '../../src/stores/worker';
import { colors } from '../../src/theme/colors';
import {
  borderRadius,
  fontSize,
  fontWeight,
  spacing,
} from '../../src/theme/spacing';

interface OpenLeadItem {
  id: string;
  title: string;
  description: string;
  urgency: string;
  profession: { name: string };
  distanceKm?: number;
}

export default function WorkerScheduleScreen() {
  const {
    dashboardData,
    fetchDashboard,
    isLoadingDashboard,
    startWork,
    completeWork,
    acceptRequest,
  } = useWorkerStore();
  const [refreshing, setRefreshing] = useState(false);
  const [openLeads, setOpenLeads] = useState<OpenLeadItem[]>([]);
  const [leadsLoaded, setLeadsLoaded] = useState(false);
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const [quotingLeadId, setQuotingLeadId] = useState<string | null>(null);
  const [quoteAmount, setQuoteAmount] = useState('');
  const [quoteHours, setQuoteHours] = useState('2');
  const [quoteNote, setQuoteNote] = useState('');
  const [quoteSentIds, setQuoteSentIds] = useState<Record<string, number>>({});

  const submitQuote = async (leadId: string) => {
    const amount = Number(quoteAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      Alert.alert('Invalid amount', 'Enter a valid quote amount in ₹.');
      return;
    }
    setClaimingId(leadId);
    try {
      await api.post(`/service-requests/${leadId}/quotes`, {
        amount,
        estimatedHours: Number(quoteHours) || 2,
        note: quoteNote.trim() || undefined,
      });
      setQuoteSentIds((prev) => ({ ...prev, [leadId]: amount }));
      setQuotingLeadId(null);
      setQuoteAmount('');
      setQuoteNote('');
      Alert.alert(
        'Quote sent',
        'The customer can now compare your quote and book you.',
      );
    } catch (err: any) {
      Alert.alert(
        'Could not send quote',
        err?.error?.message || 'Please try again.',
      );
    } finally {
      setClaimingId(null);
    }
  };

  const loadOpenLeads = useCallback(async () => {
    try {
      const res = await api.get<OpenLeadItem[]>(
        '/service-requests/open-leads?limit=10',
      );
      setOpenLeads(Array.isArray(res.data) ? res.data : []);
      setLeadsLoaded(true);
    } catch {
      // Non-critical if worker has no open leads.
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void fetchDashboard();
      void loadOpenLeads();
    }, [fetchDashboard, loadOpenLeads]),
  );

  const refresh = async () => {
    setRefreshing(true);
    await Promise.all([fetchDashboard(), loadOpenLeads()]);
    setRefreshing(false);
  };

  const claimLead = async (leadId: string) => {
    setClaimingId(leadId);
    try {
      const ok = await acceptRequest(leadId);
      if (ok) {
        Alert.alert(
          'Lead claimed',
          'This job has been added to your active schedule.',
        );
        await refresh();
      } else {
        Alert.alert(
          'Unavailable',
          'Another professional may have already claimed this lead.',
        );
      }
    } finally {
      setClaimingId(null);
    }
  };

  if (isLoadingDashboard && !dashboardData) {
    return <ShimmerList count={3} renderItem={() => <RequestCardSkeleton />} />;
  }

  const jobs = [...(dashboardData?.activeJobs ?? [])].sort((a, b) => {
    const aDate = a.preferredDate
      ? new Date(a.preferredDate).getTime()
      : Number.MAX_SAFE_INTEGER;
    const bDate = b.preferredDate
      ? new Date(b.preferredDate).getTime()
      : Number.MAX_SAFE_INTEGER;
    return aDate - bDate;
  });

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
        <Text style={styles.eyebrow}>YOUR WORK</Text>
        <Text style={styles.title}>Schedule</Text>
        <Text style={styles.subtitle}>
          Accepted jobs and work in progress, in date order.
        </Text>

        {openLeads.length === 0 && leadsLoaded && (
          <View style={styles.noLeadsCard}>
            <Ionicons
              name="navigate-outline"
              size={22}
              color={colors.text.tertiary}
            />
            <Text style={styles.noLeadsTitle}>No open jobs in your area</Text>
            <Text style={styles.noLeadsText}>
              Only jobs inside your service radius appear here. Jobs farther
              away are not shown.
            </Text>
          </View>
        )}

        {openLeads.length > 0 && (
          <View style={styles.leadsSection}>
            <Text style={styles.leadsHeading}>
              Open leads nearby ({openLeads.length})
            </Text>
            {openLeads.map((lead) => (
              <Card key={lead.id} variant="outlined" style={styles.leadCard}>
                <View style={styles.leadMetaRow}>
                  <Text style={styles.leadTrade}>
                    {lead.profession.name}
                    {lead.distanceKm != null ? ` · ${lead.distanceKm} km` : ''}
                  </Text>
                  <Text style={styles.leadUrgency}>{lead.urgency}</Text>
                </View>
                <Text style={styles.leadTitle}>{lead.title}</Text>
                <Text style={styles.leadDesc} numberOfLines={2}>
                  {lead.description}
                </Text>
                {quotingLeadId === lead.id ? (
                  <View style={{ marginTop: spacing.sm, gap: spacing.xs }}>
                    <View style={{ flexDirection: 'row', gap: spacing.xs }}>
                      <TextInput
                        value={quoteAmount}
                        onChangeText={setQuoteAmount}
                        placeholder="Amount (₹)"
                        keyboardType="numeric"
                        placeholderTextColor={colors.text.tertiary}
                        style={{
                          flex: 1,
                          borderWidth: 1,
                          borderColor: colors.border.medium,
                          borderRadius: borderRadius.md,
                          paddingHorizontal: spacing.sm,
                          paddingVertical: spacing.xs,
                          color: colors.text.primary,
                        }}
                      />
                      <TextInput
                        value={quoteHours}
                        onChangeText={setQuoteHours}
                        placeholder="Hours"
                        keyboardType="numeric"
                        placeholderTextColor={colors.text.tertiary}
                        style={{
                          width: 72,
                          borderWidth: 1,
                          borderColor: colors.border.medium,
                          borderRadius: borderRadius.md,
                          paddingHorizontal: spacing.sm,
                          paddingVertical: spacing.xs,
                          color: colors.text.primary,
                        }}
                      />
                    </View>
                    <TextInput
                      value={quoteNote}
                      onChangeText={setQuoteNote}
                      placeholder="Short note (optional)"
                      placeholderTextColor={colors.text.tertiary}
                      style={{
                        borderWidth: 1,
                        borderColor: colors.border.medium,
                        borderRadius: borderRadius.md,
                        paddingHorizontal: spacing.sm,
                        paddingVertical: spacing.xs,
                        color: colors.text.primary,
                      }}
                    />
                    <View style={{ flexDirection: 'row', gap: spacing.xs }}>
                      <Button
                        title="Submit quote"
                        size="sm"
                        loading={claimingId === lead.id}
                        onPress={() => void submitQuote(lead.id)}
                        style={{ flex: 1 }}
                      />
                      <Button
                        title="Cancel"
                        variant="outline"
                        size="sm"
                        onPress={() => setQuotingLeadId(null)}
                      />
                    </View>
                  </View>
                ) : (
                  <Button
                    title={
                      quoteSentIds[lead.id]
                        ? `Quote sent: ₹${quoteSentIds[lead.id]} (Update)`
                        : 'Send quote'
                    }
                    variant={quoteSentIds[lead.id] ? 'outline' : 'primary'}
                    size="sm"
                    onPress={() => {
                      setQuotingLeadId(lead.id);
                      setQuoteAmount(
                        quoteSentIds[lead.id]
                          ? String(quoteSentIds[lead.id])
                          : '',
                      );
                    }}
                    style={styles.claimBtn}
                  />
                )}
              </Card>
            ))}
          </View>
        )}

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
            <Ionicons
              name="calendar-outline"
              size={30}
              color={colors.primary[600]}
            />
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
  noLeadsCard: {
    alignItems: 'center',
    marginBottom: spacing.lg,
    padding: spacing.lg,
    borderRadius: 18,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.border.medium,
    backgroundColor: colors.white,
  },
  noLeadsTitle: {
    marginTop: spacing.xs,
    color: colors.text.primary,
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
  },
  noLeadsText: {
    marginTop: 2,
    color: colors.text.secondary,
    fontSize: fontSize.xs,
    lineHeight: 18,
    textAlign: 'center',
  },
  leadsSection: { marginBottom: spacing.lg, gap: spacing.sm },
  leadsHeading: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.bold,
    color: colors.text.primary,
  },
  leadCard: { padding: spacing.md, borderRadius: borderRadius.xl },
  leadMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  leadTrade: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
    color: colors.primary[600],
  },
  leadUrgency: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.bold,
    color: colors.warning[600],
  },
  leadTitle: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
  },
  leadDesc: {
    fontSize: fontSize.sm,
    color: colors.text.secondary,
    marginTop: 4,
  },
  claimBtn: { marginTop: spacing.sm },
});
