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
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import {
  Avatar,
  MessageRowSkeleton,
  ShimmerList,
} from '../src/components/ui';
import { api } from '../src/lib/api';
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

  const sendMessage = async () => {
    const body = messageText.trim();
    if (!body || !conversationId || sending) return;
    setSending(true);
    try {
      const response = await api.post<ConversationMessage>(
        `/messages/conversations/${conversationId}`,
        { body },
      );
      if (response.data) setMessages((items) => [...items, response.data!]);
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

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.keyboardView}
      >
        <View style={styles.headerBar}>
          <Pressable
            style={styles.backButton}
            onPress={() =>
              router.canGoBack() ? router.back() : router.replace('/workers')
            }
          >
            <Ionicons
              name="chevron-back-outline"
              size={20}
              color={colors.primary[600]}
            />
            <Text style={styles.backText}>{workerName.split(' ')[0]}</Text>
          </Pressable>
          <Text style={styles.headerTitle}>{workerName}</Text>
          <View style={styles.spacer} />
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.messagesContainer}
          style={styles.messagesScroll}
        >
          {loading ? (
            <ShimmerList count={4} renderItem={() => <MessageRowSkeleton />} />
          ) : error ? (
            <Text style={styles.emptyText}>{error}</Text>
          ) : messages.length ? (
            messages.map((msg) => (
              <View
                key={msg.id}
                style={[
                  styles.messageBubbleContainer,
                  msg.mine ? styles.messageBubbleMe : styles.messageBubbleThem,
                ]}
              >
                {!msg.mine && (
                  <Avatar
                    imageUrl={params.participantAvatar}
                    firstName={workerName}
                    size="xs"
                  />
                )}
                <View style={styles.messageContent}>
                  <Text
                    style={[
                      styles.messageText,
                      msg.mine ? styles.messageTextMe : styles.messageTextThem,
                    ]}
                  >
                    {msg.body}
                  </Text>
                  <View style={styles.messageMeta}>
                    <Text style={styles.messageTime}>
                      {new Date(msg.createdAt).toLocaleTimeString('en-IN', {
                        hour: 'numeric',
                        minute: '2-digit',
                      })}
                    </Text>
                    {msg.mine && msg.readAt && (
                      <Ionicons
                        name="checkmark-done"
                        size={14}
                        color={colors.primary[600]}
                      />
                    )}
                  </View>
                </View>
              </View>
            ))
          ) : (
            <View style={styles.emptyState}>
              <Text style={styles.emptyText}>
                No messages yet. Send {workerName.split(' ')[0]} a message to
                get started.
              </Text>
            </View>
          )}
        </ScrollView>

        <View style={styles.safetyTip}>
          <Text style={styles.safetyText}>
            Keep communication and payments safe through MistriPe.
          </Text>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: spacing.md,
            paddingVertical: spacing.xs,
            gap: spacing.xs,
          }}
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
              style={{
                borderRadius: 999,
                borderWidth: 1,
                borderColor: colors.border.light,
                backgroundColor: colors.white,
                paddingHorizontal: spacing.sm,
                paddingVertical: 6,
              }}
            >
              <Text
                style={{
                  fontSize: fontSize.xs,
                  color: colors.text.secondary,
                  fontWeight: fontWeight.medium,
                }}
              >
                {chip}
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        <View style={styles.inputBar}>
          <TextInput
            style={[styles.messageInput, { maxHeight: 80 }]}
            placeholder={
              language === 'hi'
                ? `${workerName.split(' ')[0]} को संदेश लिखें…`
                : `Message ${workerName.split(' ')[0]}…`
            }
            placeholderTextColor={colors.text.tertiary}
            value={messageText}
            onChangeText={setMessageText}
            multiline
            textAlignVertical="center"
          />
          <Pressable
            style={[styles.sendButton, sending && styles.sendButtonDisabled]}
            onPress={() => void sendMessage()}
            disabled={sending || !messageText.trim() || loading}
          >
            <Ionicons name="send-outline" size={20} color={colors.white} />
          </Pressable>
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
  dateDivider: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginVertical: spacing.lg,
    paddingHorizontal: spacing.lg,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: colors.border.light,
  },
  dateText: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.medium,
    color: colors.text.secondary,
  },
  messagesScroll: {
    flex: 1,
    paddingHorizontal: spacing.lg,
  },
  messagesContainer: {
    paddingBottom: spacing.xl,
    gap: spacing.md,
  },
  messageBubbleContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
  },
  messageBubbleMe: {
    flexDirection: 'row-reverse',
  },
  messageBubbleThem: {
    flexDirection: 'row',
  },
  messageContent: {
    maxWidth: '85%',
  },
  messageText: {
    fontSize: fontSize.sm,
    color: colors.text.primary,
    lineHeight: fontSize.sm * 1.5,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.xl,
  },
  messageTextMe: {
    backgroundColor: colors.primary[50],
    color: colors.text.primary,
    alignSelf: 'flex-end',
    borderBottomRightRadius: 4,
  },
  messageTextThem: {
    backgroundColor: colors.background.secondary,
    borderBottomLeftRadius: 4,
  },
  messageMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  messageTime: {
    fontSize: fontSize.xs,
    color: colors.text.secondary,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: spacing['2xl'],
  },
  emptyText: {
    fontSize: fontSize.sm,
    color: colors.text.secondary,
    textAlign: 'center',
  },
  safetyTip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    padding: spacing.md,
    backgroundColor: colors.background.secondary,
    borderRadius: borderRadius.xl,
    borderWidth: 1,
    borderColor: colors.border.light,
    marginHorizontal: spacing.lg,
    marginVertical: spacing.lg,
  },
  safetyText: {
    fontSize: fontSize.sm,
    color: colors.text.secondary,
    textAlign: 'center',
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
    padding: spacing.sm,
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
    backgroundColor: colors.background.secondary,
    borderRadius: borderRadius.full,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    color: colors.text.primary,
    fontSize: fontSize.base,
    maxHeight: 80,
    textAlignVertical: 'center',
    borderWidth: 1,
    borderColor: colors.border.light,
  },
  sendButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primary[600],
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  sendButtonDisabled: {
    opacity: 0.5,
  },
});
