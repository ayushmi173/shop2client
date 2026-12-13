import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Pressable,
  Image,
  RefreshControl,
} from 'react-native';
import { Redirect, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AiFab, Button, Card, VerifiedBadge } from '../../src/components/ui';
import { ShimmerList } from '../../src/components/ui/Skeleton';
import { useAuthStore } from '../../src/stores/auth';
import { useWorkerStore } from '../../src/stores/worker';
import { colors } from '../../src/theme/colors';
import {
  spacing,
  fontSize,
  fontWeight,
  borderRadius,
  shadows,
} from '../../src/theme/spacing';
import { WorkerListItem } from '../../src/types';
import {
  formatCurrency,
  formatDistance,
  getFullName,
} from '../../src/lib/utils';
import { useCurrentLocation } from '../../src/hooks/use-current-location';
import { LocationRow } from '../../src/components/location/LocationRow';
import { BrandMark } from '../../src/components/layout/BrandMark';

const PROFESSION_ICONS: Record<string, keyof typeof Ionicons.glyphMap> = {
  plumber: 'water-outline',
  electrician: 'flash-outline',
  carpenter: 'hammer-outline',
  painter: 'color-palette-outline',
  mechanic: 'construct-outline',
  maid: 'sparkles-outline',
  cleaner: 'sparkles-outline',
  'home-cleaning': 'sparkles-outline',
  cook: 'restaurant-outline',
  milkman: 'water-outline',
  'garbage-collector': 'trash-outline',
  laundry: 'shirt-outline',
  gardener: 'leaf-outline',
  'ac-technician': 'snow-outline',
  driver: 'car-outline',
  'security-guard': 'shield-checkmark-outline',
  tutor: 'school-outline',
};

const FALLBACK_SERVICES = [
  { slug: 'plumber', name: 'Plumber' },
  { slug: 'electrician', name: 'Electrician' },
  { slug: 'carpenter', name: 'Carpenter' },
  { slug: 'painter', name: 'Painter' },
  { slug: 'maid', name: 'Maid' },
  { slug: 'ac-technician', name: 'AC Repair' },
];

function serviceIcon(slug: string) {
  return PROFESSION_ICONS[slug] ?? 'construct-outline';
}

function primaryProfession(worker: WorkerListItem) {
  return (
    worker.professions.find((profession) => profession.isPrimary) ??
    worker.professions[0]
  );
}

function ratingLabel(worker: WorkerListItem) {
  return worker.averageRating ? worker.averageRating.toFixed(1) : 'New';
}

function FeaturedWorkerCard({ worker }: { worker: WorkerListItem }) {
  const name = getFullName(worker.user.firstName, worker.user.lastName);
  const profession = primaryProfession(worker);

  return (
    <Card padding="none" style={styles.featuredCard}>
      <Pressable onPress={() => router.push(`/worker/${worker.id}`)}>
        <View style={styles.featuredImageWrap}>
          {worker.user.avatarUrl ? (
            <Image
              source={{ uri: worker.user.avatarUrl }}
              style={styles.featuredImage}
            />
          ) : (
            <View style={styles.featuredPlaceholder}>
              <Text style={styles.featuredInitial}>{name.charAt(0)}</Text>
            </View>
          )}

          <View style={styles.ratingPill}>
            <Ionicons name="star" size={13} color={colors.warning[500]} />
            <Text style={styles.ratingPillText}>{ratingLabel(worker)}</Text>
          </View>

          <View style={styles.featuredOverlay}>
            <View style={styles.topMatchBadge}>
              {worker.verificationStatus === 'VERIFIED' ? (
                <VerifiedBadge size={12} />
              ) : (
                <Ionicons
                  name="shield-checkmark"
                  size={12}
                  color={colors.primary[700]}
                />
              )}
              <Text style={styles.topMatchText}>
                {worker.verificationStatus === 'VERIFIED'
                  ? 'Top match'
                  : 'Local pro'}
              </Text>
            </View>
            <Text style={styles.featuredName} numberOfLines={1}>
              {name}
            </Text>
            <Text style={styles.featuredMeta} numberOfLines={1}>
              {profession?.name ?? 'Local professional'}
              {worker.distance
                ? ` · ${formatDistance(worker.distance)} away`
                : ''}
            </Text>
          </View>
        </View>
      </Pressable>

      <View style={styles.featuredBody}>
        <View style={styles.featuredPriceBlock}>
          <Text style={styles.featuredPrice}>
            {worker.hourlyRate != null
              ? `${formatCurrency(worker.hourlyRate)}`
              : 'Rate on request'}
            {worker.hourlyRate != null && (
              <Text style={styles.featuredPriceUnit}> / hour</Text>
            )}
          </Text>
          <Text style={styles.featuredSub} numberOfLines={1}>
            {worker.isAvailable ? 'Available today' : 'Currently unavailable'} ·{' '}
            {worker.completedJobs} jobs
          </Text>
        </View>
        <Button
          title="View profile"
          size="sm"
          onPress={() => router.push(`/worker/${worker.id}`)}
          style={styles.featuredButton}
        />
      </View>
    </Card>
  );
}

function WorkerRow({ worker }: { worker: WorkerListItem }) {
  const name = getFullName(worker.user.firstName, worker.user.lastName);
  const profession = primaryProfession(worker);

  return (
    <Card
      padding="none"
      style={styles.rowCard}
      onPress={() => router.push(`/worker/${worker.id}`)}
    >
      <View style={styles.rowContent}>
        {worker.user.avatarUrl ? (
          <Image
            source={{ uri: worker.user.avatarUrl }}
            style={styles.rowImage}
          />
        ) : (
          <View style={[styles.rowImage, styles.rowPlaceholder]}>
            <Text style={styles.rowInitial}>{name.charAt(0)}</Text>
          </View>
        )}

        <View style={styles.rowInfo}>
          <View style={styles.rowNameLine}>
            <Text style={styles.rowName} numberOfLines={1}>
              {name}
            </Text>
            {worker.verificationStatus === 'VERIFIED' && (
              <VerifiedBadge size={15} />
            )}
          </View>

          <Text style={styles.rowProfession} numberOfLines={1}>
            {profession?.name ?? 'Local professional'}
            {worker.distance ? ` · ${formatDistance(worker.distance)}` : ''}
          </Text>

          <View style={styles.rowRatingLine}>
            <Ionicons name="star" size={13} color={colors.warning[500]} />
            <Text style={styles.rowRating}>{ratingLabel(worker)}</Text>
            <Text style={styles.rowReviews}>({worker.totalReviews})</Text>
            <Text style={styles.rowPrice}>
              {worker.hourlyRate != null
                ? `${formatCurrency(worker.hourlyRate)}/hr`
                : 'On request'}
            </Text>
          </View>

          <Text style={styles.rowAvailability}>
            {worker.isAvailable ? 'Available today' : 'Currently unavailable'}
          </Text>
        </View>
      </View>
    </Card>
  );
}

export default function HomeScreen() {
  const { user, isAuthenticated, appMode } = useAuthStore();
  const {
    workers,
    fetchWorkers,
    isLoadingWorkers,
    professions,
    fetchProfessions,
  } = useWorkerStore();

  const [refreshing, setRefreshing] = useState(false);
  const { locating, displayLabel, detectLocation, restoreSavedLocation } =
    useCurrentLocation();

  useEffect(() => {
    if (appMode === 'WORKER') return;
    let cancelled = false;

    // Restore the last known location so "near you" survives restarts.
    (async () => {
      const restored = await restoreSavedLocation();
      if (cancelled || restored) return;
      fetchWorkers(true);
    })();

    fetchProfessions();

    return () => {
      cancelled = true;
    };
  }, [appMode]);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchWorkers(true);
    setRefreshing(false);
  };

  const services = useMemo(
    () =>
      professions.length > 0
        ? professions.map((profession) => ({
            slug: profession.slug,
            name: profession.name,
          }))
        : FALLBACK_SERVICES,
    [professions],
  );

  const [featured, ...more] = workers;

  if (appMode === 'WORKER') {
    return <Redirect href="/(tabs)/dashboard" />;
  }

  const openService = (slug: string) => {
    router.push(
      slug
        ? { pathname: '/workers', params: { profession: slug } }
        : '/workers',
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        <View style={styles.brandRow}>
          <View style={styles.brandLeft}>
            <BrandMark />
            <Text style={styles.brandName}>MistriPe</Text>
          </View>

          {isAuthenticated ? (
            <Pressable
              style={styles.avatarButton}
              onPress={() => router.push('/profile')}
            >
              {user?.avatarUrl ? (
                <Image
                  source={{ uri: user.avatarUrl }}
                  style={styles.avatarImage}
                />
              ) : (
                <Text style={styles.avatarInitial}>
                  {user?.firstName?.charAt(0)?.toUpperCase() ?? 'U'}
                </Text>
              )}
            </Pressable>
          ) : (
            <Button
              title="Login"
              size="sm"
              onPress={() => router.push('/auth')}
            />
          )}
        </View>

        <LocationRow
          label={displayLabel}
          locating={locating}
          onPress={detectLocation}
          style={styles.locationRow}
        />

        <Text style={styles.title}>Good help is closer than you think.</Text>
        <Text style={styles.subtitle}>
          Book a trusted local pro in just a few taps.
        </Text>

        <Pressable
          style={styles.searchBar}
          onPress={() => router.push('/workers')}
        >
          <Ionicons name="search" size={20} color={colors.text.tertiary} />
          <Text style={styles.searchPlaceholder}>
            What do you need help with?
          </Text>
        </Pressable>

        <Pressable
          style={styles.aiCard}
          onPress={() => router.push('/ai')}
          accessibilityRole="button"
          accessibilityLabel="Describe a problem and get help finding the right professional"
        >
          <View style={styles.aiIcon}>
            <Ionicons
              name="sparkles-outline"
              size={20}
              color={colors.primary[700]}
            />
          </View>
          <View style={styles.aiCopy}>
            <Text style={styles.aiTitle}>Not sure which service you need?</Text>
            <Text style={styles.aiSubtitle}>
              Describe the problem in your own words
            </Text>
          </View>
          <Ionicons
            name="chevron-forward"
            size={18}
            color={colors.primary[600]}
          />
        </Pressable>

        <Pressable
          style={styles.leaderboardCard}
          onPress={() => router.push('/leaderboard')}
          accessibilityRole="button"
          accessibilityLabel="See top rated professionals on the Great Work leaderboard"
        >
          <View style={styles.leaderboardIcon}>
            <Ionicons
              name="trophy-outline"
              size={20}
              color={colors.warning[700]}
            />
          </View>
          <View style={styles.aiCopy}>
            <Text style={styles.aiTitle}>Celebrate great work</Text>
            <Text style={styles.aiSubtitle}>
              See this week’s, month’s, and year’s top pros
            </Text>
          </View>
          <Ionicons
            name="chevron-forward"
            size={18}
            color={colors.primary[600]}
          />
        </Pressable>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Browse services</Text>
          <Text style={styles.sectionHint}>Popular nearby</Text>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tilesRow}
          style={styles.tilesScroll}
        >
          <Pressable
            style={[styles.tile, styles.tileActive]}
            onPress={() => openService('')}
          >
            <Ionicons
              name="grid-outline"
              size={20}
              color={colors.text.primary}
            />
            <Text style={[styles.tileLabel, styles.tileLabelActive]}>All</Text>
          </Pressable>
          {services.map((service) => (
            <Pressable
              key={service.slug}
              style={styles.tile}
              onPress={() => openService(service.slug)}
            >
              <Ionicons
                name={serviceIcon(service.slug)}
                size={20}
                color={colors.text.secondary}
              />
              <Text style={styles.tileLabel} numberOfLines={1}>
                {service.name}
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        <View style={styles.resultsHeader}>
          <View style={styles.resultsTitleBlock}>
            <Text style={styles.resultsTitle}>Trusted around you</Text>
            <Text style={styles.resultsSubtitle}>
              Top-rated pros, ready when you are
            </Text>
          </View>
          <Pressable onPress={() => router.push('/workers')} hitSlop={8}>
            <Text style={styles.viewAll}>View all</Text>
          </Pressable>
        </View>

        {isLoadingWorkers && workers.length === 0 ? (
          <ShimmerList count={3} />
        ) : featured ? (
          <>
            <FeaturedWorkerCard worker={featured} />

            {more.length > 0 && (
              <>
                <View style={styles.moreHeader}>
                  <Text style={styles.moreTitle}>More trusted pros</Text>
                  <View style={styles.moreBadge}>
                    <Text style={styles.moreBadgeText}>Top rated</Text>
                  </View>
                </View>

                <View style={styles.moreList}>
                  {more.slice(0, 5).map((worker) => (
                    <WorkerRow key={worker.id} worker={worker} />
                  ))}
                </View>
              </>
            )}
          </>
        ) : (
          <Card variant="outlined" style={styles.emptyCard}>
            <Ionicons
              name="people-outline"
              size={40}
              color={colors.secondary[300]}
            />
            <Text style={styles.emptyTitle}>No pros nearby yet</Text>
            <Text style={styles.emptySubtitle}>
              We&apos;re onboarding professionals in your area. Try another
              service or pull to refresh.
            </Text>
          </Card>
        )}
      </ScrollView>
      <AiFab />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background.primary,
  },
  scrollContent: {
    // Leaves room for the floating AI button so it never hides the last row.
    paddingBottom: 96,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
  brandLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  brandName: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
    letterSpacing: -0.2,
  },
  avatarButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.primary[50],
    borderWidth: 1,
    borderColor: colors.primary[100],
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  avatarInitial: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
    color: colors.primary[700],
  },
  locationRow: {
    paddingHorizontal: spacing.lg,
    marginTop: spacing['2xl'],
  },
  title: {
    paddingHorizontal: spacing.lg,
    marginTop: spacing.md,
    fontSize: 28,
    lineHeight: 34,
    fontWeight: fontWeight.bold,
    color: colors.text.primary,
    letterSpacing: -0.5,
    maxWidth: 300,
  },
  subtitle: {
    paddingHorizontal: spacing.lg,
    marginTop: spacing.sm,
    fontSize: fontSize.sm,
    color: colors.text.secondary,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginHorizontal: spacing.lg,
    marginTop: spacing.xl,
    paddingHorizontal: spacing.md,
    height: 50,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border.light,
    backgroundColor: colors.white,
    ...shadows.sm,
  },
  searchPlaceholder: {
    fontSize: fontSize.base,
    color: colors.text.tertiary,
  },
  aiCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginHorizontal: spacing.lg,
    marginTop: spacing.md,
    padding: spacing.md,
    borderRadius: borderRadius.xl,
    borderWidth: 1,
    borderColor: colors.primary[100],
    backgroundColor: colors.primary[50],
  },
  aiIcon: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: borderRadius.lg,
    backgroundColor: colors.white,
  },
  aiCopy: { flex: 1 },
  aiTitle: {
    color: colors.text.primary,
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
  },
  aiSubtitle: {
    marginTop: 2,
    color: colors.text.secondary,
    fontSize: fontSize.xs,
  },
  leaderboardCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginHorizontal: spacing.lg,
    marginTop: spacing.sm,
    padding: spacing.md,
    borderRadius: borderRadius.xl,
    borderWidth: 1,
    borderColor: colors.warning[200],
    backgroundColor: colors.warning[50],
  },
  leaderboardIcon: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: borderRadius.lg,
    backgroundColor: colors.white,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    marginTop: spacing['2xl'],
  },
  sectionTitle: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
  },
  sectionHint: {
    fontSize: fontSize.xs,
    color: colors.text.tertiary,
  },
  tilesScroll: {
    marginTop: spacing.md,
  },
  tilesRow: {
    gap: spacing.xs,
    paddingHorizontal: spacing.lg,
  },
  tile: {
    width: 78,
    height: 68,
    borderRadius: borderRadius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 4,
    backgroundColor: colors.background.secondary,
  },
  tileActive: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border.light,
    ...shadows.sm,
  },
  tileLabel: {
    fontSize: 11,
    color: colors.text.secondary,
    textAlign: 'center',
  },
  tileLabelActive: {
    color: colors.text.primary,
    fontWeight: fontWeight.semibold,
  },
  resultsHeader: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    marginTop: spacing['2xl'],
    marginBottom: spacing.md,
  },
  resultsTitleBlock: {
    flex: 1,
    paddingRight: spacing.md,
  },
  resultsTitle: {
    fontSize: fontSize.xl,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
    letterSpacing: -0.3,
  },
  resultsSubtitle: {
    fontSize: fontSize.sm,
    color: colors.text.secondary,
    marginTop: 2,
  },
  viewAll: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
    color: colors.primary[600],
  },
  featuredCard: {
    marginHorizontal: spacing.lg,
    overflow: 'hidden',
  },
  featuredImageWrap: {
    height: 168,
    backgroundColor: colors.secondary[100],
  },
  featuredImage: {
    width: '100%',
    height: '100%',
  },
  featuredPlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary[50],
  },
  featuredInitial: {
    fontSize: 44,
    fontWeight: fontWeight.bold,
    color: colors.primary[300],
  },
  ratingPill: {
    position: 'absolute',
    top: spacing.sm,
    right: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: borderRadius.full,
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
  },
  ratingPillText: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
  },
  featuredOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    backgroundColor: 'rgba(15, 23, 42, 0.62)',
  },
  topMatchBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: borderRadius.full,
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    marginBottom: 6,
  },
  topMatchText: {
    fontSize: 11,
    fontWeight: fontWeight.semibold,
    color: colors.primary[700],
  },
  featuredName: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.semibold,
    color: colors.white,
  },
  featuredMeta: {
    fontSize: fontSize.sm,
    color: 'rgba(255, 255, 255, 0.85)',
    marginTop: 2,
  },
  featuredBody: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    padding: spacing.md,
  },
  featuredPriceBlock: {
    flex: 1,
  },
  featuredPrice: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
  },
  featuredPriceUnit: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.normal,
    color: colors.text.secondary,
  },
  featuredSub: {
    fontSize: fontSize.xs,
    color: colors.text.tertiary,
    marginTop: 2,
  },
  featuredButton: {
    borderRadius: borderRadius.full,
    paddingHorizontal: spacing.lg,
  },
  moreHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    marginTop: spacing.xl,
    marginBottom: spacing.sm,
  },
  moreTitle: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
  },
  moreBadge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: borderRadius.full,
    borderWidth: 1,
    borderColor: colors.border.light,
  },
  moreBadgeText: {
    fontSize: 11,
    color: colors.text.secondary,
  },
  moreList: {
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
  },
  rowCard: {
    padding: spacing.sm,
  },
  rowContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  rowImage: {
    width: 76,
    height: 76,
    borderRadius: borderRadius.lg,
  },
  rowPlaceholder: {
    backgroundColor: colors.primary[50],
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowInitial: {
    fontSize: fontSize.xl,
    fontWeight: fontWeight.bold,
    color: colors.primary[300],
  },
  rowInfo: {
    flex: 1,
  },
  rowNameLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  rowName: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
    flexShrink: 1,
  },
  rowProfession: {
    fontSize: fontSize.sm,
    color: colors.text.secondary,
    marginTop: 2,
  },
  rowRatingLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    marginTop: 4,
  },
  rowRating: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
    color: colors.text.primary,
  },
  rowReviews: {
    fontSize: fontSize.sm,
    color: colors.text.tertiary,
  },
  rowPrice: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
    marginLeft: spacing.xs,
  },
  rowAvailability: {
    fontSize: fontSize.xs,
    color: colors.success[600],
    marginTop: 3,
  },
  loadingCard: {
    marginHorizontal: spacing.lg,
    padding: spacing['2xl'],
    alignItems: 'center',
    borderRadius: borderRadius.xl,
    backgroundColor: colors.background.secondary,
  },
  loadingText: {
    fontSize: fontSize.sm,
    color: colors.text.secondary,
  },
  emptyCard: {
    marginHorizontal: spacing.lg,
    alignItems: 'center',
    paddingVertical: spacing['2xl'],
  },
  emptyTitle: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
    marginTop: spacing.md,
  },
  emptySubtitle: {
    fontSize: fontSize.sm,
    color: colors.text.tertiary,
    marginTop: spacing.xs,
    textAlign: 'center',
    paddingHorizontal: spacing.md,
  },
});
