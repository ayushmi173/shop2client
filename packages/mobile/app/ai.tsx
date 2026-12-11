import React from 'react';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../src/lib/api';
import { Button, Card } from '../src/components/ui';
import { useAiIntakeStore } from '../src/stores/ai-intake';
import { colors } from '../src/theme/colors';
import {
  borderRadius,
  fontSize,
  fontWeight,
  spacing,
} from '../src/theme/spacing';

interface IntakeResult {
  professionSlug: string | null;
  confidenceBand: 'LOW' | 'MEDIUM' | 'HIGH';
  summary: string;
  urgency: 'NORMAL' | 'URGENT' | 'EMERGENCY';
  questions: string[];
  profession: { id: string; name: string; slug: string } | null;
  safetyMessage: string | null;
  provider: 'rules' | 'ollama';
  usedFallback: boolean;
}

const EXAMPLES = [
  'Bathroom ka tap leak ho raha hai',
  'कमरे का पंखा नहीं चल रहा',
  'My AC is not cooling',
];

export default function AiIntakeScreen() {
  const setDraft = useAiIntakeStore((state) => state.setDraft);
  const [text, setText] = React.useState('');
  const [result, setResult] = React.useState<IntakeResult | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState('');

  const interpret = async () => {
    if (text.trim().length < 3 || loading) return;
    setLoading(true);
    setError('');
    setResult(null);
    try {
      const response = await api.post<IntakeResult>('/ai/intake', {
        text: text.trim(),
        language: 'auto',
      });
      if (!response.data) throw new Error('No suggestion was returned.');
      setResult(response.data);
    } catch (requestError: any) {
      setError(
        requestError?.error?.message ||
          'Could not understand that yet. Try regular search.',
      );
    } finally {
      setLoading(false);
    }
  };

  const findProfessionals = () => {
    setDraft(result?.summary ?? text.trim());
    if (!result?.professionSlug) {
      router.push({ pathname: '/workers', params: { aiDraft: '1' } });
      return;
    }
    router.push({
      pathname: '/workers',
      params: { profession: result.professionSlug, aiDraft: '1' },
    });
  };

  const chooseAnotherService = () => {
    if (result) setDraft(result.summary);
    router.push({ pathname: '/workers', params: { aiDraft: '1' } });
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <Pressable style={styles.back} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={20} color={colors.primary[700]} />
          <Text style={styles.backText}>Back</Text>
        </Pressable>
        <View style={styles.heroIcon}>
          <Ionicons name="sparkles" size={25} color={colors.primary[700]} />
        </View>
        <Text style={styles.eyebrow}>MISTRIPE AI</Text>
        <Text style={styles.title}>What needs fixing?</Text>
        <Text style={styles.subtitle}>
          Describe it in your own words. You can use Hindi, Hinglish, or
          English.
        </Text>

        <TextInput
          value={text}
          onChangeText={setText}
          multiline
          maxLength={600}
          placeholder="For example: bathroom ka tap leak ho raha hai…"
          placeholderTextColor={colors.text.tertiary}
          style={styles.input}
          textAlignVertical="top"
          accessibilityLabel="Describe the service problem"
        />
        <Text style={styles.counter}>{text.length}/600</Text>

        <View style={styles.examples}>
          {EXAMPLES.map((example) => (
            <Pressable
              key={example}
              onPress={() => setText(example)}
              style={styles.example}
            >
              <Text style={styles.exampleText}>{example}</Text>
            </Pressable>
          ))}
        </View>

        <Button
          title={loading ? 'Understanding…' : 'Help me find the right pro'}
          onPress={() => void interpret()}
          disabled={text.trim().length < 3 || loading}
          loading={loading}
          fullWidth
        />
        <Text style={styles.privacyNote}>
          Your description is used to suggest a service. It is not saved as an
          AI chat.
        </Text>

        {loading && (
          <ActivityIndicator
            style={styles.loader}
            color={colors.primary[600]}
          />
        )}
        {!!error && <Text style={styles.error}>{error}</Text>}

        {result && (
          <Card variant="outlined" style={styles.resultCard}>
            <View style={styles.resultHeader}>
              <Text style={styles.resultEyebrow}>SUGGESTED MATCH</Text>
              <View style={styles.modePill}>
                <Text style={styles.modeText}>
                  {result.provider === 'ollama' ? 'Local AI' : 'Smart match'}
                </Text>
              </View>
            </View>
            <Text style={styles.summary}>{result.summary}</Text>
            <Text style={styles.originalLabel}>You described</Text>
            <Text style={styles.originalText}>{text}</Text>
            {result.profession ? (
              <View style={styles.professionRow}>
                <Ionicons
                  name="construct-outline"
                  size={20}
                  color={colors.primary[600]}
                />
                <Text style={styles.professionName}>
                  {result.profession.name}
                </Text>
              </View>
            ) : (
              <Text style={styles.uncertain}>
                I’m not sure which service fits yet. Add a little more detail or
                browse services.
              </Text>
            )}
            {result.urgency !== 'NORMAL' && (
              <View
                style={[
                  styles.alert,
                  result.urgency === 'EMERGENCY' && styles.emergency,
                ]}
              >
                <Ionicons
                  name={
                    result.urgency === 'EMERGENCY'
                      ? 'warning-outline'
                      : 'time-outline'
                  }
                  size={18}
                  color={
                    result.urgency === 'EMERGENCY'
                      ? colors.error[700]
                      : colors.warning[700]
                  }
                />
                <Text style={styles.alertText}>
                  {result.safetyMessage ||
                    (result.urgency === 'URGENT'
                      ? 'This may need prompt attention. Confirm timing directly with the professional.'
                      : '')}
                </Text>
                {result.urgency === 'EMERGENCY' && (
                  <Pressable onPress={() => void Linking.openURL('tel:112')}>
                    <Text style={styles.callEmergency}>Call 112</Text>
                  </Pressable>
                )}
              </View>
            )}
            {result.questions.map((question) => (
              <Text key={question} style={styles.question}>
                {question}
              </Text>
            ))}
            <Button
              title={
                result.profession
                  ? `See ${result.profession.name}s`
                  : 'Browse all services'
              }
              onPress={findProfessionals}
              fullWidth
              style={styles.findButton}
            />
            <Pressable
              style={styles.editButton}
              onPress={() => setResult(null)}
            >
              <Text style={styles.editText}>Edit my description</Text>
            </Pressable>
            {!!result.profession && (
              <Pressable
                style={styles.editButton}
                onPress={chooseAnotherService}
              >
                <Text style={styles.editText}>Choose a different service</Text>
              </Pressable>
            )}
          </Card>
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
  input: {
    minHeight: 138,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border.light,
    borderRadius: borderRadius.xl,
    backgroundColor: colors.white,
    color: colors.text.primary,
    fontSize: fontSize.base,
    lineHeight: 23,
  },
  counter: {
    alignSelf: 'flex-end',
    marginTop: spacing.xs,
    color: colors.text.tertiary,
    fontSize: fontSize.xs,
  },
  examples: { gap: spacing.sm, marginVertical: spacing.md },
  example: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border.light,
    borderRadius: borderRadius.full,
    backgroundColor: colors.white,
  },
  exampleText: { color: colors.text.secondary, fontSize: fontSize.xs },
  privacyNote: {
    marginTop: spacing.sm,
    color: colors.text.tertiary,
    fontSize: fontSize.xs,
    lineHeight: 17,
    textAlign: 'center',
  },
  loader: { marginTop: spacing.lg },
  error: {
    marginTop: spacing.md,
    color: colors.error[700],
    fontSize: fontSize.sm,
    textAlign: 'center',
  },
  resultCard: {
    marginTop: spacing.xl,
    padding: spacing.md,
    backgroundColor: colors.white,
  },
  resultHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  resultEyebrow: {
    color: colors.text.tertiary,
    fontSize: fontSize.xs,
    fontWeight: fontWeight.bold,
    letterSpacing: 0.8,
  },
  modePill: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: borderRadius.full,
    backgroundColor: colors.primary[50],
  },
  modeText: {
    color: colors.primary[700],
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
  },
  summary: {
    marginTop: spacing.md,
    color: colors.text.primary,
    fontSize: fontSize.sm,
    lineHeight: 21,
  },
  originalLabel: {
    marginTop: spacing.md,
    color: colors.text.tertiary,
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
  },
  originalText: {
    marginTop: spacing.xs,
    color: colors.text.secondary,
    fontSize: fontSize.sm,
    lineHeight: 20,
  },
  professionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  professionName: {
    color: colors.primary[700],
    fontSize: fontSize.lg,
    fontWeight: fontWeight.bold,
  },
  uncertain: {
    marginTop: spacing.md,
    color: colors.text.secondary,
    fontSize: fontSize.sm,
    lineHeight: 20,
  },
  alert: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    marginTop: spacing.md,
    padding: spacing.sm,
    borderRadius: borderRadius.md,
    backgroundColor: colors.warning[50],
  },
  emergency: { backgroundColor: colors.error[50] },
  alertText: {
    flex: 1,
    color: colors.text.primary,
    fontSize: fontSize.xs,
    lineHeight: 18,
  },
  callEmergency: {
    color: colors.error[700],
    fontSize: fontSize.xs,
    fontWeight: fontWeight.bold,
  },
  question: {
    marginTop: spacing.md,
    color: colors.text.secondary,
    fontSize: fontSize.sm,
  },
  findButton: { marginTop: spacing.lg },
  editButton: {
    alignSelf: 'center',
    marginTop: spacing.md,
    padding: spacing.sm,
  },
  editText: {
    color: colors.primary[600],
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
  },
});
