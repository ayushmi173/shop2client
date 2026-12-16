import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Pressable,
  Alert,
  Linking,
  Share,
} from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  Card,
  Avatar,
  Badge,
  Button,
  ShimmerProfile,
  VerifiedBadge,
} from '../../src/components/ui';
import { useWorkerStore } from '../../src/stores/worker';
import { useAuthStore } from '../../src/stores/auth';
import { triggerHaptic } from '../../src/lib/haptics';
import { api } from '../../src/lib/api';
import { colors } from '../../src/theme/colors';
import {
  spacing,
  fontSize,
  fontWeight,
  borderRadius,
  shadows,
} from '../../src/theme/spacing';
import { getFullName, formatCurrency } from '../../src/lib/utils';

const TIME_SLOTS = ['9:00 AM', '11:30 AM', '2:00 PM'];

const buildDates = () =>
  Array.from({ length: 5 }, (_, index) => {
    const date = new Date();
    date.setDate(date.getDate() + index);
    return {
      key: date.toISOString().slice(0, 10),
      weekday: date.toLocaleDateString('en-IN', { weekday: 'short' }),
      day: date.getDate(),
    };
  });

export default function WorkerDetailScreen() {
  const { id, aiDraft } = useLocalSearchParams<{
    id: string;
    aiDraft?: string;
  }>();
  const { selectedWorker, fetchWorkerById, isLoadingDetail } = useWorkerStore();
  const { isAuthenticated } = useAuthStore();

  const [isFavorite, setIsFavorite] = useState(false);
  const [workerPhone, setWorkerPhone] = useState('');
  const dates = useMemo(buildDates, []);
  const [selectedDate, setSelectedDate] = useState(dates[1].key);
  const [selectedTime, setSelectedTime] = useState(TIME_SLOTS[0]);

  useEffect(() => {
    if (id) {
      fetchWorkerById(id);
    }
  }, [id, fetchWorkerById]);

  const selectedWorkerId = selectedWorker?.id;
  const selectedWorkerUserId = selectedWorker?.userId;

  useEffect(() => {
    if (!isAuthenticated || !selectedWorkerId || !selectedWorkerUserId) return;
    let cancelled = false;
    api
      .get<{ isFavorite: boolean }>(`/favorites/${selectedWorkerUserId}/check`)
      .then((res) => {
        if (!cancelled && res.data) setIsFavorite(Boolean(res.data.isFavorite));
      })
      .catch(() => {});
    api
      .get<{ phone?: string }>(`/workers/${selectedWorkerId}/contact`)
      .then((res) => {
        if (!cancelled && res.data?.phone) setWorkerPhone(res.data.phone);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, selectedWorkerId, selectedWorkerUserId]);

  const handleFavorite = async () => {
    if (!isAuthenticated) {
      Alert.alert('Login Required', 'Please login to save favorites', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Login', onPress: () => router.push('/auth/login') },
      ]);
      return;
    }

    const targetId = selectedWorker?.userId ?? selectedWorker?.id;
    if (!targetId) return;

    const previous = isFavorite;
    setIsFavorite(!previous);
    triggerHaptic('light');

    try {
      if (previous) {
        await api.delete(`/favorites/${targetId}`);
      } else {
        await api.post('/favorites', { workerId: targetId });
      }
    } catch {
      setIsFavorite(previous);
      Alert.alert('Error', 'Failed to update favorite');
    }
  };

  if (isLoadingDetail || !selectedWorker) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <ShimmerProfile />
      </SafeAreaView>
    );
  }

  const worker = selectedWorker;
  const fullName = getFullName(worker.user.firstName, worker.user.lastName);
  const firstName = worker.user.firstName;
  const primaryProfession =
    worker.professions.find((p) => p.isPrimary) || worker.professions[0];
  const verified = worker.verificationStatus === 'VERIFIED';
  const rating = worker.averageRating || 0;

  const handleShareProfile = async () => {
    triggerHaptic('light');
    try {
      await Share.share({
        title: `${fullName} on MistriPe`,
        message: `Check out ${fullName} (${
          primaryProfession?.name || 'Local Pro'
        }) on MistriPe!`,
      });
    } catch {
      // Ignore user cancel
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.headerBar}>
        <Pressable
          style={styles.backButton}
          onPress={() =>
            router.canGoBack() ? router.back() : router.replace('/workers')
          }
          hitSlop={8}
        >
          <Ionicons
            name="chevron-back-outline"
            size={20}
            color={colors.primary[600]}
          />
          <Text style={styles.backText}>Search</Text>
        </Pressable>
        <Text style={styles.headerTitle}>Worker profile</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Pressable onPress={() => void handleShareProfile()} hitSlop={8}>
            <Ionicons
              name="share-outline"
              size={21}
              color={colors.text.secondary}
            />
          </Pressable>
          <Pressable
            style={styles.favoriteButton}
            onPress={handleFavorite}
            hitSlop={8}
          >
            <Ionicons
              name={isFavorite ? 'heart' : 'heart-outline'}
              size={22}
              color={isFavorite ? colors.error[500] : colors.text.secondary}
            />
          </Pressable>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Profile card */}
        <Card style={styles.profileCard}>
          <View style={styles.identityRow}>
            <Avatar
              imageUrl={worker.user.avatarUrl}
              firstName={worker.user.firstName}
              lastName={worker.user.lastName}
              size="xl"
            />
            <View style={styles.identityInfo}>
              <View style={styles.nameRow}>
                <Text style={styles.name} numberOfLines={2}>
                  {fullName}
                </Text>
                {verified && <VerifiedBadge size={18} />}
              </View>
              {(worker.completedJobs >= 5 ||
                (rating >= 4.5 && worker.totalReviews >= 3)) && (
                <View
                  style={{
                    flexDirection: 'row',
                    flexWrap: 'wrap',
                    gap: 6,
                    marginTop: 4,
                  }}
                >
                  {worker.completedJobs >= 5 && (
                    <Badge label="Repeat-hired" variant="success" />
                  )}
                  {rating >= 4.5 && worker.totalReviews >= 3 && (
                    <Badge label="Top rated" variant="info" />
                  )}
                </View>
              )}
              <Text style={styles.profession}>
                {primaryProfession?.name || 'Service provider'}
                {worker.experience
                  ? ` · ${worker.experience} years experience`
                  : ''}
              </Text>
              <View style={styles.locationRow}>
                <Ionicons
                  name="location-outline"
                  size={14}
                  color={colors.primary[600]}
                />
                <Text style={styles.location}>
                  {worker.location?.city || 'Bengaluru'}
                  {worker.location?.state ? `, ${worker.location.state}` : ''}
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <View style={styles.statValueRow}>
                <Ionicons name="star" size={14} color={colors.primary[600]} />
                <Text style={styles.statValue}>{rating.toFixed(1)}</Text>
              </View>
              <Text style={styles.statLabel}>
                {worker.totalReviews} reviews
              </Text>
            </View>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{worker.completedJobs}</Text>
              <Text style={styles.statLabel}>Jobs completed</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>
                {formatCurrency(worker.hourlyRate || 0)}
              </Text>
              <Text style={styles.statLabel}>per hour</Text>
            </View>
          </View>

          <Pressable
            style={styles.reviewsLink}
            onPress={() =>
              router.push({
                pathname: '/worker/[id]/reviews',
                params: { id: worker.id, workerId: worker.id, name: fullName },
              })
            }
          >
            <Text style={styles.reviewsLinkText}>
              Read all {worker.totalReviews} reviews
            </Text>
            <Ionicons
              name="chevron-forward"
              size={16}
              color={colors.primary[600]}
            />
          </Pressable>

          {Boolean(worker.minimumCharge) && (
            <View style={styles.minimumChip}>
              <Text style={styles.minimumText}>
                Minimum charge {formatCurrency(worker.minimumCharge || 0)}
              </Text>
            </View>
          )}
        </Card>

        {/* Trust chips */}
        <View style={styles.chipsRow}>
          {rating >= 4.5 && <Badge label="Top rated" variant="neutral" />}
          {/* {verified && <VerifiedBadge size={16} />} */}
          {worker.completedJobs >= 10 && (
            <Badge label="On time" variant="neutral" />
          )}
          {worker.isAvailable && (
            <Badge label="Available now" variant="neutral" />
          )}
        </View>

        {/* About */}
        {worker.bio && (
          <Card style={styles.section}>
            <Text style={styles.sectionTitle}>About {firstName}</Text>
            <Text style={styles.bio}>{worker.bio}</Text>
          </Card>
        )}

        {/* Services */}
        {worker.professions.length > 0 && (
          <Card style={styles.section}>
            <Text style={styles.sectionTitle}>Services</Text>
            <View style={styles.servicesList}>
              {worker.professions.map((prof) => (
                <View key={prof.id} style={styles.serviceItem}>
                  <Ionicons
                    name="checkmark-circle"
                    size={18}
                    color={colors.success[500]}
                  />
                  <Text style={styles.serviceName}>{prof.name}</Text>
                  {prof.isPrimary && (
                    <Badge label="Primary" variant="info" size="sm" />
                  )}
                </View>
              ))}
            </View>
          </Card>
        )}

        {/* Availability */}
        <Card style={styles.section}>
          <Text style={styles.sectionTitle}>Availability</Text>
          <View style={styles.dateRow}>
            {dates.map((date) => {
              const active = selectedDate === date.key;
              return (
                <Pressable
                  key={date.key}
                  style={[styles.dateChip, active && styles.dateChipActive]}
                  onPress={() => setSelectedDate(date.key)}
                >
                  <Text
                    style={[
                      styles.dateWeekday,
                      active && styles.dateTextActive,
                    ]}
                  >
                    {date.weekday}
                  </Text>
                  <Text
                    style={[styles.dateDay, active && styles.dateTextActive]}
                  >
                    {date.day}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <View style={styles.timeRow}>
            {TIME_SLOTS.map((slot) => {
              const active = selectedTime === slot;
              return (
                <Pressable
                  key={slot}
                  style={[styles.timeChip, active && styles.timeChipActive]}
                  onPress={() => setSelectedTime(slot)}
                >
                  <Text
                    style={[styles.timeText, active && styles.timeTextActive]}
                  >
                    {slot}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Card>

        {/* Documents */}
        <Card style={styles.section}>
          <Text style={styles.sectionTitle}>Documents verified</Text>
          <View style={styles.documentRow}>
            <Text style={styles.documentLabel}>Identity</Text>
            <Text style={styles.documentStatus}>
              {verified ? 'Verified' : 'Pending'}
            </Text>
          </View>
          <View style={styles.documentRow}>
            <Text style={styles.documentLabel}>Skill certificate</Text>
            <Text style={styles.documentStatus}>
              {verified ? 'Verified' : 'Pending'}
            </Text>
          </View>
        </Card>
      </ScrollView>

      {/* Bottom actions */}
      <View style={styles.bottomBar}>
        <Button
          title={`Book ${firstName}`}
          variant="primary"
          size="lg"
          onPress={() =>
            router.push({
              pathname: '/book-service',
              params: {
                workerId: worker.id,
                name: fullName,
                participantAvatar: worker.user.avatarUrl ?? '',
                date: selectedDate,
                time: selectedTime,
              },
            })
          }
          style={styles.bookButton}
        />
        <Pressable
          style={styles.iconButton}
          onPress={() => {
            const phone = workerPhone || worker.user.phone;
            if (phone) {
              void Linking.openURL(`tel:${phone}`);
            } else {
              Alert.alert(
                'Sign in required',
                'Sign in to call this professional directly.',
                [
                  { text: 'Cancel', style: 'cancel' },
                  {
                    text: 'Sign in',
                    onPress: () => router.push('/auth/login'),
                  },
                ],
              );
            }
          }}
        >
          <Ionicons name="call-outline" size={20} color={colors.primary[600]} />
        </Pressable>
        <Pressable
          style={styles.messageButton}
          onPress={() =>
            router.push({
              pathname: '/message-aarav',
              params: {
                workerId: worker.id,
                name: fullName,
                aiDraft: aiDraft === '1' ? '1' : undefined,
              },
            })
          }
        >
          <Ionicons
            name="chatbubble-outline"
            size={18}
            color={colors.primary[600]}
          />
          <Text style={styles.messageText}>Message</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background.primary,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background.primary,
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border.light,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    minWidth: 88,
  },
  backText: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
    color: colors.primary[600],
  },
  headerTitle: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
  },
  favoriteButton: {
    width: 32,
    alignItems: 'flex-end',
  },
  scrollContent: {
    padding: spacing.lg,
    paddingBottom: 120,
    gap: spacing.md,
  },
  profileCard: {
    padding: spacing.lg,
    borderRadius: borderRadius['2xl'],
    gap: spacing.lg,
  },
  identityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  identityInfo: {
    flex: 1,
    gap: 4,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    flexWrap: 'wrap',
  },
  name: {
    fontSize: fontSize.xl,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
    letterSpacing: -0.3,
  },
  profession: {
    fontSize: fontSize.sm,
    color: colors.text.secondary,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  location: {
    fontSize: fontSize.sm,
    color: colors.text.secondary,
  },
  statsRow: {
    flexDirection: 'row',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border.light,
    paddingTop: spacing.md,
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  statValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statValue: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
  },
  statLabel: {
    fontSize: fontSize.xs,
    color: colors.text.secondary,
    textAlign: 'center',
  },
  reviewsLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  reviewsLinkText: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
    color: colors.primary[600],
  },
  minimumChip: {
    alignSelf: 'flex-start',
    backgroundColor: colors.background.secondary,
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
  },
  minimumText: {
    fontSize: fontSize.xs,
    color: colors.text.secondary,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  section: {
    padding: spacing.lg,
    borderRadius: borderRadius['2xl'],
  },
  sectionTitle: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
    marginBottom: spacing.md,
  },
  bio: {
    fontSize: fontSize.sm,
    color: colors.text.secondary,
    lineHeight: 22,
  },
  servicesList: {
    gap: spacing.md,
  },
  serviceItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  serviceName: {
    flex: 1,
    fontSize: fontSize.sm,
    color: colors.text.primary,
  },
  dateRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  dateChip: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border.light,
    backgroundColor: colors.white,
    gap: 2,
  },
  dateChipActive: {
    backgroundColor: colors.primary[600],
    borderColor: colors.primary[600],
  },
  dateWeekday: {
    fontSize: 11,
    color: colors.text.secondary,
  },
  dateDay: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
  },
  dateTextActive: {
    color: colors.white,
  },
  timeRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  timeChip: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border.light,
    backgroundColor: colors.white,
  },
  timeChipActive: {
    borderColor: colors.primary[500],
    backgroundColor: colors.primary[50],
  },
  timeText: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
    color: colors.text.secondary,
  },
  timeTextActive: {
    color: colors.primary[600],
  },
  documentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border.light,
    marginTop: spacing.md,
  },
  documentLabel: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
    color: colors.text.primary,
  },
  documentStatus: {
    fontSize: fontSize.sm,
    color: colors.primary[600],
  },
  bottomBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.xl,
    backgroundColor: colors.white,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border.light,
    ...shadows.lg,
  },
  bookButton: {
    flex: 1,
  },
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border.light,
    backgroundColor: colors.background.secondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  messageButton: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border.light,
    backgroundColor: colors.background.secondary,
  },
  messageText: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
    color: colors.primary[600],
  },
});
