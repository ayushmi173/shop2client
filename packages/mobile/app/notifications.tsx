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
import { router, useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../src/lib/api';
import {
  MessageRowSkeleton,
  ShimmerList,
} from '../src/components/ui';
import { useAuthStore } from '../src/stores/auth';
import { colors } from '../src/theme/colors';
import {
  borderRadius,
  fontSize,
  fontWeight,
  spacing,
} from '../src/theme/spacing';

interface MobileNotification {
  id: string;
  type: string;
  title: string;
  message: string;
  data?: {
    requestId?: string;
    requestNumber?: string;
    conversationId?: string;
  } | null;
  isRead: boolean;
  createdAt: string;
}

export default function NotificationsScreen() {
  const { appMode } = useAuthStore();
  const [notifications, setNotifications] = useState<MobileNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const loadNotifications = useCallback(async () => {
    setError('');
    try {
      const response = await api.get<MobileNotification[]>(
        '/notifications?page=1&limit=50',
      );
      setNotifications(response.data ?? []);
      setUnreadCount((response as any).unreadCount ?? 0);
    } catch (loadError: any) {
      setError(loadError?.error?.message || 'Could not load notifications.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadNotifications();
    }, [loadNotifications]),
  );

  const markRead = async (notification: MobileNotification) => {
    if (!notification.isRead) {
      try {
        await api.patch(`/notifications/${notification.id}/read`);
        setNotifications((items) =>
          items.map((item) =>
            item.id === notification.id ? { ...item, isRead: true } : item,
          ),
        );
        setUnreadCount((count) => Math.max(0, count - 1));
      } catch {
        // Keep the notification visible; a later refresh can sync read state.
      }
    }

    if (notification.data?.conversationId) {
      router.push({
        pathname: '/message-aarav',
        params: { conversationId: notification.data.conversationId },
      });
    } else if (notification.data?.requestId) {
      router.push(
        appMode === 'WORKER' ? '/(tabs)/dashboard' : '/(tabs)/requests',
      );
    }
  };

  const markAllRead = async () => {
    try {
      await api.post('/notifications/read-all');
      setNotifications((items) =>
        items.map((item) => ({ ...item, isRead: true })),
      );
      setUnreadCount(0);
    } catch {
      setError('Could not mark notifications as read. Please try again.');
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          onPress={() =>
            router.canGoBack() ? router.back() : router.replace('/(tabs)')
          }
          style={styles.backButton}
        >
          <Ionicons name="chevron-back" size={22} color={colors.primary[600]} />
        </Pressable>
        <View style={styles.headerTitleWrap}>
          <Text style={styles.title}>Notifications</Text>
          <Text style={styles.subtitle}>
            {unreadCount > 0 ? `${unreadCount} unread` : 'You’re all caught up'}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={markAllRead}
          disabled={unreadCount === 0}
          style={styles.readAllButton}
        >
          <Text
            style={[
              styles.readAllText,
              unreadCount === 0 && styles.disabledText,
            ]}
          >
            Read all
          </Text>
        </Pressable>
      </View>

      {isLoading ? (
        <ShimmerList count={5} renderItem={() => <MessageRowSkeleton />} />
      ) : error && notifications.length === 0 ? (
        <View style={styles.centered}>
          <Text style={styles.errorText}>{error}</Text>
          <Pressable
            onPress={() => void loadNotifications()}
            style={styles.retryButton}
          >
            <Text style={styles.retryText}>Try again</Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={isLoading}
              onRefresh={() => void loadNotifications()}
            />
          }
        >
          {error ? <Text style={styles.errorText}>{error}</Text> : null}
          {notifications.length === 0 ? (
            <View style={styles.emptyState}>
              <View style={styles.emptyIcon}>
                <Ionicons
                  name="notifications-outline"
                  size={25}
                  color={colors.text.tertiary}
                />
              </View>
              <Text style={styles.emptyTitle}>No notifications yet</Text>
              <Text style={styles.emptyDescription}>
                Booking updates and messages will appear here.
              </Text>
            </View>
          ) : (
            notifications.map((notification) => (
              <Pressable
                key={notification.id}
                accessibilityRole="button"
                onPress={() => void markRead(notification)}
                style={[
                  styles.notificationCard,
                  !notification.isRead && styles.unreadCard,
                ]}
              >
                <View style={styles.notificationIcon}>
                  <Ionicons
                    name={
                      notification.type === 'SERVICE_REQUEST'
                        ? 'briefcase-outline'
                        : 'notifications-outline'
                    }
                    size={19}
                    color={colors.primary[600]}
                  />
                </View>
                <View style={styles.notificationBody}>
                  <View style={styles.notificationHeading}>
                    <Text style={styles.notificationTitle}>
                      {notification.title}
                    </Text>
                    {!notification.isRead && <View style={styles.unreadDot} />}
                  </View>
                  <Text style={styles.message}>{notification.message}</Text>
                  <Text style={styles.date}>
                    {new Date(notification.createdAt).toLocaleString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      hour: 'numeric',
                      minute: '2-digit',
                    })}
                  </Text>
                </View>
              </Pressable>
            ))
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background.primary,
  },
  header: {
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.light,
  },
  backButton: {
    width: 40,
    height: 44,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  headerTitleWrap: {
    flex: 1,
  },
  title: {
    color: colors.text.primary,
    fontSize: fontSize.lg,
    fontWeight: fontWeight.semibold,
  },
  subtitle: {
    marginTop: 2,
    color: colors.text.secondary,
    fontSize: fontSize.xs,
  },
  readAllButton: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.md,
  },
  readAllText: {
    color: colors.primary[600],
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
  },
  disabledText: {
    color: colors.text.tertiary,
  },
  list: {
    padding: spacing.md,
    paddingBottom: spacing.xl,
    gap: spacing.sm,
    flexGrow: 1,
  },
  notificationCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: borderRadius.xl,
    borderWidth: 1,
    borderColor: colors.border.light,
    backgroundColor: colors.white,
  },
  unreadCard: {
    borderColor: colors.primary[200],
    backgroundColor: colors.primary[50],
  },
  notificationIcon: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 19,
    backgroundColor: colors.white,
  },
  notificationBody: {
    flex: 1,
    minWidth: 0,
  },
  notificationHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  notificationTitle: {
    flex: 1,
    color: colors.text.primary,
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.primary[600],
  },
  message: {
    marginTop: spacing.xs,
    color: colors.text.secondary,
    fontSize: fontSize.sm,
    lineHeight: 20,
  },
  date: {
    marginTop: spacing.sm,
    color: colors.text.tertiary,
    fontSize: fontSize.xs,
  },
  emptyState: {
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing['2xl'],
  },
  emptyIcon: {
    width: 54,
    height: 54,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 27,
    backgroundColor: colors.background.tertiary,
  },
  emptyTitle: {
    marginTop: spacing.md,
    color: colors.text.primary,
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
  },
  emptyDescription: {
    marginTop: spacing.xs,
    color: colors.text.secondary,
    fontSize: fontSize.sm,
    textAlign: 'center',
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  errorText: {
    color: colors.error[600],
    fontSize: fontSize.sm,
    textAlign: 'center',
  },
  retryButton: {
    marginTop: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.primary[600],
  },
  retryText: {
    color: colors.white,
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
  },
});
