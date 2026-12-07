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
import { Card, Button, Badge, Avatar } from '../../../src/components/ui';
import { colors } from '../../../src/theme/colors';
import { spacing, fontSize, fontWeight, borderRadius } from '../../../src/theme/spacing';
import { getFullName } from '../../../src/lib/utils';

const RATING_BREAKDOWN = [
  { stars: 5, label: '5 stars', pct: 88, count: 162 },
  { stars: 4, label: '4 stars', pct: 9, count: 17 },
  { stars: 3, label: '3 stars', pct: 2, count: 4 },
  { stars: 2, label: '2 stars', pct: 1, count: 1 },
  { stars: 1, label: '1 star', pct: 0, count: 0 },
];

const REVIEWS = [
  {
    id: '1',
    author: 'Ananya Rao',
    date: '12 Jun 2026',
    rating: 5,
    comment:
      'Aarav fixed our kitchen tap quickly and explained what was wrong before starting. Clean work and fair pricing.',
    helpful: 12,
    verified: true,
  },
  {
    id: '2',
    author: 'Vikram Shah',
    date: '8 Jun 2026',
    rating: 5,
    comment:
      'Arrived right on time, had all the parts, and tested everything before leaving. Would book again.',
    helpful: 8,
    verified: true,
  },
  {
    id: '3',
    author: 'Priya Menon',
    date: '2 Jun 2026',
    rating: 5,
    comment:
      'Professional and careful with our home. The final price matched the estimate.',
    helpful: 6,
    verified: true,
  },
];

export default function WorkerReviewsScreen() {
  const params = useLocalSearchParams<{ workerId?: string; name?: string }>();
  const workerName = params.name || 'Aarav Singh';
  const [activeTab, setActiveTab] = React.useState<'all' | 'photos'>('all');
  const averageRating = 4.9;
  const totalReviews = 184;

  const renderStars = (rating: number) => {
    const stars = [];
    for (let i = 1; i <= 5; i++) {
      stars.push(
        <Ionicons
          key={i}
          name={i <= rating ? 'star' : 'star-outline'}
          size={16}
          color={i <= rating ? colors.primary[600] : colors.secondary[200]}
        />
      );
    }
    return stars;
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={styles.headerBar}>
          <Pressable style={styles.backButton} onPress={() => router.back()}>
            <Ionicons name="chevron-back-outline" size={20} color={colors.primary[600]} />
            <Text style={styles.backText}>{workerName.split(' ')[0]}</Text>
          </Pressable>
          <Text style={styles.headerTitle}>Reviews</Text>
          <View style={styles.spacer} />
        </View>

        <Card variant="outlined" style={styles.contactCard}>
          <View style={styles.contactContent}>
            <Avatar imageUrl={undefined} firstName={workerName} size="md" />
            <View style={styles.contactInfo}>
              <Text style={styles.contactName}>{workerName}</Text>
              <Text style={styles.contactRole}>Verified Plumber</Text>
            </View>
          </View>
        </Card>

        <Card variant="outlined" style={styles.ratingCard}>
          <View style={styles.ratingContent}>
            <View style={styles.ratingSummary}>
              <Ionicons name="star" size={28} color={colors.primary[600]} />
              <View>
                <Text style={styles.averageRating}>{averageRating}</Text>
                <Text style={styles.ratingBased}>
                  Based on {totalReviews} reviews
                </Text>
              </View>
            </View>
            <View style={styles.breakdown}>
              {RATING_BREAKDOWN.map((item) => (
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
            <Text style={[styles.tabText, activeTab === 'all' && styles.tabTextActive]}>
              All reviews
            </Text>
          </Pressable>
          <Pressable
            style={[styles.tab, activeTab === 'photos' && styles.tabActive]}
            onPress={() => setActiveTab('photos')}
          >
            <Text style={[styles.tabText, activeTab === 'photos' && styles.tabTextActive]}>
              With photos
            </Text>
          </Pressable>
        </View>

        <View style={styles.reviewsSection}>
          <Text style={styles.reviewsTitle}>Recent reviews</Text>
          {activeTab === 'photos' && (
            <View style={styles.emptyState}>
              <Ionicons name="image-outline" size={32} color={colors.text.secondary} />
              <Text style={styles.emptyTitle}>No photo reviews yet</Text>
              <Text style={styles.emptySubtitle}>
                This sample profile has no customer photos in its reviews.
              </Text>
            </View>
          )}
          {REVIEWS.map((review) => (
            <Card key={review.id} variant="outlined" style={styles.reviewCard}>
              <View style={styles.reviewContent}>
                <View style={styles.reviewHeader}>
                  <Avatar
                    imageUrl={undefined}
                    firstName={review.author}
                    size="sm"
                  />
                  <View style={styles.reviewAuthorInfo}>
                    <Text style={styles.reviewAuthorName}>{review.author}</Text>
                    <Text style={styles.reviewDate}>{review.date}</Text>
                  </View>
                  {review.verified && (
                    <Badge label="Verified booking" variant="info" size="sm" />
                  )}
                </View>
                <View style={styles.reviewStars}>
                  {renderStars(review.rating)}
                </View>
                <Text style={styles.reviewComment}>{review.comment}</Text>
                <Pressable style={styles.helpfulButton}>
                  <Ionicons name="thumbs-up-outline" size={16} color={colors.text.secondary} />
                  <Text style={styles.helpfulText}>Helpful {review.helpful}</Text>
                </Pressable>
              </View>
            </Card>
          ))}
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
  contactRole: {
    fontSize: fontSize.sm,
    color: colors.text.secondary,
    marginTop: 2,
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
    fontSize: fontSize.sm,
    color: colors.text.secondary,
    width: 50,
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
});
