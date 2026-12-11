import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  RefreshControl,
  Alert,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Card,
  Avatar,
  Badge,
  Rating,
  CallButton,
  Button,
  Spinner,
  VerifiedBadge,
} from '../../src/components/ui';
import { BrandHeader } from '../../src/components/layout/BrandHeader';
import { api } from '../../src/lib/api';
import { useAuthStore } from '../../src/stores/auth';
import { colors } from '../../src/theme/colors';
import {
  spacing,
  fontSize,
  fontWeight,
  borderRadius,
} from '../../src/theme/spacing';
import { Favorite } from '../../src/types';
import { getFullName } from '../../src/lib/utils';

export default function FavoritesScreen() {
  const { user, isAuthenticated } = useAuthStore();
  const [favorites, setFavorites] = useState<Favorite[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchFavorites = async () => {
    try {
      const response = await api.get<Favorite[]>('/favorites');
      if (response.success && response.data) {
        setFavorites(response.data);
      }
    } catch (error) {
      console.error('Error fetching favorites:', error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isAuthenticated) {
      fetchFavorites();
    } else {
      setIsLoading(false);
    }
  }, [isAuthenticated]);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchFavorites();
    setRefreshing(false);
  };

  const handleRemoveFavorite = async (workerId: string) => {
    Alert.alert(
      'Remove Favorite',
      'Are you sure you want to remove this worker from your favorites?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            try {
              await api.delete(`/favorites/${workerId}`);
              setFavorites((prev) =>
                prev.filter((f) => f.worker.id !== workerId),
              );
            } catch (error) {
              Alert.alert('Error', 'Failed to remove favorite');
            }
          },
        },
      ],
    );
  };

  const renderHeader = () => (
    <View>
      <BrandHeader
        signedIn={isAuthenticated}
        avatarUrl={user?.avatarUrl}
        initial={user?.firstName?.charAt(0)?.toUpperCase()}
        onPressProfile={() =>
          router.push(isAuthenticated ? '/profile' : '/auth')
        }
        onPressLogin={() => router.push('/auth')}
      />
      <Text style={styles.title}>Saved workers</Text>
      <Text style={styles.subtitle}>The pros you want to come back to.</Text>
    </View>
  );

  const renderItem = ({ item }: { item: Favorite }) => {
    const { worker } = item;
    const fullName = getFullName(worker.firstName, worker.lastName);
    const primaryProfession = worker.professions[0];

    return (
      <Card variant="outlined" style={styles.card}>
        <View style={styles.cardHeader}>
          <Avatar
            imageUrl={worker.avatarUrl}
            firstName={worker.firstName}
            lastName={worker.lastName}
            size="lg"
            showOnlineIndicator
            isOnline={worker.isAvailable}
          />

          <View style={styles.cardInfo}>
            <View style={styles.nameRow}>
              <Text style={styles.name} numberOfLines={1}>
                {fullName}
              </Text>
              {worker.verificationStatus === 'VERIFIED' && (
                <VerifiedBadge size={15} />
              )}
            </View>

            <Text style={styles.profession} numberOfLines={1}>
              {primaryProfession?.name || 'Service Provider'}
            </Text>

            {worker.location && (
              <View style={styles.locationRow}>
                <Ionicons
                  name="location"
                  size={13}
                  color={colors.text.tertiary}
                />
                <Text style={styles.location} numberOfLines={1}>
                  {worker.location.city}, {worker.location.state}
                </Text>
              </View>
            )}
          </View>

          <Ionicons
            name="heart"
            size={22}
            color={colors.error[500]}
            onPress={() => handleRemoveFavorite(worker.id)}
          />
        </View>

        <View style={styles.statsRow}>
          <Rating
            rating={worker.averageRating}
            totalReviews={worker.totalReviews}
            size="sm"
          />
          {worker.isAvailable && (
            <Badge label="Available today" variant="success" size="sm" />
          )}
        </View>

        <View style={styles.cardFooter}>
          <CallButton
            phone={worker.phone}
            variant="primary"
            size="md"
            label="Call now"
            showPhone
          />
        </View>
      </Card>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {!isAuthenticated ? (
        <View style={styles.sheet}>
          <BrandHeader onPressLogin={() => router.push('/auth')} />
          <View style={styles.authPrompt}>
            <Ionicons
              name="heart-outline"
              size={44}
              color={colors.secondary[300]}
            />
            <Text style={styles.authTitle}>Save your favourite workers</Text>
            <Text style={styles.authSubtitle}>
              Login to keep the pros you like one tap away.
            </Text>
            <Button
              title="Login"
              variant="primary"
              onPress={() => router.push('/auth')}
              style={styles.authButton}
              fullWidth
            />
          </View>
        </View>
      ) : (
        <FlatList
          data={favorites}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          ListHeaderComponent={renderHeader}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            isLoading ? (
              <View style={styles.loadingEmpty}>
                <Spinner size="md" text="Loading your favorites…" />
              </View>
            ) : (
              <Card variant="outlined" style={styles.emptyCard}>
                <Ionicons
                  name="heart-outline"
                  size={40}
                  color={colors.secondary[300]}
                />
                <Text style={styles.emptyTitle}>No saved workers yet</Text>
                <Text style={styles.emptySubtitle}>
                  Tap into a profile and save the pros you like for quick
                  access.
                </Text>
                <Button
                  title="Browse pros"
                  variant="outline"
                  size="sm"
                  onPress={() => router.push('/workers')}
                  style={styles.browseButton}
                />
              </Card>
            )
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background.primary,
  },
  sheet: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
  listContent: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing['3xl'],
    flexGrow: 1,
  },
  title: {
    marginTop: spacing.xl,
    fontSize: 28,
    lineHeight: 34,
    fontWeight: fontWeight.bold,
    color: colors.text.primary,
    letterSpacing: -0.5,
  },
  subtitle: {
    marginTop: spacing.sm,
    marginBottom: spacing.lg,
    fontSize: fontSize.sm,
    color: colors.text.secondary,
  },
  card: {
    marginBottom: spacing.md,
    padding: spacing.md,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  cardInfo: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  name: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
    flexShrink: 1,
  },
  profession: {
    fontSize: fontSize.sm,
    color: colors.text.secondary,
    marginTop: 2,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: 4,
  },
  location: {
    fontSize: fontSize.xs,
    color: colors.text.tertiary,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border.light,
  },
  cardFooter: {
    marginTop: spacing.md,
  },
  emptyCard: {
    alignItems: 'center',
    paddingVertical: spacing['2xl'],
  },
  loadingEmpty: {
    paddingVertical: spacing['2xl'],
    alignItems: 'center',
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
  browseButton: {
    marginTop: spacing.lg,
  },
  authPrompt: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  authTitle: {
    fontSize: fontSize.xl,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
    marginTop: spacing.lg,
    textAlign: 'center',
  },
  authSubtitle: {
    fontSize: fontSize.sm,
    color: colors.text.secondary,
    marginTop: spacing.sm,
    textAlign: 'center',
  },
  authButton: {
    marginTop: spacing.xl,
    maxWidth: 240,
  },
});
