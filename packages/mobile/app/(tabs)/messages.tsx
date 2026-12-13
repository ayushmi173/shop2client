import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect, router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import {
  Avatar,
  MessageRowSkeleton,
  ShimmerList,
} from '../../src/components/ui';
import { api } from '../../src/lib/api';
import { useAuthStore } from '../../src/stores/auth';
import { colors } from '../../src/theme/colors';
import {
  borderRadius,
  fontSize,
  fontWeight,
  spacing,
} from '../../src/theme/spacing';

interface Conversation {
  id: string;
  participant: {
    id: string;
    firstName: string;
    lastName?: string | null;
    avatarUrl?: string | null;
  };
  lastMessage?: { body: string; createdAt: string } | null;
  unreadCount: number;
  lastMessageAt?: string | null;
}

export default function MessagesInboxScreen() {
  const appMode = useAuthStore((state) => state.appMode);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const response = await api.get<Conversation[]>('/messages/conversations');
      setConversations(response.data ?? []);
    } catch (loadError: any) {
      setError(loadError?.error?.message || 'Could not load messages.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const openConversation = (conversation: Conversation) => {
    const name = [
      conversation.participant.firstName,
      conversation.participant.lastName,
    ]
      .filter(Boolean)
      .join(' ');
    router.push({
      pathname: '/message-aarav',
      params: {
        conversationId: conversation.id,
        name,
        participantAvatar: conversation.participant.avatarUrl ?? '',
      },
    });
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              void load();
            }}
          />
        }
      >
        <Text style={styles.eyebrow}>YOUR INBOX</Text>
        <Text style={styles.title}>Messages</Text>
        <Text style={styles.subtitle}>
          Keep booking conversations in one place.
        </Text>
        <Pressable
          style={styles.startButton}
          onPress={() =>
            router.push(appMode === 'WORKER' ? '/(tabs)/schedule' : '/(tabs)')
          }
        >
          <Ionicons
            name={appMode === 'WORKER' ? 'briefcase-outline' : 'search-outline'}
            size={17}
            color={colors.white}
          />
          <Text style={styles.startButtonText}>
            {appMode === 'WORKER'
              ? 'Message a customer from a job'
              : 'Find a professional to message'}
          </Text>
        </Pressable>

        {loading ? (
          <ShimmerList count={5} renderItem={() => <MessageRowSkeleton />} />
        ) : error ? (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>Messages unavailable</Text>
            <Text style={styles.emptyText}>{error}</Text>
            <Pressable onPress={() => void load()} style={styles.retry}>
              <Text style={styles.retryText}>Try again</Text>
            </Pressable>
          </View>
        ) : conversations.length === 0 ? (
          <View style={styles.empty}>
            <View style={styles.emptyIcon}>
              <Ionicons
                name="chatbubbles-outline"
                size={25}
                color={colors.primary[600]}
              />
            </View>
            <Text style={styles.emptyTitle}>No conversations yet</Text>
            <Text style={styles.emptyText}>
              Messages with customers or workers will appear here.
            </Text>
          </View>
        ) : (
          conversations.map((conversation) => {
            const participant = conversation.participant;
            return (
              <Pressable
                key={conversation.id}
                accessibilityRole="button"
                onPress={() => openConversation(conversation)}
                style={styles.conversation}
              >
                <Avatar
                  imageUrl={participant.avatarUrl}
                  firstName={participant.firstName}
                  lastName={participant.lastName ?? undefined}
                  size="md"
                />
                <View style={styles.conversationBody}>
                  <View style={styles.nameRow}>
                    <Text style={styles.name} numberOfLines={1}>
                      {[participant.firstName, participant.lastName]
                        .filter(Boolean)
                        .join(' ')}
                    </Text>
                    {conversation.lastMessageAt && (
                      <Text style={styles.time}>
                        {new Date(
                          conversation.lastMessageAt,
                        ).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                        })}
                      </Text>
                    )}
                  </View>
                  <Text style={styles.preview} numberOfLines={1}>
                    {conversation.lastMessage?.body ?? 'Start the conversation'}
                  </Text>
                </View>
                {conversation.unreadCount > 0 && (
                  <View style={styles.unreadBadge}>
                    <Text style={styles.unreadText}>
                      {conversation.unreadCount}
                    </Text>
                  </View>
                )}
              </Pressable>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background.secondary },
  content: { flexGrow: 1, padding: spacing.lg, paddingBottom: spacing['3xl'] },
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
  startButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    marginBottom: spacing.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.primary[600],
  },
  startButtonText: {
    color: colors.white,
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
  },
  loader: { marginTop: spacing['3xl'] },
  conversation: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    marginBottom: spacing.sm,
    borderRadius: borderRadius.xl,
    backgroundColor: colors.white,
  },
  conversationBody: { flex: 1, minWidth: 0 },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  name: {
    flex: 1,
    color: colors.text.primary,
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
  },
  time: { color: colors.text.tertiary, fontSize: fontSize.xs },
  preview: {
    marginTop: spacing.xs,
    color: colors.text.secondary,
    fontSize: fontSize.sm,
  },
  unreadBadge: {
    minWidth: 22,
    height: 22,
    paddingHorizontal: 5,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 11,
    backgroundColor: colors.primary[600],
  },
  unreadText: {
    color: colors.white,
    fontSize: fontSize.xs,
    fontWeight: fontWeight.bold,
  },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing['2xl'],
    borderRadius: borderRadius.xl,
    backgroundColor: colors.white,
  },
  emptyIcon: {
    width: 54,
    height: 54,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 27,
    backgroundColor: colors.primary[50],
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
    lineHeight: 20,
    textAlign: 'center',
  },
  retry: { marginTop: spacing.md, padding: spacing.sm },
  retryText: {
    color: colors.primary[600],
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
  },
});
