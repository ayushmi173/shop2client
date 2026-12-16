import React from 'react';
import {
  ActivityIndicator,
  Alert,
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
  useAudioRecorder,
} from 'expo-audio';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Avatar, MessageRowSkeleton, ShimmerList } from '../src/components/ui';
import { api } from '../src/lib/api';
import { useAuthStore } from '../src/stores/auth';
import type { WorkerDetail } from '../src/types';
import { useTranslation } from '../src/hooks/useTranslation';
import { colors } from '../src/theme/colors';
import {
  spacing,
  fontSize,
  fontWeight,
  borderRadius,
} from '../src/theme/spacing';

interface ConversationMessage {
  id: string;
  body: string;
  mine: boolean;
  createdAt: string;
  readAt?: string | null;
}

/** Voice notes are stored as "[voice:url|seconds]" like the website. */
function parseVoiceBody(body: string): { url: string; seconds: number } | null {
  const match = body.match(/^\[voice:([^|\]]+)(?:\|(\d+))?\]$/);
  if (!match) return null;
  return { url: match[1], seconds: Number(match[2] || 0) };
}

function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds));
  return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, '0')}`;
}

/** Small player shown inside the bubble for a voice note. */
function VoiceMessage({ url, mine }: { url: string; mine: boolean }) {
  // Voice files require auth; the player source authenticates via query
  // token (backend only accepts it on media paths).
  const [authToken, setAuthToken] = React.useState<string | null>(null);
  React.useEffect(() => {
    let active = true;
    void api.getAccessToken().then((token) => {
      if (active) setAuthToken(token);
    });
    return () => {
      active = false;
    };
  }, []);
  const authedUrl = authToken
    ? `${url}${url.includes('?') ? '&' : '?'}access_token=${encodeURIComponent(
        authToken,
      )}`
    : url;
  const player = useAudioPlayer({ uri: authedUrl });
  const status = useAudioPlayerStatus(player);
  const total = status.duration || 0;
  const progress = total > 0 ? Math.min(1, status.currentTime / total) : 0;

  const toggle = () => {
    if (status.playing) {
      player.pause();
      return;
    }
    if (status.didJustFinish) void player.seekTo(0);
    player.play();
  };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        status.playing ? 'Pause voice message' : 'Play voice message'
      }
      onPress={toggle}
      style={styles.voiceRowInline}
    >
      <View style={[styles.voicePlay, mine && styles.voicePlayMine]}>
        <Ionicons
          name={status.playing ? 'pause' : 'play'}
          size={15}
          color={mine ? colors.primary[700] : colors.white}
        />
      </View>
      <View style={styles.voiceInfo}>
        <View style={[styles.voiceTrack, mine && styles.voiceTrackMine]}>
          <View
            style={[
              styles.voiceFill,
              mine && styles.voiceFillMine,
              { width: `${progress * 100}%` },
            ]}
          />
        </View>
        <Text style={[styles.voiceLabel, mine && styles.voiceLabelMine]}>
          Voice message · {formatDuration(total || 0)}
        </Text>
      </View>
    </Pressable>
  );
}

export default function MessageAaravScreen() {
  const params = useLocalSearchParams<{
    workerId?: string;
    conversationId?: string;
    name?: string;
    participantAvatar?: string;
  }>();
  const workerName = params.name || 'Conversation';
  const [conversationId, setConversationId] = React.useState(
    params.conversationId || '',
  );
  const { language } = useTranslation();
  const [messages, setMessages] = React.useState<ConversationMessage[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');
  const [sending, setSending] = React.useState(false);
  const [messageText, setMessageText] = React.useState('');
  const [recordingVoice, setRecordingVoice] = React.useState(false);
  const [recordSeconds, setRecordSeconds] = React.useState(0);
  const [uploadingVoice, setUploadingVoice] = React.useState(false);
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const [worker, setWorker] = React.useState<WorkerDetail | null>(null);

  React.useEffect(() => {
    if (!recordingVoice) return;
    const timer = setInterval(() => setRecordSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [recordingVoice]);
  const [participantAvatar, setParticipantAvatar] = React.useState(
    params.participantAvatar ?? '',
  );
  const [workerId, setWorkerId] = React.useState(params.workerId ?? '');
  const user = useAuthStore((state) => state.user);
  const appMode = useAuthStore((state) => state.appMode);
  const isWorkerMode = user?.role === 'WORKER' && appMode === 'WORKER';

  // The photo and worker profile id can be missing from the route params (for
  // example when the chat opens from the messages list). The conversation
  // carries both, so read them from the inbox.
  React.useEffect(() => {
    if (!conversationId || isWorkerMode) return;
    api
      .get<
        {
          id: string;
          participant?: {
            avatarUrl?: string | null;
            workerProfileId?: string | null;
          };
        }[]
      >('/messages/conversations')
      .then((response) => {
        const conversation = (response.data ?? []).find(
          (item) => item.id === conversationId,
        );
        const avatar = conversation?.participant?.avatarUrl;
        if (avatar) setParticipantAvatar(avatar);
        const profileId = conversation?.participant?.workerProfileId;
        if (profileId) setWorkerId(profileId);
      })
      .catch(() => {});
  }, [conversationId, isWorkerMode]);

  // The header shows the same facts as the website chat: service and city.
  React.useEffect(() => {
    if (!workerId || isWorkerMode) return;
    api
      .get<WorkerDetail>(`/workers/${workerId}`)
      .then((response) => setWorker(response.data ?? null))
      .catch(() => {});
  }, [workerId, isWorkerMode]);

  const loadMessages = React.useCallback(async (id: string) => {
    try {
      const response = await api.get<ConversationMessage[]>(
        `/messages/conversations/${id}?page=1&limit=100`,
      );
      setMessages(response.data ?? []);
      await api.post(`/messages/conversations/${id}/read`);
      setError('');
    } catch (loadError: any) {
      setError(
        loadError?.error?.message || 'Could not load this conversation.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    const openConversation = async () => {
      setLoading(true);
      try {
        let id = params.conversationId || '';
        if (!id && params.workerId) {
          const response = await api.post<{ id: string }>('/messages/start', {
            workerId: params.workerId,
          });
          id = response.data?.id || '';
        }
        if (!id) {
          if (!cancelled) router.replace('/(tabs)/messages');
          return;
        }
        if (cancelled) return;
        setConversationId(id);
        await loadMessages(id);
      } catch (openError: any) {
        if (!cancelled) {
          setError(
            openError?.error?.message ||
              openError?.message ||
              'Could not open conversation.',
          );
          setLoading(false);
        }
      }
    };
    void openConversation();
    return () => {
      cancelled = true;
    };
  }, [params.conversationId, params.workerId, loadMessages]);

  React.useEffect(() => {
    if (!conversationId) return;
    const poll = setInterval(() => void loadMessages(conversationId), 6000);
    return () => clearInterval(poll);
  }, [conversationId, loadMessages]);

  const primaryProfession =
    worker?.professions?.find((item) => item.isPrimary) ??
    worker?.professions?.[0];
  const headerSubtitle = isWorkerMode
    ? 'Customer'
    : [primaryProfession?.name, worker?.location?.city]
        .filter(Boolean)
        .join(' · ') || 'Local professional';
  const firstName = workerName.split(' ')[0];
  const canOpenProfile = Boolean(workerId) && !isWorkerMode;

  /** Open the professional's profile from the header or a message photo. */
  const openProfile = () => {
    if (!canOpenProfile) return;
    router.push({ pathname: '/worker/[id]', params: { id: workerId } });
  };

  const dayLabel = (value: string) => {
    const date = new Date(value);
    const today = new Date();
    const same =
      date.getDate() === today.getDate() &&
      date.getMonth() === today.getMonth() &&
      date.getFullYear() === today.getFullYear();
    return same
      ? 'Today'
      : new Intl.DateTimeFormat('en-IN', {
          weekday: 'long',
          day: 'numeric',
          month: 'short',
        }).format(date);
  };

  const grouped = React.useMemo(() => {
    const groups: { label: string; items: ConversationMessage[] }[] = [];
    messages.forEach((message) => {
      const label = dayLabel(message.createdAt);
      const last = groups[groups.length - 1];
      if (last && last.label === label) last.items.push(message);
      else groups.push({ label, items: [message] });
    });
    return groups;
  }, [messages]);

  const sendBody = async (body: string) => {
    if (!conversationId) return;
    const response = await api.post<ConversationMessage>(
      `/messages/conversations/${conversationId}`,
      { body },
    );
    if (response.data) setMessages((items) => [...items, response.data!]);
  };

  const sendMessage = async () => {
    const body = messageText.trim();
    if (!body || !conversationId || sending) return;
    setSending(true);
    try {
      await sendBody(body);
      setMessageText('');
    } catch (sendError: any) {
      Alert.alert(
        'Message not sent',
        sendError?.error?.message || 'Please try again.',
      );
    } finally {
      setSending(false);
    }
  };

  const startVoiceMessage = async () => {
    if (recordingVoice || uploadingVoice || !conversationId) return;
    try {
      const permission = await requestRecordingPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          'Permission needed',
          'Allow the microphone to record a voice message.',
        );
        return;
      }
      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });
      await recorder.prepareToRecordAsync();
      setRecordSeconds(0);
      setRecordingVoice(true);
      recorder.record();
    } catch {
      setRecordingVoice(false);
      Alert.alert(
        'Microphone unavailable',
        'Could not start recording. Type the message instead.',
      );
    }
  };

  const cancelVoiceMessage = async () => {
    setRecordingVoice(false);
    setRecordSeconds(0);
    try {
      await recorder.stop();
    } catch {
      // Nothing was recorded.
    }
  };

  const sendVoiceMessage = async () => {
    if (!conversationId || uploadingVoice) return;
    const seconds = Math.max(1, recordSeconds);
    setUploadingVoice(true);
    try {
      await recorder.stop();
      setRecordingVoice(false);
      const uri = recorder.uri;
      if (!uri) throw new Error('No audio was recorded');

      const formData = new FormData();
      if (Platform.OS === 'web') {
        const blob = await (await fetch(uri)).blob();
        formData.append('file', blob, `voice-${Date.now()}.webm`);
      } else {
        formData.append('file', {
          uri,
          name: `voice-${Date.now()}.m4a`,
          type: 'audio/m4a',
        } as unknown as Blob);
      }

      const upload = await api.upload<{ url: string }>(
        '/uploads/voice',
        formData,
      );
      const url = upload.data?.url;
      if (!url) throw new Error('Voice upload failed');
      await sendBody(`[voice:${url}|${seconds}]`);
    } catch {
      Alert.alert('Voice not sent', 'Please try again.');
    } finally {
      setUploadingVoice(false);
      setRecordSeconds(0);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.keyboardView}
      >
        <View style={styles.headerBar}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            hitSlop={8}
            style={styles.backButton}
            onPress={() =>
              router.canGoBack() ? router.back() : router.replace('/workers')
            }
          >
            <Ionicons
              name="chevron-back"
              size={22}
              color={colors.text.primary}
            />
          </Pressable>
          <Pressable
            accessibilityRole={canOpenProfile ? 'button' : undefined}
            accessibilityLabel={
              canOpenProfile ? `View ${workerName}'s profile` : undefined
            }
            disabled={!canOpenProfile}
            onPress={openProfile}
            style={styles.headerIdentity}
          >
            <Avatar
              imageUrl={participantAvatar || worker?.user.avatarUrl}
              firstName={workerName}
              size="sm"
            />
            <View style={styles.headerTextWrap}>
              <View style={styles.headerNameRow}>
                <Text style={styles.headerTitle} numberOfLines={1}>
                  {workerName}
                </Text>
                {worker?.verificationStatus === 'VERIFIED' && (
                  <Ionicons
                    name="checkmark-circle"
                    size={14}
                    color={colors.primary[500]}
                  />
                )}
              </View>
              <Text style={styles.headerSubtitle} numberOfLines={1}>
                {headerSubtitle}
              </Text>
            </View>
          </Pressable>
          {workerId && !isWorkerMode ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Book ${firstName}`}
              style={styles.bookButton}
              onPress={() =>
                router.push({
                  pathname: '/book-service',
                  params: { workerId, name: workerName },
                })
              }
            >
              <Text style={styles.bookButtonText}>Book</Text>
            </Pressable>
          ) : null}
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.messagesContainer,
            !loading &&
              !error &&
              messages.length === 0 &&
              styles.messagesEmptyContainer,
          ]}
          style={styles.messagesScroll}
        >
          {loading ? (
            <ShimmerList count={4} renderItem={() => <MessageRowSkeleton />} />
          ) : error ? (
            <Text style={styles.emptyText}>{error}</Text>
          ) : messages.length ? (
            grouped.map((group) => (
              <View key={group.label} style={styles.dayGroup}>
                <View style={styles.dayDivider}>
                  <View style={styles.dividerLine} />
                  <Text style={styles.dayText}>{group.label}</Text>
                  <View style={styles.dividerLine} />
                </View>

                {group.items.map((msg) => (
                  <View
                    key={msg.id}
                    style={[
                      styles.messageRow,
                      msg.mine ? styles.messageRowMine : styles.messageRowThem,
                    ]}
                  >
                    {!msg.mine && (
                      <Pressable
                        accessibilityRole={
                          canOpenProfile ? 'button' : undefined
                        }
                        accessibilityLabel={
                          canOpenProfile
                            ? `View ${workerName}'s profile`
                            : undefined
                        }
                        hitSlop={6}
                        disabled={!canOpenProfile}
                        onPress={openProfile}
                      >
                        <Avatar
                          imageUrl={participantAvatar || worker?.user.avatarUrl}
                          firstName={workerName}
                          size="xs"
                        />
                      </Pressable>
                    )}
                    <View
                      style={[
                        styles.bubbleWrap,
                        msg.mine
                          ? styles.bubbleWrapMine
                          : styles.bubbleWrapThem,
                      ]}
                    >
                      <View
                        style={[
                          styles.bubble,
                          msg.mine ? styles.bubbleMine : styles.bubbleThem,
                        ]}
                      >
                        {parseVoiceBody(msg.body) ? (
                          <VoiceMessage
                            url={parseVoiceBody(msg.body)!.url}
                            mine={msg.mine}
                          />
                        ) : (
                          <Text
                            style={[
                              styles.bubbleText,
                              msg.mine
                                ? styles.bubbleTextMine
                                : styles.bubbleTextThem,
                            ]}
                          >
                            {msg.body}
                          </Text>
                        )}
                      </View>
                      <View
                        style={[
                          styles.messageMeta,
                          msg.mine && styles.messageMetaMine,
                        ]}
                      >
                        <Text style={styles.messageTime}>
                          {new Date(msg.createdAt).toLocaleTimeString('en-IN', {
                            hour: 'numeric',
                            minute: '2-digit',
                          })}
                        </Text>
                        {msg.mine && (
                          <Ionicons
                            name="checkmark-done"
                            size={13}
                            color={
                              msg.readAt
                                ? colors.primary[600]
                                : colors.text.tertiary
                            }
                          />
                        )}
                      </View>
                    </View>
                    {msg.mine && (
                      <Avatar
                        imageUrl={user?.avatarUrl}
                        firstName={user?.firstName || 'You'}
                        size="xs"
                      />
                    )}
                  </View>
                ))}
              </View>
            ))
          ) : (
            <View style={styles.emptyState}>
              <Avatar
                imageUrl={participantAvatar || worker?.user.avatarUrl}
                firstName={workerName}
                size="lg"
              />
              <Text style={styles.emptyTitle}>No messages yet</Text>
              <Text style={styles.emptyText}>
                Send {firstName} a message to agree the job and the price.
              </Text>
            </View>
          )}
        </ScrollView>

        <View style={styles.safetyTip}>
          <Ionicons
            name="shield-checkmark-outline"
            size={13}
            color={colors.text.tertiary}
          />
          <Text style={styles.safetyText}>
            Keep communication and payments inside MistriPe.
          </Text>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.quickReplies}
          contentContainerStyle={styles.quickReplyContent}
        >
          {(language === 'hi'
            ? [
                'मैं रास्ते में हूँ',
                'आप कब तक आ सकते हैं?',
                'कृपया समस्या की फोटो भेजें',
                'पहुँचने पर कॉल करें',
              ]
            : [
                'When can you arrive?',
                'What is the estimated charge?',
                'On my way',
                'Please share a photo',
              ]
          ).map((chip) => (
            <Pressable
              key={chip}
              onPress={() => setMessageText(chip)}
              style={styles.quickChip}
            >
              <Text style={styles.quickChipText} numberOfLines={1}>
                {chip}
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        <View style={styles.inputBar}>
          {recordingVoice ? (
            <>
              <View style={styles.recordingBox}>
                <View style={styles.recordingDot} />
                <Text style={styles.recordingLabel}>
                  Recording {formatDuration(recordSeconds)}
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Cancel voice message"
                style={styles.cancelVoiceButton}
                onPress={() => void cancelVoiceMessage()}
                disabled={uploadingVoice}
              >
                <Ionicons
                  name="close"
                  size={20}
                  color={colors.text.secondary}
                />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Send voice message"
                style={styles.sendButton}
                onPress={() => void sendVoiceMessage()}
                disabled={uploadingVoice}
              >
                <View style={styles.sendButtonInner}>
                  {uploadingVoice ? (
                    <ActivityIndicator size="small" color={colors.white} />
                  ) : (
                    <Ionicons name="arrow-up" size={18} color={colors.white} />
                  )}
                </View>
              </Pressable>
            </>
          ) : (
            <>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Record voice message"
                style={styles.micButton}
                onPress={() => void startVoiceMessage()}
                disabled={!conversationId || uploadingVoice}
              >
                {uploadingVoice ? (
                  <ActivityIndicator size="small" color={colors.primary[600]} />
                ) : (
                  <Ionicons
                    name="mic-outline"
                    size={20}
                    color={colors.primary[600]}
                  />
                )}
              </Pressable>
              <TextInput
                accessibilityLabel={`Message ${firstName}`}
                style={styles.messageInput}
                placeholder={
                  language === 'hi'
                    ? `${firstName} को संदेश लिखें…`
                    : `Message ${firstName}…`
                }
                placeholderTextColor={colors.text.tertiary}
                value={messageText}
                onChangeText={setMessageText}
                multiline
                numberOfLines={1}
                textAlignVertical="center"
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Send message"
                style={[
                  styles.sendButton,
                  (!messageText.trim() || loading) && styles.sendButtonDisabled,
                ]}
                onPress={() => void sendMessage()}
                disabled={sending || !messageText.trim() || loading}
              >
                <View
                  style={[
                    styles.sendButtonInner,
                    (!messageText.trim() || loading) &&
                      styles.sendButtonInnerDisabled,
                  ]}
                >
                  {sending ? (
                    <ActivityIndicator size="small" color={colors.white} />
                  ) : (
                    <Ionicons name="arrow-up" size={18} color={colors.white} />
                  )}
                </View>
              </Pressable>
            </>
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background.primary,
  },
  keyboardView: {
    flex: 1,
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
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 18,
    backgroundColor: colors.background.secondary,
  },
  headerIdentity: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginLeft: spacing.sm,
  },
  headerTextWrap: { flex: 1 },
  headerNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  bookButton: {
    marginLeft: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.primary[600],
  },
  bookButtonText: {
    color: colors.white,
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
  },
  headerTitle: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
  },
  headerSubtitle: {
    fontSize: fontSize.xs,
    color: colors.text.secondary,
  },
  contactCard: {
    marginHorizontal: spacing.lg,
    marginTop: spacing.lg,
  },
  contactContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
  },
  contactInfo: {
    flex: 1,
  },
  contactNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  contactName: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
  },
  contactRole: {
    fontSize: fontSize.sm,
    color: colors.text.secondary,
    marginTop: 2,
  },
  contactStatus: {
    fontSize: fontSize.xs,
    color: colors.text.secondary,
    marginTop: 2,
  },
  messagesScroll: {
    flex: 1,
    paddingHorizontal: spacing.lg,
  },
  messagesContainer: {
    flexGrow: 1,
    justifyContent: 'flex-end',
    paddingVertical: spacing.lg,
    gap: spacing.lg,
  },
  messagesEmptyContainer: {
    justifyContent: 'center',
  },
  dayGroup: { gap: spacing.md },
  dayDivider: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.xs,
  },
  dividerLine: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border.light,
  },
  dayText: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.medium,
    color: colors.text.tertiary,
  },
  messageRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
  },
  messageRowMine: { justifyContent: 'flex-end' },
  messageRowThem: { justifyContent: 'flex-start' },
  bubbleWrap: { maxWidth: '78%' },
  bubbleWrapMine: { alignItems: 'flex-end' },
  bubbleWrapThem: { alignItems: 'flex-start' },
  bubble: {
    paddingHorizontal: spacing.lg - 2,
    paddingVertical: spacing.sm + 2,
    borderRadius: 18,
  },
  bubbleMine: {
    backgroundColor: colors.primary[600],
    borderBottomRightRadius: 6,
  },
  bubbleThem: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border.light,
    borderBottomLeftRadius: 6,
  },
  bubbleText: {
    fontSize: fontSize.sm,
    lineHeight: 21,
  },
  bubbleTextMine: { color: colors.white },
  bubbleTextThem: { color: colors.text.primary },
  messageMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
    paddingHorizontal: 2,
  },
  messageMetaMine: { justifyContent: 'flex-end' },
  messageTime: {
    fontSize: fontSize.xs,
    color: colors.text.tertiary,
  },
  emptyState: {
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing['2xl'],
    gap: spacing.sm,
  },
  emptyTitle: {
    marginTop: spacing.md,
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
  },
  emptyText: {
    marginTop: spacing.xs,
    fontSize: fontSize.sm,
    color: colors.text.secondary,
    textAlign: 'center',
    lineHeight: 20,
  },
  safetyTip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    marginHorizontal: spacing.lg,
    marginTop: spacing.md,
    borderRadius: borderRadius.full,
    backgroundColor: colors.background.secondary,
  },
  safetyText: {
    flexShrink: 1,
    fontSize: fontSize.xs,
    color: colors.text.tertiary,
  },

  /* Quick replies: fixed height row so the chips never stretch. */
  quickReplies: {
    flexGrow: 0,
    flexShrink: 0,
    height: 48,
    marginTop: spacing.sm,
  },
  quickReplyContent: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  quickChip: {
    flexShrink: 0,
    alignSelf: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: borderRadius.full,
    borderWidth: 1,
    borderColor: colors.border.light,
    backgroundColor: colors.white,
  },
  quickChipText: {
    fontSize: fontSize.xs,
    color: colors.text.secondary,
    fontWeight: fontWeight.medium,
  },
  actionButtons: {
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.lg,
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    backgroundColor: colors.background.primary,
    borderTopWidth: 1,
    borderTopColor: colors.border.light,
    paddingBottom: Platform.OS === 'ios' ? spacing.xl : spacing.lg,
  },
  attachButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.background.secondary,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  messageInput: {
    flex: 1,
    minHeight: 44,
    maxHeight: 96,
    backgroundColor: colors.white,
    borderRadius: borderRadius.full,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm + 1,
    color: colors.text.primary,
    fontSize: fontSize.base,
    lineHeight: 20,
    textAlignVertical: 'center',
    borderWidth: 1,
    borderColor: colors.border.light,
  },
  /* A soft ring around a solid core makes the send button stand out. */
  sendButton: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary[50],
    flexShrink: 0,
  },
  sendButtonDisabled: {
    backgroundColor: colors.background.tertiary,
  },
  sendButtonInner: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary[600],
    shadowColor: colors.primary[900],
    shadowOpacity: 0.3,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  sendButtonInnerDisabled: {
    backgroundColor: colors.primary[200],
    shadowOpacity: 0,
    elevation: 0,
  },
  micButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary[50],
    flexShrink: 0,
  },
  cancelVoiceButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background.tertiary,
    flexShrink: 0,
  },
  recordingBox: {
    flex: 1,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    borderRadius: borderRadius.full,
    backgroundColor: colors.error[50],
    borderWidth: 1,
    borderColor: colors.error[100],
  },
  recordingDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.error[500],
  },
  recordingLabel: {
    color: colors.error[700],
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
  },

  /* Voice note in a bubble */
  voiceRowInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minWidth: 180,
    paddingVertical: 2,
  },
  voicePlay: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary[600],
  },
  voicePlayMine: {
    backgroundColor: colors.white,
  },
  voiceInfo: {
    flex: 1,
    gap: 5,
  },
  voiceTrack: {
    height: 4,
    borderRadius: 2,
    overflow: 'hidden',
    backgroundColor: 'rgba(255,255,255,0.4)',
  },
  voiceTrackMine: {
    backgroundColor: colors.primary[100],
  },
  voiceFill: {
    height: '100%',
    borderRadius: 2,
    backgroundColor: colors.white,
  },
  voiceFillMine: {
    backgroundColor: colors.primary[600],
  },
  voiceLabel: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: fontSize.xs,
  },
  voiceLabelMine: {
    color: colors.text.secondary,
  },
});
