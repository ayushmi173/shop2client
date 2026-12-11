import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Image,
  Platform,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Alert } from 'react-native';
import {
  Card,
  Button,
  Badge,
  Avatar,
  VerifiedBadge,
} from '../../../src/components/ui';
import { api } from '../../../src/lib/api';
import { colors } from '../../../src/theme/colors';
import {
  spacing,
  fontSize,
  fontWeight,
  borderRadius,
} from '../../../src/theme/spacing';
import { getFullName } from '../../../src/lib/utils';
import { useWorkerStore } from '../../../src/stores/worker';

interface WorkerReviewItem {
  id: string;
  rating: number;
  title?: string;
  comment?: string;
  authorName: string;
  workerResponse?: string;
  helpfulCount?: number;
  createdAt: string | Date;
}

export default function WorkerReviewsScreen() {
  const params = useLocalSearchParams<{
    id?: string;
    workerId?: string;
    name?: string;
  }>();
  const workerId = params.workerId ?? params.id;
  const { selectedWorker, fetchWorkerById } = useWorkerStore();
  const [activeTab, setActiveTab] = React.useState<'all' | 'photos'>('all');
  const [apiReviews, setApiReviews] = React.useState<WorkerReviewItem[] | null>(
    null,
  );
  const [apiSummary, setApiSummary] = React.useState<{
    averageRating: number;
    totalReviews: number;
    distribution: Record<string, number>;
  } | null>(null);
  const [helpfulIds, setHelpfulIds] = React.useState<Record<string, boolean>>(
    {},
  );

  React.useEffect(() => {
    if (!workerId) return;
    if (selectedWorker?.id !== workerId) {
      fetchWorkerById(workerId);
    }
    api
      .get<WorkerReviewItem[]>(`/reviews/worker/${workerId}?page=1&limit=30`)
      .then((res: any) => {
        if (Array.isArray(res.data)) {
          setApiReviews(res.data);
        }
        if (res.summary) {
          setApiSummary(res.summary);
        }
      })
      .catch(() => {});
  }, [workerId]);

  const markHelpful = async (reviewId: string) => {
    if (helpfulIds[reviewId]) return;
    try {
      await api.post(`/reviews/${reviewId}/helpful`);
      setHelpfulIds((prev) => ({ ...prev, [reviewId]: true }));
      setApiReviews((prev) =>
        prev
          ? prev.map((r) =>
              r.id === reviewId
                ? { ...r, helpfulCount: (r.helpfulCount ?? 0) + 1 }
                : r,
            )
          : prev,
      );
    } catch (error: any) {
      Alert.alert(
        'Helpful',
        error?.error?.message || 'Sign in to mark reviews helpful.',
      );
    }
  };

  const worker = selectedWorker;
  const workerName =
    params.name ||
    (worker
      ? getFullName(worker.user.firstName, worker.user.lastName)
      : 'Worker');
  const professionName =
    worker?.professions?.find((p) => p.isPrimary)?.name ??
    worker?.professions?.[0]?.name ??
    'Professional';
  const reviews: WorkerReviewItem[] = apiReviews ?? worker?.recentReviews ?? [];
  const averageRating = apiSummary?.averageRating ?? worker?.averageRating ?? 0;
  const totalReviews =
    apiSummary?.totalReviews ?? worker?.totalReviews ?? reviews.length;

  const ratingBreakdown = [5, 4, 3, 2, 1].map((stars) => {
    const count = apiSummary?.distribution
      ? apiSummary.distribution[String(stars)] ?? 0
      : reviews.filter((review) => Math.round(review.rating) === stars).length;
    const denom = totalReviews || reviews.length;
    const pct = denom ? Math.round((count / denom) * 100) : 0;
    return {
      stars,
      label: stars === 1 ? '1 star' : `${stars} stars`,
      count,
      pct,
    };
  });

  const renderStars = (rating: number) => {
    const stars = [];
    for (let i = 1; i <= 5; i++) {
      stars.push(
        <Ionicons
          key={i}
          name={i <= rating ? 'star' : 'star-outline'}
          size={16}
          color={i <= rating ? colors.primary[600] : colors.secondary[200]}
        />,
      );
    }
    return stars;
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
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
            <Text style={styles.backText}>
              {params.name ? workerName.split(' ')[0] : 'Back'}
            </Text>
          </Pressable>
          <Text style={styles.headerTitle}>Reviews</Text>
          <View style={styles.spacer} />
        </View>

        <Card variant="outlined" style={styles.contactCard}>
          <View style={styles.contactContent}>
            <Avatar
              imageUrl={worker?.user.avatarUrl}
              firstName={worker?.user.firstName ?? workerName}
              lastName={worker?.user.lastName}
              size="md"
            />
            <View style={styles.contactInfo}>
              <Text style={styles.contactName}>{workerName}</Text>
              <View style={styles.contactRoleRow}>
                {worker?.verificationStatus === 'VERIFIED' && (
                  <VerifiedBadge size={13} />
                )}
                <Text style={styles.contactRole}>{professionName}</Text>
              </View>
            </View>
          </View>
        </Card>

        <Card variant="outlined" style={styles.ratingCard}>
          <View style={styles.ratingContent}>
            <View style={styles.ratingSummary}>
              <Ionicons name="star" size={28} color={colors.primary[600]} />
              <View>
                <Text style={styles.averageRating}>
                  {averageRating.toFixed(1)}
                </Text>
                <Text style={styles.ratingBased}>
                  Based on {totalReviews} reviews
                </Text>
              </View>
            </View>
            <View style={styles.breakdown}>
              {ratingBreakdown.map((item) => (
                <View key={item.stars} style={styles.ratingRow}>
                  <Text style={styles.ratingLabel}>{item.label}</Text>
                  <View style={styles.track}>
                    <View style={[styles.fill, { width: `${item.pct}%` }]} />
                  </View>
                  <Text style={styles.ratingCountText}>
                    {item.count} ({item.pct}%)
                  </Text>
                </View>
              ))}
            </View>
          </View>
        </Card>

        <View style={styles.tabsContainer}>
          <Pressable
            style={[styles.tab, activeTab === 'all' && styles.tabActive]}
            onPress={() => setActiveTab('all')}
          >
            <Text
              style={[
                styles.tabText,
                activeTab === 'all' && styles.tabTextActive,
              ]}
            >
              All reviews
            </Text>
          </Pressable>
          <Pressable
            style={[styles.tab, activeTab === 'photos' && styles.tabActive]}
            onPress={() => setActiveTab('photos')}
          >
            <Text
              style={[
                styles.tabText,
                activeTab === 'photos' && styles.tabTextActive,
              ]}
            >
              With photos
            </Text>
          </Pressable>
        </View>

        <View style={styles.reviewsSection}>
          <Text style={styles.reviewsTitle}>Recent reviews</Text>
          {activeTab === 'photos' && (
            <View style={styles.emptyState}>
              <Ionicons
                name="image-outline"
                size={32}
                color={colors.text.secondary}
              />
              <Text style={styles.emptyTitle}>No photo reviews yet</Text>
              <Text style={styles.emptySubtitle}>
                Customers can add photos to their reviews once they book.
              </Text>
            </View>
          )}
          {activeTab === 'all' && reviews.length === 0 && (
            <View style={styles.emptyState}>
              <Ionicons
                name="chatbubble-ellipses-outline"
                size={32}
                color={colors.text.secondary}
              />
              <Text style={styles.emptyTitle}>No reviews yet</Text>
              <Text style={styles.emptySubtitle}>
                {workerName.split(' ')[0]} hasn&rsquo;t received any reviews so
                far.
              </Text>
            </View>
          )}
          {activeTab === 'all' &&
            reviews.map((review) => (
              <Card
                key={review.id}
                variant="outlined"
                style={styles.reviewCard}
              >
                <View style={styles.reviewContent}>
                  <View style={styles.reviewHeader}>
                    <Avatar
                      imageUrl={undefined}
                      firstName={review.authorName}
                      size="sm"
                    />
                    <View style={styles.reviewAuthorInfo}>
                      <Text style={styles.reviewAuthorName}>
                        {review.authorName}
                      </Text>
                      <Text style={styles.reviewDate}>
                        {new Date(review.createdAt).toLocaleDateString(
                          'en-IN',
                          {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          },
                        )}
                      </Text>
                    </View>
                    <Badge label="Verified booking" variant="info" size="sm" />
                  </View>
                  <View style={styles.reviewStars}>
                    {renderStars(review.rating)}
                  </View>
                  {review.comment ? (
                    <Text style={styles.reviewComment}>{review.comment}</Text>
                  ) : null}
                  <Pressable
                    style={styles.helpfulButton}
                    onPress={() => void markHelpful(review.id)}
                  >
                    <Ionicons
                      name={
                        helpfulIds[review.id]
                          ? 'thumbs-up'
                          : 'thumbs-up-outline'
                      }
                      size={16}
                      color={
                        helpfulIds[review.id]
                          ? colors.primary[600]
                          : colors.text.secondary
                      }
                    />
                    <Text style={styles.helpfulText}>
                      Helpful
                      {(review.helpfulCount ?? 0) > 0
                        ? ` (${review.helpfulCount})`
                        : ''}
                    </Text>
                  </Pressable>
                </View>
              </Card>
            ))}
          {activeTab === 'all' &&
            reviews.length > 0 &&
            reviews.length < totalReviews && (
              <Text style={styles.partialNote}>
                Showing the {reviews.length} most recent of {totalReviews}{' '}
                reviews.
              </Text>
            )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background.primary,
  },
  content: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl,
    flexGrow: 1,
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
  contactName: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
  },
  contactRoleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  contactRole: {
    fontSize: fontSize.sm,
    color: colors.text.secondary,
  },
  ratingCard: {
    marginHorizontal: spacing.lg,
    marginTop: spacing.lg,
  },
  ratingContent: {
    padding: spacing.md,
  },
  ratingSummary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.lg,
  },
  averageRating: {
    fontSize: fontSize['4xl'],
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
  },
  ratingBased: {
    fontSize: fontSize.sm,
    color: colors.text.secondary,
    marginTop: 4,
  },
  breakdown: {
    gap: spacing.md,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  ratingLabel: {
    fontSize: fontSize.sm,
    color: colors.text.secondary,
    width: 50,
  },
  track: {
    flex: 1,
    height: 4,
    backgroundColor: colors.background.secondary,
    borderRadius: 2,
    overflow: 'hidden',
  },
  fill: {
    height: 4,
    backgroundColor: colors.primary[600],
    borderRadius: 2,
  },
  ratingCountText: {
    fontSize: fontSize.xs,
    color: colors.text.secondary,
    width: 66,
    textAlign: 'right',
  },
  tabsContainer: {
    flexDirection: 'row',
    backgroundColor: colors.background.secondary,
    borderRadius: borderRadius.lg,
    padding: 2,
    borderWidth: 1,
    borderColor: colors.border.light,
    marginHorizontal: spacing.lg,
    marginTop: spacing.lg,
  },
  tab: {
    flex: 1,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.md,
    alignItems: 'center',
  },
  tabActive: {
    backgroundColor: colors.white,
  },
  tabText: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
    color: colors.text.secondary,
  },
  tabTextActive: {
    color: colors.primary[600],
  },
  reviewsSection: {
    marginTop: spacing.lg,
  },
  reviewsTitle: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.md,
  },
  reviewCard: {
    marginHorizontal: spacing.lg,
    marginBottom: spacing.md,
  },
  reviewContent: {
    padding: spacing.md,
  },
  reviewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  reviewAuthorInfo: {
    flexDirection: 'column',
    gap: 2,
    flex: 1,
  },
  reviewAuthorName: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
    color: colors.text.primary,
  },
  reviewDate: {
    fontSize: fontSize.xs,
    color: colors.text.secondary,
  },
  reviewStars: {
    flexDirection: 'row',
    gap: 2,
    marginBottom: spacing.sm,
  },
  reviewComment: {
    fontSize: fontSize.sm,
    color: colors.text.secondary,
    lineHeight: fontSize.sm * 1.6,
    marginBottom: spacing.md,
  },
  helpfulButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    alignSelf: 'flex-end',
  },
  helpfulText: {
    fontSize: fontSize.xs,
    color: colors.text.secondary,
    fontWeight: fontWeight.medium,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: spacing['2xl'],
  },
  emptyTitle: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
    marginTop: spacing.sm,
  },
  emptySubtitle: {
    fontSize: fontSize.sm,
    color: colors.text.secondary,
    textAlign: 'center',
    marginTop: spacing.xs,
  },
  partialNote: {
    fontSize: fontSize.xs,
    color: colors.text.tertiary,
    textAlign: 'center',
    marginTop: spacing.md,
  },
});
