import React from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
} from 'expo-audio';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../src/lib/api';
import { Button, Card } from '../src/components/ui';
import { useAiIntakeStore } from '../src/stores/ai-intake';
import { useTranslation } from '../src/hooks/useTranslation';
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
  troubleshooting?: {
    id: string;
    professionSlug: string;
    caution: string | null;
    steps: Array<{ title: string; detail: string }>;
    followUp: string;
    sources: string[];
    reviewedOn: string;
  } | null;
  troubleshootingNote?: string | null;
  safetyMessage: string | null;
  provider: 'rules' | 'ollama';
  usedFallback: boolean;
  transcript?: string | null;
  photoSummary?: string | null;
  photo?: string | null;
}

const MAX_AUDIO_SECONDS = 60;

const EXAMPLES = [
  'Bathroom ka tap leak ho raha hai',
  'कमरे का पंखा नहीं चल रहा',
  'My AC is not cooling',
];

export default function AiIntakeScreen() {
  const { language, setLanguage } = useTranslation();
  const aiLanguage = language === 'hi' ? 'hi' : 'en';
  const setDraft = useAiIntakeStore((state) => state.setDraft);
  const setSitePhoto = useAiIntakeStore((state) => state.setSitePhoto);
  const [text, setText] = React.useState('');
  const [result, setResult] = React.useState<IntakeResult | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState('');
  const [photo, setPhoto] = React.useState<string | null>(null);
  const [photoBusy, setPhotoBusy] = React.useState(false);
  const [audio, setAudio] = React.useState<{
    base64: string;
    mime: string;
  } | null>(null);
  const [recording, setRecording] = React.useState(false);
  const [recordSeconds, setRecordSeconds] = React.useState(0);
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);

  React.useEffect(() => {
    if (!recording) return;
    const timer = setInterval(() => {
      setRecordSeconds((seconds) => {
        if (seconds + 1 >= MAX_AUDIO_SECONDS) {
          void stopRecording();
          return MAX_AUDIO_SECONDS;
        }
        return seconds + 1;
      });
    }, 1000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recording]);

  const pickPhoto = async () => {
    if (photoBusy) return;
    setPhotoBusy(true);
    setError('');
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      const options: ImagePicker.ImagePickerOptions = {
        mediaTypes: ['images'],
        quality: 0.45,
        base64: true,
        allowsEditing: false,
      };
      const picked = permission.granted
        ? await ImagePicker.launchCameraAsync(options)
        : await ImagePicker.launchImageLibraryAsync(options);
      const asset = picked.canceled ? null : picked.assets?.[0];
      if (asset?.base64) {
        setPhoto(
          `data:${asset.mimeType || 'image/jpeg'};base64,${asset.base64}`,
        );
      }
    } catch {
      setError('Could not read that photo. Try another one.');
    } finally {
      setPhotoBusy(false);
    }
  };

  const stopRecording = async () => {
    try {
      await recorder.stop();
      setRecording(false);
      const uri = recorder.uri;
      if (!uri) return;
      const file = await fetch(uri);
      const blob = await file.blob();
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () =>
          resolve(String(reader.result || '').split(',')[1] ?? '');
        reader.onerror = () => reject(new Error('Could not read the audio'));
        reader.readAsDataURL(blob);
      });
      if (base64) {
        setAudio({
          base64,
          mime: Platform.OS === 'web' ? 'audio/webm' : 'audio/m4a',
        });
      }
    } catch {
      setRecording(false);
      setError('Could not read the voice note. Try again.');
    }
  };

  const startRecording = async () => {
    setError('');
    try {
      const permission = await requestRecordingPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          'Permission needed',
          'Allow the microphone to describe the problem by voice.',
        );
        return;
      }
      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });
      await recorder.prepareToRecordAsync();
      setRecordSeconds(0);
      setRecording(true);
      recorder.record();
    } catch {
      setRecording(false);
      setError('The microphone is not available. Type the problem instead.');
    }
  };

  const canSubmit = text.trim().length >= 3 || Boolean(photo) || Boolean(audio);

  const interpret = async () => {
    if (!canSubmit || loading) return;
    setLoading(true);
    setError('');
    setResult(null);
    try {
      const endpoint = photo || audio ? '/ai/intake/media' : '/ai/intake';
      const response = await api.post<IntakeResult>(endpoint, {
        ...(text.trim() ? { text: text.trim() } : {}),
        ...(photo ? { photo } : {}),
        ...(audio ? { audio: audio.base64, audioMime: audio.mime } : {}),
        language: aiLanguage,
      });
      if (!response.data) throw new Error('No suggestion was returned.');
      setResult(response.data);
      setSitePhoto(photo);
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
    setSitePhoto(photo);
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

  const hasAttachment = Boolean(photo || audio || recording);

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.topBar}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            hitSlop={8}
            style={styles.back}
            onPress={() => router.back()}
          >
            <Ionicons
              name="chevron-back"
              size={20}
              color={colors.text.primary}
            />
          </Pressable>
          <Text style={styles.topBarTitle}>MistriPe AI</Text>
          <View style={styles.topBarTag}>
            <Ionicons name="sparkles" size={11} color={colors.primary[700]} />
            <Text style={styles.topBarTagText}>Beta</Text>
          </View>
        </View>

        <View style={styles.hero}>
          <View style={styles.heroOrbLarge} />
          <View style={styles.heroOrbSmall} />
          <View style={styles.heroIcon}>
            <Ionicons name="sparkles" size={22} color={colors.primary[700]} />
          </View>
          <Text style={styles.heroTitle}>
            {aiLanguage === 'hi' ? 'क्या ठीक करवाना है?' : 'What needs fixing?'}
          </Text>
          <Text style={styles.heroSubtitle}>
            {aiLanguage === 'hi'
              ? 'अपने शब्दों में समस्या बताइए। हिंदी, Hinglish या English — जवाब आपकी चुनी भाषा में मिलेगा।'
              : 'Describe it in your own words. Hindi, Hinglish or English all work.'}
          </Text>
          {/* Reply language — picked before the first question */}
          <View
            style={styles.langRow}
            accessibilityRole="radiogroup"
            accessibilityLabel="MistriPe AI reply language / भाषा चुनें"
          >
            <Pressable
              accessibilityRole="radio"
              accessibilityState={{ selected: aiLanguage === 'en' }}
              style={[
                styles.langChip,
                aiLanguage === 'en' && styles.langChipActive,
              ]}
              onPress={() => void setLanguage('en')}
            >
              <Text
                style={[
                  styles.langChipText,
                  aiLanguage === 'en' && styles.langChipTextActive,
                ]}
              >
                English
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="radio"
              accessibilityState={{ selected: aiLanguage === 'hi' }}
              style={[
                styles.langChip,
                aiLanguage === 'hi' && styles.langChipActive,
              ]}
              onPress={() => void setLanguage('hi')}
            >
              <Text
                style={[
                  styles.langChipText,
                  aiLanguage === 'hi' && styles.langChipTextActive,
                ]}
              >
                हिंदी
              </Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.composer}>
          <TextInput
            value={text}
            onChangeText={setText}
            multiline
            maxLength={600}
            placeholder={
              aiLanguage === 'hi'
                ? 'उदाहरण: बाथरूम का नल लीक हो रहा है…'
                : 'For example: bathroom ka tap leak ho raha hai…'
            }
            placeholderTextColor={colors.text.tertiary}
            style={styles.input}
            textAlignVertical="top"
            accessibilityLabel="Describe the service problem"
          />

          {photo && (
            <View style={styles.photoWrap}>
              <Image source={{ uri: photo }} style={styles.photoPreview} />
              <View style={styles.photoText}>
                <Text style={styles.photoTitle}>Photo added</Text>
                <Text style={styles.photoHint} numberOfLines={2}>
                  It goes with the booking so the pro knows what to expect.
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Remove photo"
                hitSlop={8}
                onPress={() => setPhoto(null)}
                style={styles.attachmentRemove}
              >
                <Ionicons
                  name="close"
                  size={14}
                  color={colors.text.secondary}
                />
              </Pressable>
            </View>
          )}

          {audio && !recording && (
            <View style={styles.voiceRow}>
              <Ionicons name="mic" size={14} color={colors.primary[700]} />
              <Text style={styles.voiceText}>Voice note ready</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Remove voice note"
                hitSlop={8}
                onPress={() => setAudio(null)}
              >
                <Text style={styles.voiceRemove}>Remove</Text>
              </Pressable>
            </View>
          )}

          {recording && (
            <View style={styles.recordingRow}>
              <View style={styles.recordingDot} />
              <Text style={styles.recordingText}>
                Listening… {recordSeconds}s / {MAX_AUDIO_SECONDS}s
              </Text>
            </View>
          )}

          <View style={styles.composerBar}>
            <View style={styles.composerTools}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Add a photo"
                disabled={photoBusy}
                onPress={() => void pickPhoto()}
                style={styles.toolButton}
              >
                {photoBusy ? (
                  <ActivityIndicator size="small" color={colors.primary[700]} />
                ) : (
                  <Ionicons
                    name="camera-outline"
                    size={20}
                    color={colors.primary[700]}
                  />
                )}
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  recording ? 'Stop recording' : 'Record a voice note'
                }
                onPress={() =>
                  recording ? void stopRecording() : void startRecording()
                }
                style={[
                  styles.toolButton,
                  recording && styles.toolButtonRecording,
                ]}
              >
                <Ionicons
                  name={recording ? 'stop' : 'mic-outline'}
                  size={20}
                  color={recording ? colors.error[700] : colors.primary[700]}
                />
              </Pressable>
            </View>
            <View style={styles.composerRight}>
              <Text style={styles.counter}>{text.length}/600</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Find the right pro"
                accessibilityState={{ disabled: !canSubmit || loading }}
                disabled={!canSubmit || loading}
                onPress={() => void interpret()}
                style={[
                  styles.sendButton,
                  (!canSubmit || loading) && styles.sendButtonDisabled,
                ]}
              >
                {loading ? (
                  <ActivityIndicator size="small" color={colors.white} />
                ) : (
                  <Ionicons name="arrow-up" size={20} color={colors.white} />
                )}
              </Pressable>
            </View>
          </View>
        </View>

        <View style={styles.tryRow}>
          <Ionicons
            name="bulb-outline"
            size={13}
            color={colors.text.tertiary}
          />
          <Text style={styles.tryLabel}>Try one of these</Text>
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.examples}
        >
          {EXAMPLES.map((example) => (
            <Pressable
              key={example}
              onPress={() => setText(example)}
              style={styles.example}
            >
              <Text style={styles.exampleText} numberOfLines={1}>
                {example}
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        <View style={styles.privacy}>
          <Ionicons
            name="lock-closed-outline"
            size={12}
            color={colors.text.tertiary}
          />
          <Text style={styles.privacyNote}>
            Your description just suggests a service. It is not saved as an AI
            chat.
          </Text>
        </View>

        {!!error && (
          <View style={styles.errorBox}>
            <Ionicons
              name="alert-circle-outline"
              size={16}
              color={colors.error[700]}
            />
            <Text style={styles.error}>{error}</Text>
          </View>
        )}

        {!result && !loading && (
          <View style={styles.hintCard}>
            <View style={styles.hintRow}>
              <View style={styles.hintIcon}>
                <Ionicons
                  name="chatbubble-ellipses-outline"
                  size={16}
                  color={colors.primary[600]}
                />
              </View>
              <Text style={styles.hintText}>
                Say what is broken and when you need it fixed.
              </Text>
            </View>
            <View style={styles.hintDivider} />
            <View style={styles.hintRow}>
              <View style={styles.hintIcon}>
                <Ionicons
                  name="people-outline"
                  size={16}
                  color={colors.primary[600]}
                />
              </View>
              <Text style={styles.hintText}>
                We match you with local pros who do that work.
              </Text>
            </View>
          </View>
        )}

        {result && (
          <Card variant="outlined" style={styles.resultCard}>
            <View style={styles.resultHeader}>
              <View style={styles.resultTitleRow}>
                <View style={styles.resultSpark}>
                  <Ionicons
                    name="sparkles"
                    size={13}
                    color={colors.primary[700]}
                  />
                </View>
                <Text style={styles.resultEyebrow}>Suggested match</Text>
              </View>
              <View style={styles.modePill}>
                <Text style={styles.modeText}>
                  {result.provider === 'ollama' ? 'Local AI' : 'Smart match'}
                </Text>
              </View>
            </View>

            <Text style={styles.summary}>{result.summary}</Text>

            <View style={styles.quote}>
              <Text style={styles.originalLabel}>You described</Text>
              <Text style={styles.originalText}>
                {result.transcript || text || 'The photo you added'}
              </Text>
              {!!result.transcript && (
                <Text style={styles.sourceNote}>From your voice note</Text>
              )}
              {!!result.photoSummary && (
                <Text style={styles.sourceNote}>
                  Photo: {result.photoSummary}
                </Text>
              )}
            </View>

            {result.profession ? (
              <View style={styles.professionTile}>
                <View style={styles.professionIcon}>
                  <Ionicons name="construct" size={20} color={colors.white} />
                </View>
                <View style={styles.professionBody}>
                  <Text style={styles.professionCaption}>
                    Recommended service
                  </Text>
                  <Text style={styles.professionName}>
                    {result.profession.name}
                  </Text>
                </View>
                {result.confidenceBand === 'HIGH' && (
                  <View style={styles.confidencePill}>
                    <Text style={styles.confidenceText}>Strong match</Text>
                  </View>
                )}
              </View>
            ) : (
              <Text style={styles.uncertain}>
                I’m not sure which service fits yet. Add a little more detail or
                browse services.
              </Text>
            )}

            {result.troubleshooting && (
              <View style={styles.guide}>
                <View style={styles.guideHeader}>
                  <Ionicons
                    name="bulb-outline"
                    size={16}
                    color={colors.success[700]}
                  />
                  <Text style={styles.guideTitle}>
                    Try these safe steps first
                  </Text>
                </View>
                <Text style={styles.guideIntro}>
                  General AI suggestions, not a diagnosis. Stop if anything
                  feels unsafe.
                </Text>
                {!!result.troubleshooting.caution && (
                  <View style={styles.guideCaution}>
                    <Ionicons
                      name="warning-outline"
                      size={14}
                      color={colors.warning[700]}
                    />
                    <Text style={styles.guideCautionText}>
                      {result.troubleshooting.caution}
                    </Text>
                  </View>
                )}
                {result.troubleshooting.steps.map((step, index) => (
                  <View key={step.title} style={styles.guideStep}>
                    <View style={styles.guideStepNumber}>
                      <Text style={styles.guideStepNumberText}>
                        {index + 1}
                      </Text>
                    </View>
                    <View style={styles.guideStepBody}>
                      <Text style={styles.guideStepTitle}>{step.title}</Text>
                      <Text style={styles.guideStepDetail}>{step.detail}</Text>
                    </View>
                  </View>
                ))}
                <Text style={styles.guideFollowUp}>
                  {result.troubleshooting.followUp}
                </Text>
              </View>
            )}

            {!result.troubleshooting && result.troubleshootingNote && (
              <View style={styles.troubleNote}>
                <Text style={styles.troubleNoteText}>
                  {result.troubleshootingNote}
                </Text>
              </View>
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

            {result.questions.length > 0 && (
              <View style={styles.questions}>
                {result.questions.map((question) => (
                  <View key={question} style={styles.questionRow}>
                    <Ionicons
                      name="help-circle-outline"
                      size={15}
                      color={colors.text.tertiary}
                    />
                    <Text style={styles.question}>{question}</Text>
                  </View>
                ))}
              </View>
            )}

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

            <View style={styles.resultLinks}>
              <Pressable
                style={styles.editButton}
                onPress={() => setResult(null)}
              >
                <Ionicons
                  name="pencil-outline"
                  size={14}
                  color={colors.primary[600]}
                />
                <Text style={styles.editText}>Edit description</Text>
              </Pressable>
              {!!result.profession && (
                <Pressable
                  style={styles.editButton}
                  onPress={chooseAnotherService}
                >
                  <Ionicons
                    name="swap-horizontal-outline"
                    size={14}
                    color={colors.primary[600]}
                  />
                  <Text style={styles.editText}>Different service</Text>
                </Pressable>
              )}
            </View>
          </Card>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background.secondary },
  content: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing['3xl'],
  },

  /* Top bar */
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  back: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border.light,
  },
  topBarTitle: {
    flex: 1,
    color: colors.text.primary,
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
  },
  topBarTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: borderRadius.full,
    backgroundColor: colors.primary[50],
  },
  topBarTagText: {
    color: colors.primary[700],
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
  },

  /* Hero */
  hero: {
    marginTop: spacing.lg,
    padding: spacing.lg,
    borderRadius: borderRadius['2xl'],
    backgroundColor: colors.primary[600],
    overflow: 'hidden',
  },
  heroOrbLarge: {
    position: 'absolute',
    width: 160,
    height: 160,
    borderRadius: 80,
    right: -50,
    top: -60,
    backgroundColor: colors.primary[500],
    opacity: 0.55,
  },
  heroOrbSmall: {
    position: 'absolute',
    width: 90,
    height: 90,
    borderRadius: 45,
    right: 40,
    bottom: -48,
    backgroundColor: colors.primary[700],
    opacity: 0.6,
  },
  heroIcon: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 22,
    backgroundColor: colors.white,
  },
  heroTitle: {
    marginTop: spacing.md,
    color: colors.white,
    fontSize: fontSize['2xl'],
    fontWeight: fontWeight.bold,
    letterSpacing: -0.3,
  },
  heroSubtitle: {
    marginTop: spacing.xs,
    color: colors.primary[100],
    fontSize: fontSize.sm,
    lineHeight: 20,
  },
  langRow: {
    marginTop: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  langChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.full,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.45)',
    backgroundColor: 'transparent',
  },
  langChipActive: {
    backgroundColor: colors.white,
    borderColor: colors.white,
  },
  langChipText: {
    color: colors.white,
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
  },
  langChipTextActive: {
    color: colors.primary[700],
  },

  /* Composer */
  composer: {
    marginTop: spacing.lg,
    padding: spacing.sm,
    borderRadius: borderRadius['2xl'],
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border.light,
    shadowColor: colors.secondary[900],
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  input: {
    minHeight: 120,
    paddingHorizontal: spacing.sm,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
    color: colors.text.primary,
    fontSize: fontSize.base,
    lineHeight: 23,
  },
  composerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingTop: spacing.xs,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border.light,
  },
  composerTools: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingLeft: spacing.xs,
  },
  toolButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary[50],
  },
  toolButtonRecording: {
    backgroundColor: colors.error[50],
  },
  composerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingRight: spacing.xs,
  },
  counter: {
    color: colors.text.tertiary,
    fontSize: fontSize.xs,
  },
  sendButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary[600],
  },
  sendButtonDisabled: {
    backgroundColor: colors.primary[200],
  },
  recordingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.error[50],
  },
  recordingDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.error[500],
  },
  recordingText: {
    color: colors.error[700],
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
  },
  voiceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    alignSelf: 'flex-start',
    marginBottom: spacing.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    borderRadius: borderRadius.full,
    backgroundColor: colors.primary[50],
  },
  voiceText: {
    color: colors.primary[700],
    fontSize: fontSize.xs,
    fontWeight: fontWeight.medium,
  },
  voiceRemove: {
    marginLeft: spacing.xs,
    color: colors.text.secondary,
    fontSize: fontSize.xs,
  },

  /* Photo attachment */
  photoWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.sm,
    padding: spacing.sm,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.background.secondary,
  },
  photoPreview: { width: 56, height: 56, borderRadius: borderRadius.md },
  photoText: { flex: 1 },
  photoTitle: {
    color: colors.text.primary,
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
  },
  photoHint: {
    marginTop: 2,
    color: colors.text.tertiary,
    fontSize: fontSize.xs,
    lineHeight: 16,
  },
  attachmentRemove: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.white,
  },

  /* Examples */
  tryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
  },
  tryLabel: {
    color: colors.text.tertiary,
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
    letterSpacing: 0.3,
  },
  examples: { gap: spacing.sm, paddingRight: spacing.lg },
  example: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border.light,
    borderRadius: borderRadius.full,
    backgroundColor: colors.white,
    maxWidth: 280,
  },
  exampleText: { color: colors.text.secondary, fontSize: fontSize.xs },

  /* Privacy */
  privacy: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    marginTop: spacing.md,
  },
  privacyNote: {
    flex: 1,
    color: colors.text.tertiary,
    fontSize: fontSize.xs,
    lineHeight: 16,
  },

  /* Error */
  errorBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    marginTop: spacing.md,
    padding: spacing.sm,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.error[50],
  },
  error: {
    flex: 1,
    color: colors.error[700],
    fontSize: fontSize.sm,
    lineHeight: 19,
  },

  /* How it helps */
  hintCard: {
    marginTop: spacing.lg,
    padding: spacing.md,
    borderRadius: borderRadius['2xl'],
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border.light,
  },
  hintRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  hintIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary[50],
  },
  hintText: {
    flex: 1,
    color: colors.text.secondary,
    fontSize: fontSize.sm,
    lineHeight: 19,
  },
  hintDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border.light,
    marginVertical: spacing.sm,
  },

  /* Result */
  resultCard: {
    marginTop: spacing.lg,
    padding: spacing.md,
    backgroundColor: colors.white,
    borderRadius: borderRadius['2xl'],
  },
  resultHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  resultTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  resultSpark: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary[50],
  },
  resultEyebrow: {
    color: colors.text.secondary,
    fontSize: fontSize.xs,
    fontWeight: fontWeight.bold,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  modePill: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: borderRadius.full,
    backgroundColor: colors.background.tertiary,
  },
  modeText: {
    color: colors.text.secondary,
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
  },
  summary: {
    marginTop: spacing.md,
    color: colors.text.primary,
    fontSize: fontSize.sm,
    lineHeight: 21,
  },
  quote: {
    marginTop: spacing.md,
    paddingLeft: spacing.md,
    borderLeftWidth: 2,
    borderLeftColor: colors.primary[200],
  },
  originalLabel: {
    color: colors.text.tertiary,
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
  },
  originalText: {
    marginTop: 2,
    color: colors.text.secondary,
    fontSize: fontSize.sm,
    lineHeight: 20,
  },
  sourceNote: {
    marginTop: spacing.xs,
    color: colors.text.tertiary,
    fontSize: fontSize.xs,
  },
  professionTile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: spacing.md,
    padding: spacing.md,
    borderRadius: borderRadius.xl,
    backgroundColor: colors.primary[50],
    borderWidth: 1,
    borderColor: colors.primary[100],
  },
  professionIcon: {
    width: 42,
    height: 42,
    borderRadius: borderRadius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary[600],
  },
  professionBody: { flex: 1 },
  professionCaption: {
    color: colors.primary[700],
    fontSize: fontSize.xs,
    fontWeight: fontWeight.medium,
  },
  professionName: {
    marginTop: 1,
    color: colors.text.primary,
    fontSize: fontSize.lg,
    fontWeight: fontWeight.bold,
  },
  confidencePill: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: borderRadius.full,
    backgroundColor: colors.success[50],
  },
  confidenceText: {
    color: colors.success[700],
    fontSize: 10,
    fontWeight: fontWeight.semibold,
  },
  uncertain: {
    marginTop: spacing.md,
    color: colors.text.secondary,
    fontSize: fontSize.sm,
    lineHeight: 20,
  },
  troubleNote: {
    marginTop: spacing.md,
    padding: spacing.sm,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.border.light,
    backgroundColor: colors.background.secondary,
  },
  troubleNoteText: {
    color: colors.text.secondary,
    fontSize: fontSize.xs,
    lineHeight: 18,
  },
  guide: {
    marginTop: spacing.md,
    padding: spacing.md,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: '#A7F3D0',
    backgroundColor: '#F0FDF9',
  },
  guideHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  guideTitle: {
    color: '#064E3B',
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
  },
  guideIntro: {
    marginTop: spacing.xs,
    color: colors.text.secondary,
    fontSize: fontSize.xs,
    lineHeight: 18,
  },
  guideCaution: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs,
    marginTop: spacing.sm,
    padding: spacing.sm,
    borderRadius: borderRadius.md,
    backgroundColor: colors.warning[50],
  },
  guideCautionText: {
    flex: 1,
    color: '#78350F',
    fontSize: fontSize.xs,
    lineHeight: 18,
  },
  guideStep: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  guideStepNumber: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#D1FAE5',
  },
  guideStepNumberText: {
    color: '#065F46',
    fontSize: 11,
    fontWeight: fontWeight.semibold,
  },
  guideStepBody: { flex: 1 },
  guideStepTitle: {
    color: colors.text.primary,
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
  },
  guideStepDetail: {
    marginTop: 2,
    color: colors.text.secondary,
    fontSize: fontSize.xs,
    lineHeight: 18,
  },
  guideFollowUp: {
    marginTop: spacing.md,
    padding: spacing.sm,
    borderRadius: borderRadius.md,
    backgroundColor: '#D1FAE5',
    color: '#065F46',
    fontSize: fontSize.xs,
    fontWeight: fontWeight.medium,
    lineHeight: 18,
  },
  alert: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    marginTop: spacing.md,
    padding: spacing.sm,
    borderRadius: borderRadius.lg,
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
  questions: { gap: spacing.sm, marginTop: spacing.md },
  questionRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs,
  },
  question: {
    flex: 1,
    color: colors.text.secondary,
    fontSize: fontSize.sm,
    lineHeight: 20,
  },
  findButton: { marginTop: spacing.lg },
  resultLinks: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: spacing.md,
    marginTop: spacing.sm,
  },
  editButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: spacing.sm,
  },
  editText: {
    color: colors.primary[600],
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
  },
});
