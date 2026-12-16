import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TextInput,
  Pressable,
  Modal,
  Image,
  ScrollView,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Button,
  Card,
  VerifiedBadge,
  WorkerGridSkeleton,
} from '../../src/components/ui';
import { useWorkerStore } from '../../src/stores/worker';
import { useAuthStore } from '../../src/stores/auth';
import { useAiIntakeStore } from '../../src/stores/ai-intake';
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
import { FavoriteButton } from '../../src/components/workers/FavoriteButton';

const CITIES = [
  'Bengaluru',
  'Mumbai',
  'Delhi',
  'Hyderabad',
  'Chennai',
  'Kolkata',
  'Pune',
  'Jaipur',
  'Ahmedabad',
  'Lucknow',
  'Chandigarh',
];

/** Guests can browse this many pros before the login gate stops the list. */
const GUEST_VISIBLE_LIMIT = 20;

const RATINGS = [
  { label: '4.5+', value: '4.5' },
  { label: '4.0+', value: '4' },
  { label: '3.5+', value: '3.5' },
];

const SORTS = [
  { label: 'Trust score', value: 'trustScore' },
  { label: 'Rating', value: 'rating' },
  { label: 'Price', value: 'price' },
  { label: 'Experience', value: 'experience' },
];

type PickerOption = { label: string; value: string };
type PickerState = {
  title: string;
  options: PickerOption[];
  selected: string;
  onSelect: (value: string) => void;
};

function WorkerGridCard({
  worker,
  jobDescription,
}: {
  worker: WorkerListItem;
  jobDescription?: string;
}) {
  const name = getFullName(worker.user.firstName, worker.user.lastName);
  const profession =
    worker.professions.find((item) => item.isPrimary) ?? worker.professions[0];

  return (
    <Pressable
      style={({ pressed }) => [
        styles.gridCard,
        pressed && styles.gridCardPressed,
      ]}
      onPress={() =>
        router.push({
          pathname: '/worker/[id]',
          params: { id: worker.id, aiDraft: jobDescription ? '1' : undefined },
        })
      }
    >
      <View style={styles.gridImageWrap}>
        {worker.user.avatarUrl ? (
          <Image
            source={{ uri: worker.user.avatarUrl }}
            style={styles.gridImage}
          />
        ) : (
          <View style={styles.gridPlaceholder}>
            <Text style={styles.gridInitial}>{name.charAt(0)}</Text>
          </View>
        )}
        <View style={styles.gridFavorite}>
          <FavoriteButton workerId={worker.userId} size={18} />
        </View>
        <View
          style={[
            styles.gridAvailabilityBadge,
            !worker.isAvailable && styles.gridUnavailableBadge,
          ]}
        >
          <View
            style={[
              styles.gridAvailabilityDot,
              !worker.isAvailable && styles.gridUnavailableDot,
            ]}
          />
          <Text
            style={[
              styles.gridAvailabilityText,
              !worker.isAvailable && styles.gridUnavailableText,
            ]}
            numberOfLines={1}
          >
            {worker.isAvailable ? 'Available today' : 'Unavailable'}
          </Text>
        </View>
      </View>

      <View style={styles.gridBody}>
        <View style={styles.gridNameRow}>
          <Text style={styles.gridName} numberOfLines={1}>
            {name}
          </Text>
          {worker.verificationStatus === 'VERIFIED' && (
            <VerifiedBadge size={14} />
          )}
        </View>
        <Text style={styles.gridProfession} numberOfLines={2}>
          {profession?.name ?? 'Local professional'}
        </Text>

        <View style={styles.gridRatingRow}>
          <Ionicons name="star" size={12} color={colors.warning[500]} />
          <Text style={styles.gridRating}>
            {worker.averageRating ? worker.averageRating.toFixed(1) : 'New'}
          </Text>
          <Text style={styles.gridReviews}>({worker.totalReviews})</Text>
        </View>

        <View style={styles.gridFooter}>
          <Text style={styles.gridLocation} numberOfLines={1}>
            {worker.location?.city ?? 'Nearby'}
            {worker.distance ? ` · ${formatDistance(worker.distance)}` : ''}
          </Text>
          <Text style={styles.gridPrice} numberOfLines={1}>
            {worker.hourlyRate != null
              ? `${formatCurrency(worker.hourlyRate)}/hr`
              : 'On request'}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

export default function WorkersScreen() {
  const params = useLocalSearchParams<{
    profession?: string;
    aiDraft?: string;
  }>();
  const aiDraft = useAiIntakeStore((state) => state.draft);
  const {
    workers,
    fetchWorkers,
    isLoadingWorkers,
    hasMore,
    totalWorkers,
    filters,
    setFilters,
    clearFilters,
    professions,
    fetchProfessions,
  } = useWorkerStore();
  const { user, isAuthenticated } = useAuthStore();

  const [searchQuery, setSearchQuery] = useState(filters.search ?? '');
  const [picker, setPicker] = useState<PickerState | null>(null);
  const { label, locating, detectLocation, restoreSavedLocation } =
    useCurrentLocation();

  useEffect(() => {
    fetchProfessions();
  }, [fetchProfessions]);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      if (params.profession) {
        setFilters({ profession: params.profession });
        return;
      }

      // Reuse the saved location so opening Explore directly still searches nearby.
      const current = useWorkerStore.getState().filters;
      const hasFilters = Boolean(
        current.profession ||
          current.city ||
          current.search ||
          current.minRating != null ||
          current.verified ||
          current.available ||
          current.latitude != null,
      );

      const restored = hasFilters ? false : await restoreSavedLocation();
      if (cancelled || restored) return;

      fetchWorkers(true);
    })();

    return () => {
      cancelled = true;
    };
  }, [params.profession, restoreSavedLocation, fetchWorkers, setFilters]);

  useEffect(() => {
    setSearchQuery(filters.search ?? '');
  }, [filters.search]);

  const activeFiltersCount = Object.keys(filters).filter((key) =>
    Boolean(filters[key as keyof typeof filters]),
  ).length;

  const handleSearch = useCallback(() => {
    setFilters({ search: searchQuery.trim() || undefined });
  }, [searchQuery, setFilters]);

  const openProfessionPicker = () =>
    setPicker({
      title: 'Service',
      selected: filters.profession ?? '',
      options: [
        { label: 'All services', value: '' },
        ...professions.map((profession) => ({
          label: profession.name,
          value: profession.slug,
        })),
      ],
      onSelect: (value) => setFilters({ profession: value || undefined }),
    });

  const openCityPicker = () =>
    setPicker({
      title: 'City',
      selected: filters.city ?? '',
      options: [
        { label: 'All cities', value: '' },
        ...CITIES.map((city) => ({ label: city, value: city })),
      ],
      onSelect: (value) =>
        setFilters({
          city: value || undefined,
          latitude: undefined,
          longitude: undefined,
          radiusKm: undefined,
        }),
    });

  const openRatingPicker = () =>
    setPicker({
      title: 'Minimum rating',
      selected: filters.minRating != null ? String(filters.minRating) : '',
      options: [{ label: 'Any rating', value: '' }, ...RATINGS],
      onSelect: (value) =>
        setFilters({ minRating: value ? Number(value) : undefined }),
    });

  const openSortPicker = () =>
    setPicker({
      title: 'Sort by',
      selected: filters.sortBy ?? 'trustScore',
      options: SORTS,
      onSelect: (value) =>
        setFilters({
          sortBy: value as 'trustScore' | 'rating' | 'price' | 'experience',
        }),
    });

  const professionName = professions.find(
    (item) => item.slug === filters.profession,
  )?.name;

  const guestLocked = !isAuthenticated && workers.length >= GUEST_VISIBLE_LIMIT;

  // After a guest logs in on this screen, load the rest of the list.
  useEffect(() => {
    if (isAuthenticated && workers.length <= GUEST_VISIBLE_LIMIT && hasMore) {
      void fetchWorkers();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated]);

  const renderHeader = () => (
    <View style={styles.headerBlock}>
      <View style={styles.brandRow}>
        <View style={styles.brandLeft}>
          <BrandMark />
          <Text style={styles.brandName}>MistriPe</Text>
        </View>
        <Pressable
          style={styles.avatarButton}
          onPress={() => router.push(isAuthenticated ? '/profile' : '/auth')}
          accessibilityLabel={isAuthenticated ? 'Open your profile' : 'Log in'}
        >
          {isAuthenticated && user?.avatarUrl ? (
            <Image
              source={{ uri: user.avatarUrl }}
              style={styles.avatarImage}
            />
          ) : isAuthenticated ? (
            <Text style={styles.avatarInitial}>
              {user?.firstName?.charAt(0)?.toUpperCase() ?? 'U'}
            </Text>
          ) : (
            <Ionicons
              name="person-outline"
              size={18}
              color={colors.primary[700]}
            />
          )}
        </Pressable>
      </View>

      <Text style={styles.title}>Find trusted local pros</Text>
      <Text style={styles.subtitle}>
        Verified help, right around the corner.
      </Text>

      <Pressable
        onPress={() => router.push('/book-service')}
        style={{
          marginTop: spacing.sm,
          marginBottom: spacing.xs,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderRadius: borderRadius.xl,
          borderWidth: 1,
          borderColor: colors.primary[200],
          backgroundColor: colors.primary[50],
          paddingHorizontal: spacing.md,
          paddingVertical: spacing.sm,
        }}
      >
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.xs,
          }}
        >
          <Ionicons name="flash" size={16} color={colors.primary[600]} />
          <Text
            style={{
              fontSize: fontSize.xs,
              fontWeight: fontWeight.semibold,
              color: colors.primary[700],
            }}
          >
            Post an open job &amp; compare quotes
          </Text>
        </View>
        <Ionicons name="arrow-forward" size={16} color={colors.primary[600]} />
      </Pressable>

      <View style={styles.searchRow}>
        <View style={styles.searchBar}>
          <Ionicons name="search" size={18} color={colors.text.tertiary} />
          <TextInput
            style={styles.searchInput}
            placeholder="Plumber, electrician, cleaner…"
            placeholderTextColor={colors.text.tertiary}
            value={searchQuery}
            onChangeText={setSearchQuery}
            onSubmitEditing={handleSearch}
            returnKeyType="search"
          />
          {searchQuery.length > 0 && (
            <Pressable
              hitSlop={8}
              onPress={() => {
                setSearchQuery('');
                setFilters({ search: undefined });
              }}
            >
              <Ionicons
                name="close-circle"
                size={18}
                color={colors.text.tertiary}
              />
            </Pressable>
          )}
        </View>

        <Pressable
          style={[
            styles.iconButton,
            activeFiltersCount > 0 && styles.iconButtonActive,
          ]}
          onPress={openSortPicker}
        >
          <Ionicons
            name="options-outline"
            size={20}
            color={
              activeFiltersCount > 0 ? colors.white : colors.text.secondary
            }
          />
        </Pressable>
      </View>

      <LocationRow
        label={
          locating
            ? 'Finding your location…'
            : filters.city ??
              (filters.latitude != null ? label ?? 'Near you' : 'All of India')
        }
        locating={locating}
        onPress={detectLocation}
        style={styles.locationRow}
      />

      <View style={styles.selectRow}>
        <Pressable style={styles.selectChip} onPress={openProfessionPicker}>
          <Text style={styles.selectChipText} numberOfLines={1}>
            {professionName ?? 'All services'}
          </Text>
          <Ionicons
            name="chevron-down"
            size={14}
            color={colors.text.tertiary}
          />
        </Pressable>

        <Pressable style={styles.selectChip} onPress={openCityPicker}>
          <Text style={styles.selectChipText} numberOfLines={1}>
            {filters.city ??
              (filters.latitude != null ? label ?? 'Near you' : 'All cities')}
          </Text>
          <Ionicons
            name="chevron-down"
            size={14}
            color={colors.text.tertiary}
          />
        </Pressable>

        <Pressable style={styles.selectChip} onPress={openRatingPicker}>
          <Text style={styles.selectChipText} numberOfLines={1}>
            {filters.minRating != null ? `${filters.minRating}+` : 'Any rating'}
          </Text>
          <Ionicons
            name="chevron-down"
            size={14}
            color={colors.text.tertiary}
          />
        </Pressable>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.quickFilters}
      >
        <Pressable
          style={[
            styles.quickChip,
            filters.available && styles.quickChipActive,
          ]}
          onPress={() => setFilters({ available: !filters.available })}
        >
          <Text
            style={[
              styles.quickChipText,
              filters.available && styles.quickChipTextActive,
            ]}
          >
            Available now
          </Text>
        </Pressable>

        <Pressable
          style={[styles.quickChip, filters.verified && styles.quickChipActive]}
          onPress={() => setFilters({ verified: !filters.verified })}
        >
          <Text
            style={[
              styles.quickChipText,
              filters.verified && styles.quickChipTextActive,
            ]}
          >
            Verified
          </Text>
        </Pressable>

        <Pressable
          style={[
            styles.quickChip,
            filters.minRating === 4 && styles.quickChipActive,
          ]}
          onPress={() =>
            setFilters({ minRating: filters.minRating === 4 ? undefined : 4 })
          }
        >
          <Text
            style={[
              styles.quickChipText,
              filters.minRating === 4 && styles.quickChipTextActive,
            ]}
          >
            4+ rating
          </Text>
        </Pressable>

        {activeFiltersCount > 0 && (
          <Pressable style={styles.clearChip} onPress={clearFilters}>
            <Text style={styles.clearChipText}>Clear all</Text>
          </Pressable>
        )}
      </ScrollView>

      <View style={styles.resultsHeader}>
        <Text style={styles.resultsTitle}>Top rated near you</Text>
        <Text style={styles.resultsCount}>
          {isLoadingWorkers && workers.length === 0
            ? 'Finding pros…'
            : guestLocked
            ? `${workers.length} of ${totalWorkers || workers.length}`
            : `${workers.length} shown`}
        </Text>
      </View>
    </View>
  );

  const renderFooter = () => {
    if (workers.length === 0) return null;
    if (guestLocked) {
      // Leave room so the gate card does not cover the last row.
      return <View style={{ height: 220 }} />;
    }
    if (isLoadingWorkers || hasMore) {
      return (
        <View style={styles.footer}>
          {isLoadingWorkers ? <WorkerGridSkeleton count={2} /> : null}
        </View>
      );
    }
    return null;
  };

  const renderEmpty = () => {
    if (isLoadingWorkers) {
      return <WorkerGridSkeleton count={6} />;
    }
    return (
      <Card variant="outlined" style={styles.emptyCard}>
        <Ionicons
          name="search-outline"
          size={40}
          color={colors.secondary[300]}
        />
        <Text style={styles.emptyTitle}>No pros found</Text>
        <Text style={styles.emptySubtitle}>
          No pros match that search. Try another service or adjust your filters.
        </Text>
        <Button
          title="Clear filters"
          variant="outline"
          size="sm"
          onPress={clearFilters}
          style={styles.emptyButton}
        />
      </Card>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <FlatList
        data={workers}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <WorkerGridCard
            worker={item}
            jobDescription={
              params.aiDraft === '1' ? aiDraft ?? undefined : undefined
            }
          />
        )}
        numColumns={2}
        columnWrapperStyle={styles.gridRow}
        ListHeaderComponent={renderHeader}
        ListFooterComponent={renderFooter}
        ListEmptyComponent={renderEmpty}
        onEndReached={() => {
          if (guestLocked) return;
          if (hasMore && !isLoadingWorkers) {
            void fetchWorkers();
          }
        }}
        onEndReachedThreshold={0.4}
        contentContainerStyle={[
          styles.listContent,
          guestLocked && styles.listContentLocked,
        ]}
        showsVerticalScrollIndicator={false}
      />

      {guestLocked && (
        <View style={styles.gateOverlay} pointerEvents="box-none">
          <View style={styles.gateShade} pointerEvents="none" />
          <View style={styles.gateCard}>
            <View style={styles.gateIcon}>
              <Ionicons
                name="lock-closed"
                size={20}
                color={colors.primary[600]}
              />
            </View>
            <Text style={styles.gateTitle}>Log in to see all pros</Text>
            <Text style={styles.gateText}>
              You have seen {workers.length} of {totalWorkers || workers.length}{' '}
              pros near you. Log in to keep browsing.
            </Text>
            <Button
              title="Log in"
              onPress={() => router.push('/auth')}
              style={styles.gateButton}
            />
            <Pressable
              onPress={() => router.push('/auth/signup')}
              hitSlop={8}
              style={styles.gateSignup}
            >
              <Text style={styles.gateSignupText}>
                New here? Create an account
              </Text>
            </Pressable>
          </View>
        </View>
      )}

      <Modal
        visible={picker !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setPicker(null)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setPicker(null)}>
          <Pressable style={styles.sheet} onPress={() => {}}>
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>{picker?.title}</Text>
              <Pressable onPress={() => setPicker(null)} hitSlop={8}>
                <Ionicons
                  name="close"
                  size={22}
                  color={colors.text.secondary}
                />
              </Pressable>
            </View>

            <ScrollView
              style={styles.sheetList}
              showsVerticalScrollIndicator={false}
            >
              {picker?.options.map((option) => {
                const active = picker.selected === option.value;
                return (
                  <Pressable
                    key={`${picker.title}-${option.value}`}
                    style={styles.sheetOption}
                    onPress={() => {
                      picker.onSelect(option.value);
                      setPicker(null);
                    }}
                  >
                    <Text
                      style={[
                        styles.sheetOptionText,
                        active && styles.sheetOptionTextActive,
                      ]}
                    >
                      {option.label}
                    </Text>
                    {active && (
                      <Ionicons
                        name="checkmark"
                        size={18}
                        color={colors.primary[600]}
                      />
                    )}
                  </Pressable>
                );
              })}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background.primary,
  },
  listContent: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing['3xl'],
    flexGrow: 1,
  },
  listContentLocked: {
    opacity: 0.5,
  },
  gateOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl,
  },
  gateShade: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 260,
    backgroundColor: 'rgba(255,255,255,0.6)',
  },
  gateCard: {
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
    borderRadius: borderRadius['2xl'],
    borderWidth: 1,
    borderColor: colors.border.light,
    backgroundColor: colors.white,
    ...shadows.lg,
  },
  gateIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary[50],
    marginBottom: spacing.sm,
  },
  gateTitle: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
    textAlign: 'center',
  },
  gateText: {
    marginTop: 4,
    fontSize: fontSize.sm,
    color: colors.text.secondary,
    textAlign: 'center',
  },
  gateButton: {
    alignSelf: 'stretch',
    marginTop: spacing.md,
  },
  gateSignup: {
    marginTop: spacing.sm,
  },
  gateSignupText: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
    color: colors.primary[600],
  },
  headerBlock: {
    paddingTop: spacing.md,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brandLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  brandName: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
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
  title: {
    marginTop: spacing.xl,
    fontSize: 26,
    lineHeight: 32,
    fontWeight: fontWeight.bold,
    color: colors.text.primary,
    letterSpacing: -0.4,
  },
  subtitle: {
    marginTop: spacing.xs,
    fontSize: fontSize.sm,
    color: colors.text.secondary,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.lg,
  },
  searchBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    height: 48,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border.light,
    backgroundColor: colors.white,
  },
  searchInput: {
    flex: 1,
    fontSize: fontSize.sm,
    color: colors.text.primary,
  },
  iconButton: {
    width: 48,
    height: 48,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border.light,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconButtonActive: {
    backgroundColor: colors.primary[600],
    borderColor: colors.primary[600],
  },
  locationRow: {
    marginTop: spacing.md,
  },
  selectRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  selectChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
    height: 42,
    paddingHorizontal: spacing.sm,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.border.light,
    backgroundColor: colors.white,
  },
  selectChipText: {
    flex: 1,
    fontSize: 11,
    fontWeight: fontWeight.medium,
    color: colors.text.secondary,
  },
  quickFilters: {
    gap: spacing.sm,
    paddingTop: spacing.md,
    paddingRight: spacing.lg,
  },
  quickChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
    borderRadius: borderRadius.full,
    borderWidth: 1,
    borderColor: colors.border.medium,
    backgroundColor: colors.white,
  },
  quickChipActive: {
    backgroundColor: colors.primary[50],
    borderColor: colors.primary[300],
  },
  quickChipText: {
    fontSize: fontSize.xs,
    color: colors.text.secondary,
  },
  quickChipTextActive: {
    color: colors.primary[700],
    fontWeight: fontWeight.medium,
  },
  clearChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
  },
  clearChipText: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.medium,
    color: colors.primary[600],
  },
  resultsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.xl,
    marginBottom: spacing.md,
  },
  resultsTitle: {
    fontSize: fontSize.xl,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
    letterSpacing: -0.3,
  },
  resultsCount: {
    fontSize: fontSize.xs,
    color: colors.text.tertiary,
  },
  gridRow: {
    justifyContent: 'space-between',
  },
  gridCard: {
    width: '48%',
    marginBottom: spacing.md,
    borderRadius: borderRadius.xl,
    borderWidth: 1,
    borderColor: colors.border.light,
    backgroundColor: colors.white,
    overflow: 'hidden',
    ...shadows.sm,
  },
  gridCardPressed: {
    opacity: 0.92,
  },
  gridImageWrap: {
    position: 'relative',
    height: 118,
    backgroundColor: colors.secondary[100],
  },
  gridImage: {
    width: '100%',
    height: '100%',
  },
  gridPlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary[50],
  },
  gridInitial: {
    fontSize: 30,
    fontWeight: fontWeight.bold,
    color: colors.primary[300],
  },
  gridAvailabilityBadge: {
    position: 'absolute',
    left: spacing.xs,
    bottom: spacing.xs,
    maxWidth: '90%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: borderRadius.full,
    backgroundColor: 'rgba(255,255,255,0.96)',
  },
  gridFavorite: {
    position: 'absolute',
    top: spacing.xs,
    right: spacing.xs,
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: borderRadius.full,
    backgroundColor: 'rgba(255,255,255,0.96)',
  },
  gridUnavailableBadge: {
    backgroundColor: 'rgba(255,255,255,0.94)',
  },
  gridAvailabilityDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.success[500],
  },
  gridUnavailableDot: {
    backgroundColor: colors.text.tertiary,
  },
  gridAvailabilityText: {
    flexShrink: 1,
    fontSize: 9,
    fontWeight: fontWeight.semibold,
    color: colors.success[700],
  },
  gridUnavailableText: {
    color: colors.text.secondary,
  },
  gridBody: {
    padding: spacing.sm,
    gap: 2,
  },
  gridNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  gridName: {
    flexShrink: 1,
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
  },
  gridProfession: {
    fontSize: fontSize.xs,
    color: colors.text.secondary,
  },
  gridRatingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    marginTop: 2,
  },
  gridRating: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.medium,
    color: colors.text.primary,
  },
  gridReviews: {
    fontSize: fontSize.xs,
    color: colors.text.tertiary,
  },
  gridPrice: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
    flexShrink: 0,
  },
  gridLocation: {
    flex: 1,
    minWidth: 0,
    fontSize: 11,
    color: colors.text.tertiary,
  },
  gridFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
    marginTop: 2,
  },
  footer: {
    paddingVertical: spacing.lg,
    alignItems: 'center',
  },
  loadMore: {
    marginTop: spacing.sm,
    marginBottom: spacing.lg,
    height: 48,
  },
  emptyContainer: {
    paddingVertical: spacing['4xl'],
    alignItems: 'center',
  },
  emptyCard: {
    marginTop: spacing.sm,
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
    textAlign: 'center',
    marginTop: spacing.xs,
    paddingHorizontal: spacing.md,
  },
  emptyButton: {
    marginTop: spacing.lg,
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
  },
  sheet: {
    backgroundColor: colors.white,
    borderTopLeftRadius: borderRadius['2xl'],
    borderTopRightRadius: borderRadius['2xl'],
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl,
    maxHeight: '70%',
  },
  sheetHandle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.border.medium,
    marginTop: spacing.sm,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.light,
  },
  sheetTitle: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
  },
  sheetList: {
    marginTop: spacing.xs,
  },
  sheetOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.light,
  },
  sheetOptionText: {
    fontSize: fontSize.base,
    color: colors.text.secondary,
  },
  sheetOptionTextActive: {
    color: colors.primary[700],
    fontWeight: fontWeight.semibold,
  },
});
