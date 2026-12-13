import React from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../src/lib/api';
import {
  MessageRowSkeleton,
  ShimmerList,
} from '../src/components/ui';
import { colors } from '../src/theme/colors';
import {
  borderRadius,
  fontSize,
  fontWeight,
  spacing,
} from '../src/theme/spacing';

type Period = 'week' | 'month' | 'year';
interface Entry {
  workerId: string;
  name: string;
  avatarUrl: string | null;
  profession: { name: string; slug: string } | null;
  location: { city: string; state: string } | null;
  completedJobs: number;
  averageRating: number;
  reviewCount: number;
  rank: number;
}
interface Board {
  start: string;
  end: string;
  entries: Entry[];
}
interface Profession {
  name: string;
  slug: string;
}

const PERIODS: { key: Period; label: string }[] = [
  { key: 'week', label: 'Week' },
  { key: 'month', label: 'Month' },
  { key: 'year', label: 'Year' },
];

export default function LeaderboardScreen() {
  const [period, setPeriod] = React.useState<Period>('month');
  const [city, setCity] = React.useState('');
  const [cityFilter, setCityFilter] = React.useState('');
  const [profession, setProfession] = React.useState('');
  const [professions, setProfessions] = React.useState<Profession[]>([]);
  const [board, setBoard] = React.useState<Board | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');

  React.useEffect(() => {
    const timer = setTimeout(() => setCityFilter(city.trim()), 300);
    return () => clearTimeout(timer);
  }, [city]);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError('');
    const query = new URLSearchParams({ period });
    if (cityFilter) query.set('city', cityFilter);
    if (profession) query.set('profession', profession);
    try {
      const leaderboard = await api.get<Board>(
        `/workers/leaderboard?${query.toString()}`,
      );
      setBoard(leaderboard.data ?? null);
      if (!professions.length) {
        try {
          const professionResponse = await api.get<Profession[]>(
            '/professions',
          );
          if (professionResponse.data) setProfessions(professionResponse.data);
        } catch {
          // The leaderboard remains useful if the filter catalog is unavailable.
        }
      }
    } catch (requestError: any) {
      setError(
        requestError?.error?.message ||
          'Could not load the leaderboard. Try again.',
      );
    } finally {
      setLoading(false);
    }
  }, [period, cityFilter, profession, professions.length]);

  React.useEffect(() => {
    void load();
  }, [load]);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl refreshing={loading} onRefresh={() => void load()} />
        }
      >
        <Pressable onPress={() => router.back()} style={styles.back}>
          <Ionicons name="chevron-back" size={20} color={colors.primary[700]} />
          <Text style={styles.backText}>Back</Text>
        </Pressable>
        <View style={styles.heroIcon}>
          <Ionicons name="trophy" size={24} color={colors.warning[700]} />
        </View>
        <Text style={styles.eyebrow}>MISTRIPE RECOGNITION</Text>
        <Text style={styles.title}>Great work deserves to be seen.</Text>
        <Text style={styles.subtitle}>
          Discover verified pros recognized for excellent, recently completed
          work.
        </Text>

        <View style={styles.periods}>
          {PERIODS.map((item) => (
            <Pressable
              key={item.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: period === item.key }}
              onPress={() => setPeriod(item.key)}
              style={[
                styles.period,
                period === item.key && styles.periodActive,
              ]}
            >
              <Text
                style={[
                  styles.periodText,
                  period === item.key && styles.periodTextActive,
                ]}
              >
                {item.label}
              </Text>
            </Pressable>
          ))}
        </View>
        <TextInput
          value={city}
          onChangeText={setCity}
          placeholder="Filter by city"
          placeholderTextColor={colors.text.tertiary}
          style={styles.cityInput}
          accessibilityLabel="Filter leaderboard by city"
        />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.professions}
        >
          <Pressable
            onPress={() => setProfession('')}
            style={[styles.filterChip, !profession && styles.filterChipActive]}
          >
            <Text
              style={[
                styles.filterText,
                !profession && styles.filterTextActive,
              ]}
            >
              All services
            </Text>
          </Pressable>
          {professions.map((item) => (
            <Pressable
              key={item.slug}
              onPress={() => setProfession(item.slug)}
              style={[
                styles.filterChip,
                profession === item.slug && styles.filterChipActive,
              ]}
            >
              <Text
                style={[
                  styles.filterText,
                  profession === item.slug && styles.filterTextActive,
                ]}
              >
                {item.name}
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        {board && (
          <Text style={styles.dateRange}>
            {new Date(board.start).toLocaleDateString('en-IN', {
              day: 'numeric',
              month: 'short',
            })}
            {' – '}
            {new Date(board.end).toLocaleDateString('en-IN', {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
            })}
            {' · India time'}
          </Text>
        )}
        {!!error && <Text style={styles.error}>{error}</Text>}
        {loading && !board ? (
          <ShimmerList count={5} renderItem={() => <MessageRowSkeleton />} />
        ) : board?.entries.length ? (
          <View style={styles.list}>
            {board.entries.map((entry) => (
              <Pressable
                key={entry.workerId}
                onPress={() => router.push(`/worker/${entry.workerId}`)}
                style={[styles.card, entry.rank <= 3 && styles.topCard]}
              >
                <View
                  style={[styles.rank, entry.rank === 1 && styles.firstRank]}
                >
                  {entry.rank <= 3 ? (
                    <Ionicons
                      name="medal"
                      size={19}
                      color={colors.warning[700]}
                    />
                  ) : (
                    <Text style={styles.rankText}>#{entry.rank}</Text>
                  )}
                </View>
                <View style={styles.avatar}>
                  {entry.avatarUrl ? (
                    <Image
                      source={{ uri: entry.avatarUrl }}
                      style={styles.avatarImage}
                    />
                  ) : (
                    <Text style={styles.avatarInitial}>
                      {entry.name
                        .split(/\s+/)
                        .map((part) => part[0])
                        .slice(0, 2)
                        .join('')
                        .toUpperCase()}
                    </Text>
                  )}
                </View>
                <View style={styles.workerInfo}>
                  <Text style={styles.workerName} numberOfLines={1}>
                    {entry.name}
                  </Text>
                  <Text style={styles.workerMeta} numberOfLines={1}>
                    {entry.profession?.name ?? 'Local professional'}
                    {entry.location?.city ? ` · ${entry.location.city}` : ''}
                  </Text>
                  <View style={styles.ratingRow}>
                    <Ionicons
                      name="star"
                      size={13}
                      color={colors.warning[600]}
                    />
                    <Text style={styles.rating}>
                      {entry.averageRating.toFixed(1)}
                    </Text>
                    <Text style={styles.reviewCount}>
                      ({entry.reviewCount} reviews)
                    </Text>
                  </View>
                </View>
                <View style={styles.jobCount}>
                  <Text style={styles.jobValue}>{entry.completedJobs}</Text>
                  <Text style={styles.jobLabel}>jobs</Text>
                </View>
              </Pressable>
            ))}
          </View>
        ) : !loading ? (
          <View style={styles.empty}>
            <Ionicons
              name="ribbon-outline"
              size={36}
              color={colors.text.tertiary}
            />
            <Text style={styles.emptyTitle}>
              The leaderboard is taking shape
            </Text>
            <Text style={styles.emptyText}>
              Opted-in, verified pros need at least 3 completed jobs and 2
              approved reviews during this period to qualify.
            </Text>
          </View>
        ) : null}
        <Text style={styles.disclaimer}>
          Ranked by a quality score adjusted for review count, then rating and
          completed jobs. Professionals choose whether to appear.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background.secondary },
  content: { padding: spacing.lg, paddingBottom: spacing['3xl'] },
  back: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.xs,
  },
  backText: {
    color: colors.primary[700],
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
  },
  heroIcon: {
    width: 52,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.xl,
    borderRadius: 26,
    backgroundColor: colors.warning[50],
  },
  eyebrow: {
    marginTop: spacing.md,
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
    lineHeight: 32,
  },
  subtitle: {
    marginTop: spacing.xs,
    color: colors.text.secondary,
    fontSize: fontSize.sm,
    lineHeight: 21,
  },
  periods: {
    flexDirection: 'row',
    gap: spacing.xs,
    marginTop: spacing.lg,
    padding: 4,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.secondary[100],
  },
  period: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.md,
  },
  periodActive: { backgroundColor: colors.white },
  periodText: {
    color: colors.text.secondary,
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
  },
  periodTextActive: {
    color: colors.text.primary,
    fontWeight: fontWeight.semibold,
  },
  cityInput: {
    marginTop: spacing.md,
    paddingHorizontal: spacing.md,
    height: 44,
    borderWidth: 1,
    borderColor: colors.border.light,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.white,
    color: colors.text.primary,
    fontSize: fontSize.sm,
  },
  professions: { gap: spacing.xs, paddingVertical: spacing.md },
  filterChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border.light,
    borderRadius: borderRadius.full,
    backgroundColor: colors.white,
  },
  filterChipActive: {
    borderColor: colors.primary[600],
    backgroundColor: colors.primary[50],
  },
  filterText: { color: colors.text.secondary, fontSize: fontSize.xs },
  filterTextActive: {
    color: colors.primary[700],
    fontWeight: fontWeight.semibold,
  },
  dateRange: {
    marginBottom: spacing.sm,
    color: colors.text.tertiary,
    fontSize: fontSize.xs,
    textAlign: 'center',
  },
  list: { gap: spacing.sm },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: borderRadius.xl,
    backgroundColor: colors.white,
  },
  topCard: { borderWidth: 1, borderColor: colors.warning[200] },
  rank: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 17,
    backgroundColor: colors.secondary[100],
  },
  firstRank: { backgroundColor: colors.warning[100] },
  rankText: {
    color: colors.text.secondary,
    fontSize: fontSize.xs,
    fontWeight: fontWeight.bold,
  },
  avatar: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 21,
    backgroundColor: colors.primary[50],
  },
  avatarImage: { width: 42, height: 42, borderRadius: 21 },
  avatarInitial: {
    color: colors.primary[700],
    fontSize: fontSize.sm,
    fontWeight: fontWeight.bold,
  },
  workerInfo: { flex: 1, minWidth: 0 },
  workerName: {
    color: colors.text.primary,
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
  },
  workerMeta: {
    marginTop: 2,
    color: colors.text.secondary,
    fontSize: fontSize.xs,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    marginTop: 4,
  },
  rating: {
    color: colors.text.primary,
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
  },
  reviewCount: { color: colors.text.tertiary, fontSize: fontSize.xs },
  jobCount: { alignItems: 'center', minWidth: 34 },
  jobValue: {
    color: colors.text.primary,
    fontSize: fontSize.base,
    fontWeight: fontWeight.bold,
  },
  jobLabel: { color: colors.text.tertiary, fontSize: 10 },
  loader: { marginTop: spacing.xl },
  error: {
    marginTop: spacing.md,
    color: colors.error[700],
    fontSize: fontSize.sm,
    textAlign: 'center',
  },
  empty: {
    alignItems: 'center',
    marginTop: spacing.lg,
    padding: spacing.xl,
    borderRadius: borderRadius.xl,
    backgroundColor: colors.white,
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
    fontSize: fontSize.xs,
    lineHeight: 18,
    textAlign: 'center',
  },
  disclaimer: {
    marginTop: spacing.lg,
    color: colors.text.tertiary,
    fontSize: fontSize.xs,
    lineHeight: 17,
    textAlign: 'center',
  },
});
