import React from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../src/lib/api';
import { Button, Card } from '../src/components/ui';
import { colors } from '../src/theme/colors';
import {
  borderRadius,
  fontSize,
  fontWeight,
  spacing,
} from '../src/theme/spacing';

interface RepeatPlan {
  id: string;
  title: string;
  intervalDays: number;
  autoBook: boolean;
  isActive: boolean;
  nextRunAt: string;
  runsCount: number;
}

const INTERVALS = [
  { days: 30, label: 'Every month' },
  { days: 60, label: 'Every 2 months' },
  { days: 90, label: 'Every 3 months' },
  { days: 180, label: 'Every 6 months' },
  { days: 365, label: 'Every year' },
];

export default function RepeatBookingScreen() {
  const params = useLocalSearchParams<{ requestId?: string; title?: string }>();
  const [plans, setPlans] = React.useState<RepeatPlan[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [intervalDays, setIntervalDays] = React.useState(90);
  const [autoBook, setAutoBook] = React.useState(false);

  const loadPlans = React.useCallback(async () => {
    try {
      const response = await api.get<RepeatPlan[]>('/recurring');
      if (response.success && response.data) setPlans(response.data);
    } catch {
      // The screen still lets the customer create a plan.
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    React.useCallback(() => {
      void loadPlans();
    }, [loadPlans]),
  );

  const savePlan = async () => {
    if (!params.requestId || saving) return;
    setSaving(true);
    try {
      const response = await api.post('/recurring', {
        requestId: params.requestId,
        intervalDays,
        autoBook,
      });
      if (response.success) {
        Alert.alert(
          'Saved',
          autoBook
            ? 'We will book this job for you each time.'
            : 'We will remind you each time.',
        );
        router.back();
      }
    } catch (error: any) {
      Alert.alert(
        'Could not save',
        error?.error?.message || 'Please try again in a moment.',
      );
    } finally {
      setSaving(false);
    }
  };

  const changePlan = async (
    plan: RepeatPlan,
    patch: { autoBook?: boolean; isActive?: boolean },
  ) => {
    try {
      await api.patch(`/recurring/${plan.id}`, patch);
      await loadPlans();
    } catch (error: any) {
      Alert.alert('Could not change', error?.error?.message || 'Try again.');
    }
  };

  const stopPlan = (plan: RepeatPlan) => {
    Alert.alert('Stop this repeat job?', plan.title, [
      { text: 'Keep it', style: 'cancel' },
      {
        text: 'Stop',
        style: 'destructive',
        onPress: async () => {
          try {
            await api.delete(`/recurring/${plan.id}`);
            await loadPlans();
          } catch {
            Alert.alert('Could not stop', 'Please try again.');
          }
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable style={styles.back} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={20} color={colors.primary[700]} />
          <Text style={styles.backText}>Back</Text>
        </Pressable>

        <View style={styles.heroIcon}>
          <Ionicons name="repeat" size={24} color={colors.primary[700]} />
        </View>
        <Text style={styles.eyebrow}>REPEAT JOB</Text>
        <Text style={styles.title}>
          {params.requestId ? 'Repeat this job' : 'Your repeat jobs'}
        </Text>
        <Text style={styles.subtitle}>
          {params.requestId
            ? `${
                params.title || 'This job'
              } can run again on a fixed date. We can remind you, or book it for you.`
            : 'These jobs run again on a fixed date.'}
        </Text>

        {!!params.requestId && (
          <Card variant="outlined" style={styles.card}>
            <Text style={styles.cardTitle}>How often?</Text>
            <View style={styles.chips}>
              {INTERVALS.map((option) => (
                <Pressable
                  key={option.days}
                  onPress={() => setIntervalDays(option.days)}
                  style={[
                    styles.chip,
                    intervalDays === option.days && styles.chipActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      intervalDays === option.days && styles.chipTextActive,
                    ]}
                  >
                    {option.label}
                  </Text>
                </Pressable>
              ))}
            </View>

            <Text style={[styles.cardTitle, styles.sectionTop]}>
              What should we do?
            </Text>
            {[
              {
                value: false,
                title: 'Remind me first',
                hint: 'You get a notification. You book in one tap.',
              },
              {
                value: true,
                title: 'Book it for me',
                hint: 'A new request goes to the same professional.',
              },
            ].map((option) => (
              <Pressable
                key={option.title}
                onPress={() => setAutoBook(option.value)}
                style={[
                  styles.option,
                  autoBook === option.value && styles.optionActive,
                ]}
              >
                <Ionicons
                  name={
                    autoBook === option.value
                      ? 'radio-button-on'
                      : 'radio-button-off'
                  }
                  size={20}
                  color={colors.primary[600]}
                />
                <View style={styles.optionText}>
                  <Text style={styles.optionTitle}>{option.title}</Text>
                  <Text style={styles.optionHint}>{option.hint}</Text>
                </View>
              </Pressable>
            ))}

            <Button
              title={saving ? 'Saving…' : 'Save repeat job'}
              onPress={() => void savePlan()}
              loading={saving}
              disabled={saving}
              fullWidth
              style={styles.saveButton}
            />
          </Card>
        )}

        {loading ? (
          <ActivityIndicator
            style={styles.loader}
            color={colors.primary[600]}
          />
        ) : plans.length === 0 ? (
          <Card style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>No repeat jobs yet</Text>
            <Text style={styles.emptyText}>
              Open a completed booking and tap Repeat to add one.
            </Text>
          </Card>
        ) : (
          plans.map((plan) => (
            <Card key={plan.id} style={styles.card}>
              <View style={styles.planHeader}>
                <Text style={styles.planTitle}>{plan.title}</Text>
                <Text style={styles.planState}>
                  {plan.isActive ? 'Active' : 'Paused'}
                </Text>
              </View>
              <Text style={styles.planMeta}>
                Every {plan.intervalDays} days ·{' '}
                {plan.isActive
                  ? `next on ${new Date(plan.nextRunAt).toLocaleDateString()}`
                  : 'paused'}{' '}
                · {plan.autoBook ? 'books automatically' : 'reminder only'}
              </Text>
              <View style={styles.planActions}>
                <Button
                  title={plan.autoBook ? 'Ask me first' : 'Book for me'}
                  variant="outline"
                  size="sm"
                  onPress={() =>
                    void changePlan(plan, { autoBook: !plan.autoBook })
                  }
                />
                <Button
                  title={plan.isActive ? 'Pause' : 'Resume'}
                  variant="outline"
                  size="sm"
                  onPress={() =>
                    void changePlan(plan, { isActive: !plan.isActive })
                  }
                />
                <Button
                  title="Stop"
                  variant="ghost"
                  size="sm"
                  onPress={() => stopPlan(plan)}
                />
              </View>
            </Card>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background.secondary },
  content: { padding: spacing.lg, paddingBottom: spacing['3xl'] },
  back: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.xs,
  },
  backText: {
    color: colors.primary[700],
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
  },
  heroIcon: {
    width: 52,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.xl,
    borderRadius: 26,
    backgroundColor: colors.primary[50],
  },
  eyebrow: {
    marginTop: spacing.md,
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
    lineHeight: 21,
  },
  card: { marginBottom: spacing.md, padding: spacing.md },
  cardTitle: {
    color: colors.text.primary,
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
  },
  sectionTop: { marginTop: spacing.lg },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border.light,
    borderRadius: borderRadius.full,
    backgroundColor: colors.white,
  },
  chipActive: {
    borderColor: colors.primary[500],
    backgroundColor: colors.primary[50],
  },
  chipText: { color: colors.text.secondary, fontSize: fontSize.xs },
  chipTextActive: {
    color: colors.primary[700],
    fontWeight: fontWeight.semibold,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.sm,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border.light,
    borderRadius: borderRadius.lg,
  },
  optionActive: {
    borderColor: colors.primary[500],
    backgroundColor: colors.primary[50],
  },
  optionText: { flex: 1 },
  optionTitle: {
    color: colors.text.primary,
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
  },
  optionHint: {
    marginTop: 2,
    color: colors.text.tertiary,
    fontSize: fontSize.xs,
    lineHeight: 16,
  },
  saveButton: { marginTop: spacing.lg },
  loader: { marginTop: spacing.xl },
  emptyCard: { padding: spacing.lg, alignItems: 'center' },
  emptyTitle: {
    color: colors.text.primary,
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
  },
  emptyText: {
    marginTop: spacing.xs,
    color: colors.text.secondary,
    fontSize: fontSize.sm,
    textAlign: 'center',
  },
  planHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  planTitle: {
    flex: 1,
    color: colors.text.primary,
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
  },
  planState: {
    color: colors.primary[600],
    fontSize: fontSize.xs,
    fontWeight: fontWeight.bold,
  },
  planMeta: {
    marginTop: spacing.xs,
    color: colors.text.secondary,
    fontSize: fontSize.xs,
    lineHeight: 18,
  },
  planActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
});
