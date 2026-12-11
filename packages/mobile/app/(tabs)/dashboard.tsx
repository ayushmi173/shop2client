import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  RefreshControl,
  Pressable,
  Modal,
  TextInput,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useFocusEffect } from 'expo-router';
import { Card, Badge, Toggle } from '../../src/components/ui';
import { PageLoader } from '../../src/components/ui/Spinner';
import { BrandHeader } from '../../src/components/layout/BrandHeader';
import { JobRequestCard } from '../../src/components/workers';
import { useAuthStore } from '../../src/stores/auth';
import { useWorkerStore } from '../../src/stores/worker';
import { api } from '../../src/lib/api';
import { ServiceRequest } from '../../src/types';
import { colors } from '../../src/theme/colors';
import {
  spacing,
  fontSize,
  fontWeight,
  borderRadius,
} from '../../src/theme/spacing';

interface ReceivedReview {
  id: string;
  rating: number;
  title?: string | null;
  comment?: string | null;
  status: string;
  authorName: string;
  professionName?: string | null;
  workerResponse?: string | null;
  createdAt: string;
}

export default function DashboardScreen() {
  const { user } = useAuthStore();
  const {
    dashboardData,
    pendingRequests,
    fetchDashboard,
    isLoadingDashboard,
    updateAvailability,
    acceptRequest,
    rejectRequest,
  } = useWorkerStore();

  const [refreshing, setRefreshing] = useState(false);
  const [isAvailable, setIsAvailable] = useState(
    dashboardData?.isAvailable ?? true,
  );
  const [history, setHistory] = useState<ServiceRequest[]>([]);
  const [reviews, setReviews] = useState<ReceivedReview[]>([]);
  const [replyReview, setReplyReview] = useState<ReceivedReview | null>(null);
  const [replyText, setReplyText] = useState('');
  const [savingReply, setSavingReply] = useState(false);

  const fetchHistoryAndReviews = useCallback(async () => {
    try {
      const [requestsResponse, reviewsResponse] = await Promise.all([
        api.get<ServiceRequest[]>(
          '/service-requests/worker-requests?page=1&limit=50',
        ),
        api.get<ReceivedReview[]>('/reviews/received?page=1&limit=50'),
      ]);
      setHistory(
        (requestsResponse.data ?? []).filter((request) =>
          ['COMPLETED', 'CANCELLED'].includes(request.status),
        ),
      );
      setReviews(reviewsResponse.data ?? []);
    } catch {
      // Keep the dashboard usable if history or review data is temporarily unavailable.
    }
  }, []);

  const submitReviewReply = async () => {
    if (!replyReview || replyText.trim().length < 10 || savingReply) return;
    setSavingReply(true);
    try {
      const response = await api.post<ReceivedReview>(
        `/reviews/${replyReview.id}/respond`,
        {
          response: replyText.trim(),
        },
      );
      if (response.data) {
        setReviews((items) =>
          items.map((item) =>
            item.id === replyReview.id ? response.data! : item,
          ),
        );
      }
      setReplyReview(null);
      setReplyText('');
    } catch (error: any) {
      Alert.alert(
        'Could not post reply',
        error?.error?.message || 'Please try again.',
      );
    } finally {
      setSavingReply(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      void fetchDashboard();
      void fetchHistoryAndReviews();
    }, [fetchDashboard, fetchHistoryAndReviews]),
  );

  useEffect(() => {
    if (dashboardData) {
      setIsAvailable(dashboardData.isAvailable);
    }
  }, [dashboardData]);

  // Show a loader while the dashboard data is still being fetched so the user
  // never sees a screen full of zeros.
  if (isLoadingDashboard && !dashboardData) {
    return <PageLoader text="Loading your dashboard…" />;
  }

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchDashboard();
    setRefreshing(false);
  };

  const handleAvailabilityToggle = async (value: boolean) => {
    setIsAvailable(value);
    const success = await updateAvailability(value);
    if (!success) {
      setIsAvailable(!value); // Revert on failure
    }
  };

  const stats = dashboardData?.stats || {
    todayJobs: 0,
    totalEarnings: 0,
    completedJobs: 0,
    pendingRequests: 0,
    averageRating: 0,
    totalReviews: 0,
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {/* Header with user info */}
        <View style={styles.header}>
          <BrandHeader
            signedIn
            avatarUrl={user?.avatarUrl}
            initial={user?.firstName?.charAt(0)?.toUpperCase()}
            onPressProfile={() => router.push('/profile')}
          />
          <View style={styles.headerTop}>
            <View style={styles.headerInfo}>
              <Text style={styles.greeting}>Hello, {user?.firstName}</Text>
              <View style={styles.locationRow}>
                <Ionicons
                  name="briefcase-outline"
                  size={14}
                  color={colors.white}
                />
                <Text style={styles.locationText}>Your work at a glance</Text>
              </View>
            </View>
            <Pressable
              style={styles.notificationButton}
              accessibilityRole="button"
              accessibilityLabel="Open notifications"
              onPress={() => router.push('/notifications')}
            >
              <Ionicons
                name="notifications-outline"
                size={24}
                color={colors.white}
              />
              {pendingRequests.length > 0 && (
                <View style={styles.notificationBadge}>
                  <Text style={styles.notificationBadgeText}>
                    {pendingRequests.length}
                  </Text>
                </View>
              )}
            </Pressable>
          </View>

          {/* Availability Toggle */}
          <Card style={styles.availabilityCard}>
            <Toggle
              value={isAvailable}
              onValueChange={handleAvailabilityToggle}
              label="Available for Work"
              description={
                isAvailable
                  ? "You're visible to customers"
                  : "You won't receive new requests"
              }
            />
          </Card>
        </View>

        {/* Today's Overview */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Your work at a glance</Text>
          <View style={styles.statsGrid}>
            <Card style={styles.statCard}>
              <View
                style={[
                  styles.statIcon,
                  { backgroundColor: colors.primary[50] },
                ]}
              >
                <Ionicons
                  name="briefcase-outline"
                  size={20}
                  color={colors.primary[600]}
                />
              </View>
              <Text style={styles.statValue}>{stats.todayJobs}</Text>
              <Text style={styles.statLabel}>Jobs</Text>
            </Card>

            <Card style={styles.statCard}>
              <View
                style={[
                  styles.statIcon,
                  { backgroundColor: colors.warning[50] },
                ]}
              >
                <Ionicons
                  name="time-outline"
                  size={20}
                  color={colors.warning[600]}
                />
              </View>
              <Text style={styles.statValue}>{pendingRequests.length}</Text>
              <Text style={styles.statLabel}>Need a reply</Text>
            </Card>

            <Card style={styles.statCard}>
              <View
                style={[
                  styles.statIcon,
                  { backgroundColor: colors.success[50] },
                ]}
              >
                <Ionicons
                  name="checkmark-circle-outline"
                  size={20}
                  color={colors.success[600]}
                />
              </View>
              <Text style={styles.statValue}>{stats.completedJobs}</Text>
              <Text style={styles.statLabel}>Work Completed</Text>
            </Card>
          </View>
        </View>

        {/* Pending Requests */}
        {pendingRequests.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Pending Requests</Text>
              <Badge
                label={`${pendingRequests.length} new`}
                variant="warning"
              />
            </View>

            {pendingRequests.map((request) => (
              <JobRequestCard
                key={request.id}
                request={request}
                variant="pending"
                onAccept={acceptRequest}
                onReject={rejectRequest}
              />
            ))}
          </View>
        )}

        {/* Clear empty state instead of repeating the same jobs in Schedule */}
        {pendingRequests.length === 0 && (
          <View style={styles.section}>
            <Card variant="outlined" style={styles.emptyCard}>
              <Ionicons
                name="clipboard-outline"
                size={48}
                color={colors.secondary[300]}
              />
              <Text style={styles.emptyTitle}>You’re all caught up</Text>
              <Text style={styles.emptySubtitle}>
                New customer requests will show here when you’re available.
              </Text>
              <Pressable
                style={styles.emptyAction}
                onPress={() => router.push('/(tabs)/schedule')}
              >
                <Text style={styles.emptyActionText}>Open schedule</Text>
                <Ionicons
                  name="arrow-forward"
                  size={16}
                  color={colors.primary[600]}
                />
              </Pressable>
            </Card>
          </View>
        )}

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Work history</Text>
            <Badge label={`${history.length}`} variant="info" />
          </View>
          {history.length === 0 ? (
            <Card variant="outlined" style={styles.historyEmpty}>
              <Text style={styles.emptySubtitle}>
                Completed jobs will appear here.
              </Text>
            </Card>
          ) : (
            history.map((job) => (
              <Card key={job.id} style={styles.historyCard}>
                <View style={styles.historyTop}>
                  <Text style={styles.historyTitle} numberOfLines={1}>
                    {job.title || job.profession.name}
                  </Text>
                  <Badge
                    label={
                      job.status === 'COMPLETED' ? 'Completed' : 'Cancelled'
                    }
                    variant={job.status === 'COMPLETED' ? 'success' : 'neutral'}
                  />
                </View>
                <Text style={styles.historyMeta}>
                  {job.user.firstName} · {job.profession.name}
                  {job.completedAt
                    ? ` · ${new Date(job.completedAt).toLocaleDateString(
                        'en-IN',
                      )}`
                    : ''}
                </Text>
                {job.finalPrice != null && (
                  <Text style={styles.historyPrice}>₹{job.finalPrice}</Text>
                )}
              </Card>
            ))
          )}
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Customer reviews</Text>
            <Badge label={`${reviews.length}`} variant="warning" />
          </View>
          {reviews.length === 0 ? (
            <Card variant="outlined" style={styles.historyEmpty}>
              <Text style={styles.emptySubtitle}>
                Reviews from customers will show here.
              </Text>
            </Card>
          ) : (
            reviews.map((review) => (
              <Card key={review.id} style={styles.reviewCard}>
                <View style={styles.historyTop}>
                  <Text style={styles.reviewAuthor}>{review.authorName}</Text>
                  <Text style={styles.reviewRating}>
                    {'★'.repeat(review.rating)}
                    {'☆'.repeat(5 - review.rating)}
                  </Text>
                </View>
                <Text style={styles.reviewMeta}>
                  {review.professionName || 'Service'} ·{' '}
                  {new Date(review.createdAt).toLocaleDateString('en-IN')}
                  {review.status !== 'APPROVED'
                    ? ` · ${review.status.replace('_', ' ')}`
                    : ''}
                </Text>
                {!!review.title && (
                  <Text style={styles.reviewTitle}>{review.title}</Text>
                )}
                {!!review.comment && (
                  <Text style={styles.reviewComment}>{review.comment}</Text>
                )}
                {review.workerResponse ? (
                  <View style={styles.replyBox}>
                    <Text style={styles.replyLabel}>Your response</Text>
                    <Text style={styles.reviewComment}>
                      {review.workerResponse}
                    </Text>
                  </View>
                ) : review.status === 'APPROVED' ? (
                  <Pressable
                    style={styles.replyButton}
                    onPress={() => {
                      setReplyText('');
                      setReplyReview(review);
                    }}
                  >
                    <Ionicons
                      name="chatbubble-ellipses-outline"
                      size={16}
                      color={colors.primary[600]}
                    />
                    <Text style={styles.replyButtonText}>Reply to review</Text>
                  </Pressable>
                ) : (
                  <Text style={styles.reviewMeta}>
                    You can reply once it’s published.
                  </Text>
                )}
              </Card>
            ))
          )}
        </View>
      </ScrollView>
      <Modal
        visible={!!replyReview}
        transparent
        animationType="slide"
        onRequestClose={() => setReplyReview(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.replyModal}>
            <Text style={styles.modalTitle}>
              Reply to {replyReview?.authorName}
            </Text>
            <Text style={styles.modalHint}>
              Write a thoughtful response (10–500 characters).
            </Text>
            <TextInput
              value={replyText}
              onChangeText={setReplyText}
              multiline
              maxLength={500}
              placeholder="Thank them for their feedback…"
              style={styles.replyInput}
              textAlignVertical="top"
            />
            <Text style={styles.characterCount}>
              {replyText.trim().length}/500
            </Text>
            <View style={styles.modalActions}>
              <Pressable
                onPress={() => setReplyReview(null)}
                style={styles.modalCancel}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </Pressable>
              <Pressable
                onPress={() => void submitReviewReply()}
                disabled={replyText.trim().length < 10 || savingReply}
                style={[
                  styles.modalSubmit,
                  (replyText.trim().length < 10 || savingReply) &&
                    styles.disabled,
                ]}
              >
                <Text style={styles.modalSubmitText}>
                  {savingReply ? 'Posting…' : 'Post reply'}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background.primary,
  },
  header: {
    backgroundColor: colors.background.primary,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: spacing.lg,
    padding: spacing.lg,
    borderRadius: borderRadius['2xl'],
    backgroundColor: colors.primary[700],
  },
  headerInfo: {
    flex: 1,
  },
  greeting: {
    fontSize: fontSize.xl,
    fontWeight: fontWeight.bold,
    color: colors.white,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  locationText: {
    fontSize: fontSize.sm,
    color: colors.primary[100],
  },
  notificationButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary[600],
    borderRadius: borderRadius.lg,
  },
  notificationBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.error[500],
    alignItems: 'center',
    justifyContent: 'center',
  },
  notificationBadgeText: {
    fontSize: 10,
    color: colors.white,
    fontWeight: fontWeight.bold,
  },
  availabilityCard: {
    marginTop: spacing.md,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border.light,
  },
  section: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  sectionTitle: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
    marginBottom: spacing.md,
  },
  alertCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.primary[50],
    padding: spacing.lg,
    borderRadius: borderRadius.xl,
    borderWidth: 1,
    borderColor: colors.primary[100],
  },
  alertIcon: {
    width: 48,
    height: 48,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  alertContent: {
    flex: 1,
  },
  alertTitle: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
    color: colors.primary[700],
  },
  alertSubtitle: {
    fontSize: fontSize.sm,
    color: colors.primary[600],
    marginTop: spacing.xs,
  },
  alertBadge: {
    backgroundColor: colors.success[500],
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.lg,
  },
  alertBadgeText: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.bold,
    color: colors.white,
  },
  statsGrid: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  statCard: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.lg,
  },
  statIcon: {
    width: 40,
    height: 40,
    borderRadius: borderRadius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  statValue: {
    fontSize: fontSize.xl,
    fontWeight: fontWeight.bold,
    color: colors.text.primary,
  },
  statLabel: {
    fontSize: fontSize.xs,
    color: colors.text.tertiary,
    marginTop: spacing.xs,
    textAlign: 'center',
  },
  actionsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  actionButton: {
    alignItems: 'center',
    gap: spacing.sm,
  },
  actionIcon: {
    width: 56,
    height: 56,
    borderRadius: borderRadius.xl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionLabel: {
    fontSize: fontSize.sm,
    color: colors.text.secondary,
  },
  emptyCard: {
    alignItems: 'center',
    paddingVertical: spacing['3xl'],
  },
  emptyTitle: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.medium,
    color: colors.text.secondary,
    marginTop: spacing.md,
  },
  emptySubtitle: {
    fontSize: fontSize.sm,
    color: colors.text.tertiary,
    marginTop: spacing.xs,
  },
  emptyAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.lg,
  },
  emptyActionText: {
    color: colors.primary[600],
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
  },
  historyEmpty: { padding: spacing.md },
  historyCard: { marginBottom: spacing.sm },
  reviewCard: { marginBottom: spacing.sm },
  historyTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  historyTitle: {
    flex: 1,
    color: colors.text.primary,
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
  },
  historyMeta: {
    marginTop: spacing.xs,
    color: colors.text.secondary,
    fontSize: fontSize.xs,
  },
  historyPrice: {
    marginTop: spacing.sm,
    color: colors.success[600],
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
  },
  reviewAuthor: {
    color: colors.text.primary,
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
  },
  reviewRating: { color: colors.warning[600], fontSize: fontSize.sm },
  reviewMeta: {
    marginTop: spacing.xs,
    color: colors.text.tertiary,
    fontSize: fontSize.xs,
  },
  reviewTitle: {
    marginTop: spacing.sm,
    color: colors.text.primary,
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
  },
  reviewComment: {
    marginTop: spacing.xs,
    color: colors.text.secondary,
    fontSize: fontSize.sm,
    lineHeight: 20,
  },
  replyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    alignSelf: 'flex-start',
    marginTop: spacing.md,
  },
  replyButtonText: {
    color: colors.primary[600],
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
  },
  replyBox: {
    marginTop: spacing.md,
    padding: spacing.sm,
    borderRadius: borderRadius.md,
    backgroundColor: colors.primary[50],
  },
  replyLabel: {
    color: colors.primary[700],
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  replyModal: {
    padding: spacing.lg,
    paddingBottom: spacing['2xl'],
    borderTopLeftRadius: borderRadius['2xl'],
    borderTopRightRadius: borderRadius['2xl'],
    backgroundColor: colors.white,
  },
  modalTitle: {
    color: colors.text.primary,
    fontSize: fontSize.lg,
    fontWeight: fontWeight.bold,
  },
  modalHint: {
    marginTop: spacing.xs,
    color: colors.text.secondary,
    fontSize: fontSize.sm,
  },
  replyInput: {
    minHeight: 130,
    marginTop: spacing.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border.light,
    borderRadius: borderRadius.lg,
    color: colors.text.primary,
    fontSize: fontSize.sm,
  },
  characterCount: {
    alignSelf: 'flex-end',
    marginTop: spacing.xs,
    color: colors.text.tertiary,
    fontSize: fontSize.xs,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.md,
    marginTop: spacing.md,
  },
  modalCancel: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  modalCancelText: {
    color: colors.text.secondary,
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
  },
  modalSubmit: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.primary[600],
  },
  modalSubmitText: {
    color: colors.white,
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
  },
  disabled: { opacity: 0.5 },
});
