import React from 'react';
import {
  ActivityIndicator,
  View,
  Text,
  Alert,
  StyleSheet,
  ScrollView,
  Pressable,
  TextInput,
  Modal,
  Platform,
  Linking,
  Image,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import DateTimePicker, {
  type DateTimePickerEvent,
} from '@react-native-community/datetimepicker';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import {
  Card,
  Button,
  Badge,
  Avatar,
  VerifiedBadge,
} from '../src/components/ui';
import { PageLoader } from '../src/components/ui/Spinner';
import { api } from '../src/lib/api';
import { useAuthStore } from '../src/stores/auth';
import { useAiIntakeStore } from '../src/stores/ai-intake';
import {
  LocationUnavailableError,
  detectCurrentLocation,
} from '../src/lib/location';
import {
  PlaceSuggestion,
  resolvePlace,
  reverseGeocodePlace,
  searchPlaces,
} from '../src/lib/place-search';
import { colors } from '../src/theme/colors';
import { WorkerDetail } from '../src/types';
import {
  spacing,
  fontSize,
  fontWeight,
  borderRadius,
} from '../src/theme/spacing';

export default function BookServiceScreen() {
  const params = useLocalSearchParams<{
    workerId?: string;
    name?: string;
    aiDraft?: string;
    date?: string;
    time?: string;
  }>();
  const aiDraft = useAiIntakeStore((state) => state.draft);
  const aiSitePhoto = useAiIntakeStore((state) => state.sitePhoto);
  const clearAiDraft = useAiIntakeStore((state) => state.clearDraft);
  const [selectedTime, setSelectedTime] = React.useState(() => {
    const time = new Date();
    if (params.time) {
      const match = params.time.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
      if (match) {
        const rawH = parseInt(match[1], 10);
        const m = parseInt(match[2], 10);
        const period = match[3].toUpperCase();
        const h = (rawH % 12) + (period === 'PM' ? 12 : 0);
        time.setHours(h, m, 0, 0);
        return time;
      }
    }
    time.setHours(9, 0, 0, 0);
    return time;
  });
  const [showTimePicker, setShowTimePicker] = React.useState(false);
  const [showDatePicker, setShowDatePicker] = React.useState(false);
  const [messageForWorker, setMessageForWorker] = React.useState(
    params.aiDraft === '1' ? aiDraft ?? '' : '',
  );
  const [serviceAddress, setServiceAddress] = React.useState('');
  const [addressCoords, setAddressCoords] = React.useState<{
    latitude: number;
    longitude: number;
  } | null>(null);
  const [savedAddresses, setSavedAddresses] = React.useState<
    Array<{
      id: string;
      label: string;
      address: string;
      latitude?: number | null;
      longitude?: number | null;
    }>
  >([]);
  const [addressSuggestions, setAddressSuggestions] = React.useState<
    PlaceSuggestion[]
  >([]);
  const [addressSearching, setAddressSearching] = React.useState(false);
  const [addressOpen, setAddressOpen] = React.useState(false);
  const [locatingAddress, setLocatingAddress] = React.useState(false);

  // Search addresses only after the user stops typing.
  React.useEffect(() => {
    if (!addressOpen || addressCoords || serviceAddress.trim().length < 3) {
      setAddressSuggestions([]);
      setAddressSearching(false);
      return;
    }

    let cancelled = false;
    setAddressSearching(true);
    const timer = setTimeout(async () => {
      const results = await searchPlaces(serviceAddress);
      if (cancelled) return;
      setAddressSuggestions(results);
      setAddressSearching(false);
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      setAddressSearching(false);
    };
  }, [serviceAddress, addressOpen, addressCoords]);

  const chooseAddressSuggestion = async (suggestion: PlaceSuggestion) => {
    setAddressOpen(false);
    setAddressSuggestions([]);
    setServiceAddress(suggestion.displayName);
    const resolved = await resolvePlace(suggestion);
    if (
      typeof resolved?.latitude === 'number' &&
      typeof resolved?.longitude === 'number'
    ) {
      setServiceAddress(resolved.displayName);
      setAddressCoords({
        latitude: resolved.latitude,
        longitude: resolved.longitude,
      });
    }
  };

  const useCurrentLocation = async () => {
    if (locatingAddress) return;
    setLocatingAddress(true);
    setAddressOpen(false);
    try {
      const detected = await detectCurrentLocation();
      setAddressCoords({
        latitude: detected.latitude,
        longitude: detected.longitude,
      });
      const place = await reverseGeocodePlace(
        detected.latitude,
        detected.longitude,
      );
      setServiceAddress(
        place?.displayName || detected.address || detected.label,
      );
    } catch (error) {
      Alert.alert(
        'Location unavailable',
        error instanceof LocationUnavailableError
          ? error.message
          : "We couldn't get your current location. Please try again.",
      );
    } finally {
      setLocatingAddress(false);
    }
  };

  React.useEffect(() => {
    api
      .get<typeof savedAddresses>('/auth/addresses')
      .then((res) => {
        if (Array.isArray(res.data)) setSavedAddresses(res.data);
      })
      .catch(() => {});
  }, []);
  const [selectedDate, setSelectedDate] = React.useState(() => {
    if (params.date) {
      const parsed = new Date(`${params.date}T00:00:00`);
      if (!Number.isNaN(parsed.getTime())) return parsed;
    }
    const date = new Date();
    date.setDate(date.getDate() + 1);
    return date;
  });
  const [durationHours, setDurationHours] = React.useState(2);
  const [payOnline, setPayOnline] = React.useState(false);
  const [worker, setWorker] = React.useState<WorkerDetail | null>(null);
  const [professions, setProfessions] = React.useState<
    Array<{ id: string; name: string }>
  >([]);
  const [selectedProfessionId, setSelectedProfessionId] = React.useState('');
  const [workerPhone, setWorkerPhone] = React.useState('');

  React.useEffect(() => {
    if (params.workerId) return;
    api
      .get<Array<{ id: string; name: string }>>('/professions')
      .then((res) => {
        if (Array.isArray(res.data) && res.data.length > 0) {
          setProfessions(res.data);
          setSelectedProfessionId(res.data[0].id);
        }
      })
      .catch(() => {});
  }, [params.workerId]);
  const [isLoadingWorker, setIsLoadingWorker] = React.useState(false);
  const [booking, setBooking] = React.useState(false);
  const [sitePhotos, setSitePhotos] = React.useState<string[]>([]);

  // A photo from the AI intake screen goes straight into this booking.
  React.useEffect(() => {
    if (params.aiDraft === '1' && aiSitePhoto) {
      setSitePhotos((prev) => (prev.length > 0 ? prev : [aiSitePhoto]));
    }
  }, [params.aiDraft, aiSitePhoto]);

  const pickSitePhotos = async () => {
    if (sitePhotos.length >= 4) return;
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(
        'Permission needed',
        'Allow photo library access to attach site photos.',
      );
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: 4 - sitePhotos.length,
      quality: 0.45,
      base64: true,
    });
    if (result.canceled || !result.assets?.length) return;
    const added = result.assets
      .slice(0, 4 - sitePhotos.length)
      .map((asset) =>
        asset.base64
          ? `data:${asset.mimeType || 'image/jpeg'};base64,${asset.base64}`
          : null,
      )
      .filter((v): v is string => Boolean(v));
    if (added.length > 0) {
      setSitePhotos((prev) => [...prev, ...added].slice(0, 4));
    }
  };

  const workerName =
    params.name ||
    (worker
      ? `${worker.user.firstName} ${worker.user.lastName ?? ''}`.trim()
      : 'Professional');
  const hourlyRate = worker?.hourlyRate ?? 0;
  const hasHourlyRate = worker?.hourlyRate != null;
  const total = hourlyRate * durationHours;
  const reviewCount = worker?.totalReviews ?? 0;
  const averageRating = worker?.averageRating ?? 0;
  const durationLabel = durationHours === 1 ? 'hour' : 'hours';
  const preferredDate = [
    selectedDate.getFullYear(),
    String(selectedDate.getMonth() + 1).padStart(2, '0'),
    String(selectedDate.getDate()).padStart(2, '0'),
  ].join('-');
  const preferredDateLabel = new Intl.DateTimeFormat('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(selectedDate);
  const selectedTimeLabel = selectedTime.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
  const { isAuthenticated } = useAuthStore();

  const primaryProfession =
    worker?.professions?.find((p) => p.isPrimary) ?? worker?.professions?.[0];

  React.useEffect(() => {
    if (!params.workerId) return;
    let cancelled = false;
    setIsLoadingWorker(true);
    api
      .get<WorkerDetail>(`/workers/${params.workerId}`)
      .then((response) => {
        if (!cancelled) {
          setWorker(response.data ?? null);
          setIsLoadingWorker(false);
        }
      })
      .catch((error) => {
        console.error('Failed to load worker details', error);
        setIsLoadingWorker(false);
      });
    if (isAuthenticated) {
      api
        .get<{ phone?: string }>(`/workers/${params.workerId}/contact`)
        .then((res) => {
          if (!cancelled && res.data?.phone) setWorkerPhone(res.data.phone);
        })
        .catch(() => {});
    }
    return () => {
      cancelled = true;
      setIsLoadingWorker(false);
    };
  }, [params.workerId]);

  const handleConfirmBooking = async () => {
    if (!isAuthenticated) {
      Alert.alert('Login required', 'Please log in to book this service.');
      return;
    }
    const isBroadcast = !params.workerId;
    const professionId = isBroadcast
      ? selectedProfessionId
      : primaryProfession?.id;
    const professionName = isBroadcast
      ? professions.find((p) => p.id === selectedProfessionId)?.name
      : primaryProfession?.name;
    if (!isBroadcast && (!worker || !primaryProfession)) {
      Alert.alert(
        'Unable to book',
        'Worker details could not be loaded. Please try again.',
      );
      return;
    }
    if (!professionId || !professionName) {
      Alert.alert('Service required', 'Please select a service category.');
      return;
    }
    if (!serviceAddress.trim()) {
      Alert.alert(
        'Address required',
        'Please enter the service address for this visit.',
      );
      return;
    }
    const normalizedTime = selectedTimeLabel;

    setBooking(true);
    try {
      const bookingDetails = `Preferred date: ${preferredDateLabel}. Preferred time: ${normalizedTime}. Duration: ${durationHours} ${durationLabel}.`;
      const description = [messageForWorker.trim(), bookingDetails]
        .filter(Boolean)
        .join('\n\n');
      // The mobile API client base URL already includes `/api/v1`.
      const created = await api.post<{ id: string }>('/service-requests', {
        ...(worker ? { workerId: worker.userId } : {}),
        professionId,
        title: `Service request for ${professionName}`,
        description,
        preferredDate,
        preferredTimeSlot: normalizedTime,
        serviceAddress: serviceAddress.trim(),
        ...(addressCoords
          ? {
              serviceLatitude: addressCoords.latitude,
              serviceLongitude: addressCoords.longitude,
            }
          : {}),
        ...(sitePhotos.length > 0 ? { sitePhotos } : {}),
        urgency: 'NORMAL',
        paymentMethod: !isBroadcast && payOnline ? 'ONLINE' : 'LATER',
      });
      if (params.aiDraft === '1') clearAiDraft();

      const bookingId = created.data?.id;
      if (!bookingId) {
        throw {
          error: { message: 'The booking was created but its ID was missing.' },
        };
      }

      if (!isBroadcast && payOnline) {
        // The server calculates the amount; the client only passes duration.
        const order = await api.post<{
          requestId: string;
          orderId: string;
          amount: number;
          currency: string;
          keyId: string;
          description: string;
        }>(`/service-requests/${bookingId}/payment/order`, {
          durationHours,
        });

        if (!order.data?.orderId) {
          throw {
            error: { message: 'The payment window could not be started.' },
          };
        }

        router.replace({
          pathname: '/payment',
          params: {
            requestId: bookingId,
            orderId: order.data.orderId,
            amount: String(order.data.amount),
            currency: order.data.currency,
            keyId: order.data.keyId,
            description: order.data.description,
          },
        });
        return;
      }

      Alert.alert(
        'Request sent',
        `${
          workerName.split(' ')[0]
        } has been notified. We’ll let you know when they respond.`,
        [{ text: 'OK', onPress: () => router.replace('/(tabs)/requests') }],
      );
    } catch (error: any) {
      Alert.alert(
        'Booking failed',
        error?.error?.message || 'Could not create booking. Please try again.',
      );
    } finally {
      setBooking(false);
    }
  };

  const TIME_SLOTS = ['9:00 AM', '11:30 AM', '2:00 PM'];
  const setTimeFromLabel = (label: string) => {
    const [time, period] = label.split(' ');
    const [rawHour, rawMinute] = time.split(':').map(Number);
    const hour = (rawHour % 12) + (period === 'PM' ? 12 : 0);
    const nextTime = new Date(selectedTime);
    nextTime.setHours(hour, rawMinute, 0, 0);
    setSelectedTime(nextTime);
  };
  const handleTimePickerChange = (event: DateTimePickerEvent, value?: Date) => {
    if (Platform.OS !== 'ios' || event.type === 'dismissed') {
      setShowTimePicker(false);
    }
    if (event.type !== 'dismissed' && value) setSelectedTime(value);
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.screen}>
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
                {params.workerId
                  ? `${workerName.split(' ')[0]}’s profile`
                  : 'Back'}
              </Text>
            </Pressable>
            <Text style={styles.headerTitle}>
              {params.workerId ? 'Book service' : 'Post open job'}
            </Text>
            <View style={styles.spacer} />
          </View>

          {!params.workerId ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Select service</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: spacing.sm }}
              >
                {professions.map((p) => {
                  const active = selectedProfessionId === p.id;
                  return (
                    <Pressable
                      key={p.id}
                      onPress={() => setSelectedProfessionId(p.id)}
                      style={{
                        paddingHorizontal: spacing.md,
                        paddingVertical: spacing.xs,
                        borderRadius: borderRadius.full,
                        borderWidth: 1,
                        borderColor: active
                          ? colors.primary[600]
                          : colors.border.medium,
                        backgroundColor: active
                          ? colors.primary[50]
                          : colors.background.primary,
                      }}
                    >
                      <Text
                        style={{
                          fontSize: fontSize.xs,
                          fontWeight: fontWeight.semibold,
                          color: active
                            ? colors.primary[700]
                            : colors.text.secondary,
                        }}
                      >
                        {p.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          ) : isLoadingWorker ? (
            <PageLoader text="Loading worker details…" />
          ) : (
            <Card variant="outlined" padding="none" style={styles.workerCard}>
              <View style={styles.workerContent}>
                <Avatar
                  imageUrl={worker?.user?.avatarUrl}
                  firstName={worker?.user?.firstName ?? workerName}
                  lastName={worker?.user?.lastName}
                  size="lg"
                />
                <View style={styles.workerInfo}>
                  <View style={styles.nameRow}>
                    <Text style={styles.workerName}>{workerName}</Text>
                    {worker?.verificationStatus === 'VERIFIED' && (
                      <VerifiedBadge size={16} />
                    )}
                  </View>
                  <View style={styles.ratingRow}>
                    <Ionicons
                      name="star"
                      size={16}
                      color={colors.warning[500]}
                    />
                    <Text style={styles.ratingValue}>
                      {reviewCount > 0 ? averageRating.toFixed(1) : '—'}
                    </Text>
                    <Text style={styles.ratingCount}>
                      {reviewCount > 0
                        ? `(${reviewCount} ${
                            reviewCount === 1 ? 'review' : 'reviews'
                          })`
                        : '(No reviews yet)'}
                    </Text>
                    <Text style={styles.ratingSeparator}>•</Text>
                    <Text style={styles.rateText}>
                      {hasHourlyRate
                        ? `₹${Math.round(hourlyRate)}/hr`
                        : 'Rate on request'}
                    </Text>
                  </View>
                </View>
              </View>
            </Card>
          )}

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Choose a date</Text>
            <Pressable onPress={() => setShowDatePicker(true)}>
              <Card variant="outlined" padding="none" style={styles.dateCard}>
                <View style={styles.datePicker}>
                  <Ionicons
                    name="calendar-outline"
                    size={24}
                    color={colors.primary[600]}
                  />
                  <Text style={styles.dateText}>{preferredDateLabel}</Text>
                  <Ionicons
                    name="chevron-forward-outline"
                    size={18}
                    color={colors.text.tertiary}
                  />
                </View>
              </Card>
            </Pressable>
            {showDatePicker && Platform.OS !== 'web' && (
              <DateTimePicker
                value={selectedDate}
                mode="date"
                minimumDate={new Date()}
                onChange={(_e, value) => {
                  setShowDatePicker(false);
                  if (value) setSelectedDate(value);
                }}
              />
            )}
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Pick a start time</Text>
            <View style={styles.timeGrid}>
              {TIME_SLOTS.map((time) => (
                <Pressable
                  key={time}
                  style={[
                    styles.timeButton,
                    selectedTimeLabel === time && styles.timeButtonActive,
                  ]}
                  onPress={() => setTimeFromLabel(time)}
                >
                  <Text
                    style={[
                      styles.timeText,
                      selectedTimeLabel === time && styles.timeTextActive,
                    ]}
                  >
                    {time}
                  </Text>
                </Pressable>
              ))}
            </View>
            {Platform.OS === 'web' ? (
              <View style={styles.webTimeContainer}>
                <Text style={styles.customTimeLabel}>
                  Or choose another time
                </Text>
                {React.createElement('input', {
                  type: 'time',
                  value: `${String(selectedTime.getHours()).padStart(
                    2,
                    '0',
                  )}:${String(selectedTime.getMinutes()).padStart(2, '0')}`,
                  'aria-label': 'Choose a different start time',
                  onChange: (event: any) => {
                    const [hour, minute] = event.currentTarget.value
                      .split(':')
                      .map(Number);
                    if (Number.isFinite(hour) && Number.isFinite(minute)) {
                      const nextTime = new Date(selectedTime);
                      nextTime.setHours(hour, minute, 0, 0);
                      setSelectedTime(nextTime);
                    }
                  },
                  style: styles.webTimeInput,
                } as any)}
              </View>
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Choose another start time. Currently ${selectedTimeLabel}`}
                style={styles.customTimeInput}
                onPress={() => setShowTimePicker(true)}
              >
                <View>
                  <Text style={styles.customTimeLabel}>
                    Or choose another time
                  </Text>
                  <Text style={styles.timePickerValue}>
                    {selectedTimeLabel}
                  </Text>
                </View>
                <Ionicons
                  name="time-outline"
                  size={20}
                  color={colors.primary[600]}
                />
              </Pressable>
            )}
          </View>

          <View style={styles.section}>
            <View style={styles.sectionRow}>
              <Text style={styles.sectionTitle}>Service duration</Text>
              <View style={styles.durationControls}>
                <Pressable
                  style={styles.durationButton}
                  onPress={() =>
                    setDurationHours(Math.max(1, durationHours - 1))
                  }
                >
                  <Ionicons
                    name="remove-outline"
                    size={16}
                    color={colors.primary[600]}
                  />
                </Pressable>
                <Text style={styles.durationValue}>
                  {durationHours} {durationLabel}
                </Text>
                <Pressable
                  style={styles.durationButton}
                  onPress={() => setDurationHours(durationHours + 1)}
                >
                  <Ionicons
                    name="add-outline"
                    size={16}
                    color={colors.primary[600]}
                  />
                </Pressable>
              </View>
            </View>
          </View>

          <View style={styles.section}>
            <View style={styles.sectionRow}>
              <Text style={styles.sectionTitle}>
                Site / problem photos (optional)
              </Text>
              <Text style={styles.photoCount}>{sitePhotos.length}/4</Text>
            </View>
            <View style={styles.photoRow}>
              {sitePhotos.map((uri, idx) => (
                <View
                  key={`${idx}-${uri.slice(0, 18)}`}
                  style={styles.photoThumbWrap}
                >
                  <Image source={{ uri }} style={styles.photoThumb} />
                  <Pressable
                    style={styles.photoRemoveBtn}
                    onPress={() =>
                      setSitePhotos((prev) => prev.filter((_, i) => i !== idx))
                    }
                    accessibilityLabel={`Remove photo ${idx + 1}`}
                  >
                    <Ionicons name="close" size={12} color="#fff" />
                  </Pressable>
                </View>
              ))}
              {sitePhotos.length < 4 && (
                <Pressable style={styles.photoAddBtn} onPress={pickSitePhotos}>
                  <Ionicons
                    name="camera-outline"
                    size={22}
                    color={colors.primary[600]}
                  />
                  <Text style={styles.photoAddText}>Add photo</Text>
                </Pressable>
              )}
            </View>
          </View>

          <Card variant="outlined" padding="none" style={styles.priceCard}>
            <View style={styles.priceContent}>
              <Text style={styles.priceTitle}>Price estimate</Text>
              <View style={styles.priceRow}>
                <Text style={styles.priceLabel}>Labour</Text>
                <Text style={styles.priceValue}>
                  {hasHourlyRate
                    ? `₹${Math.round(
                        hourlyRate,
                      )} × ${durationHours} ${durationLabel} = ₹${Math.round(
                        total,
                      )}`
                    : 'Rate to be confirmed by the worker'}
                </Text>
              </View>
              <View style={styles.priceRow}>
                <Text style={styles.priceLabel}>Platform fee</Text>
                <Text style={styles.priceValue}>₹0</Text>
              </View>
              <View style={styles.separator} />
              <View style={styles.totalRow}>
                <Text style={styles.totalLabel}>Amount held securely</Text>
                <Text style={styles.totalAmount}>
                  {hasHourlyRate ? `₹${Math.round(total)}` : 'Pending quote'}
                </Text>
              </View>
              <Text style={styles.totalNote}>
                No payment is released until the job is complete.
              </Text>
            </View>
          </Card>
          <Card variant="outlined" padding="none" style={styles.paymentCard}>
            <View style={styles.paymentContent}>
              <Text style={styles.paymentTitle}>
                How would you like to pay?
              </Text>
              <Pressable
                style={[
                  styles.paymentOption,
                  payOnline && styles.paymentOptionActive,
                ]}
                onPress={() => hasHourlyRate && setPayOnline(true)}
                disabled={!hasHourlyRate}
                accessibilityRole="radio"
                accessibilityState={{ checked: payOnline, selected: payOnline }}
              >
                <Text
                  style={[
                    styles.paymentOptionText,
                    payOnline && styles.paymentOptionTextActive,
                  ]}
                >
                  {hasHourlyRate
                    ? `Pay online now • ₹${Math.round(total)}`
                    : 'Online payment unavailable until quote'}
                </Text>
                <Ionicons
                  name={payOnline ? 'checkmark-circle' : 'ellipse-outline'}
                  size={20}
                  color={
                    !hasHourlyRate
                      ? colors.text.tertiary
                      : payOnline
                      ? colors.primary[600]
                      : colors.text.tertiary
                  }
                />
              </Pressable>
              <Pressable
                style={[
                  styles.paymentOption,
                  !payOnline && styles.paymentOptionActive,
                ]}
                onPress={() => setPayOnline(false)}
                accessibilityRole="radio"
                accessibilityState={{
                  checked: !payOnline,
                  selected: !payOnline,
                }}
              >
                <Text
                  style={[
                    styles.paymentOptionText,
                    !payOnline && styles.paymentOptionTextActive,
                  ]}
                >
                  Pay later to worker
                </Text>
                <Ionicons
                  name={!payOnline ? 'checkmark-circle' : 'ellipse-outline'}
                  size={20}
                  color={
                    !payOnline ? colors.primary[600] : colors.text.tertiary
                  }
                />
              </Pressable>
            </View>
          </Card>
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, styles.sectionTitleCompact]}>
              Service address
            </Text>
            {savedAddresses.length > 0 && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{
                  gap: spacing.sm,
                  marginBottom: spacing.sm,
                }}
              >
                {savedAddresses.map((saved) => {
                  const selected = serviceAddress === saved.address;
                  return (
                    <Pressable
                      key={saved.id}
                      onPress={() => {
                        setServiceAddress(saved.address);
                        if (
                          typeof saved.latitude === 'number' &&
                          typeof saved.longitude === 'number'
                        ) {
                          setAddressCoords({
                            latitude: saved.latitude,
                            longitude: saved.longitude,
                          });
                        } else {
                          setAddressCoords(null);
                        }
                      }}
                      style={{
                        paddingHorizontal: spacing.md,
                        paddingVertical: spacing.xs,
                        borderRadius: borderRadius.full,
                        borderWidth: 1,
                        borderColor: selected
                          ? colors.primary[600]
                          : colors.border.medium,
                        backgroundColor: selected
                          ? colors.primary[50]
                          : colors.background.primary,
                      }}
                    >
                      <Text
                        style={{
                          fontSize: fontSize.xs,
                          fontWeight: fontWeight.semibold,
                          color: selected
                            ? colors.primary[700]
                            : colors.text.secondary,
                        }}
                      >
                        {saved.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            )}
            <View style={styles.addressField}>
              <Ionicons
                name="location-outline"
                size={17}
                color={colors.text.tertiary}
              />
              <TextInput
                accessibilityLabel="Service address"
                value={serviceAddress}
                onChangeText={(text) => {
                  setServiceAddress(text);
                  setAddressOpen(true);
                  if (addressCoords) setAddressCoords(null);
                }}
                onFocus={() => setAddressOpen(true)}
                placeholder="Search a street, area or landmark"
                placeholderTextColor={colors.text.tertiary}
                style={styles.addressInput}
              />
              {addressSearching ? (
                <ActivityIndicator size="small" color={colors.primary[600]} />
              ) : addressCoords ? (
                <Ionicons
                  name="checkmark-circle"
                  size={17}
                  color={colors.success[600]}
                />
              ) : null}
            </View>

            {addressOpen && addressSuggestions.length > 0 && (
              <View style={styles.suggestionList}>
                {addressSuggestions.map((suggestion) => (
                  <Pressable
                    key={suggestion.id}
                    accessibilityRole="button"
                    onPress={() => void chooseAddressSuggestion(suggestion)}
                    style={styles.suggestionRow}
                  >
                    <Ionicons
                      name="navigate-outline"
                      size={15}
                      color={colors.primary[600]}
                    />
                    <Text style={styles.suggestionText} numberOfLines={2}>
                      {suggestion.displayName}
                    </Text>
                  </Pressable>
                ))}
              </View>
            )}

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Use current location"
              onPress={() => void useCurrentLocation()}
              disabled={locatingAddress}
              style={styles.currentLocationRow}
            >
              <Ionicons
                name="locate-outline"
                size={15}
                color={colors.primary[600]}
              />
              <Text style={styles.currentLocationText}>
                {locatingAddress
                  ? 'Finding your location…'
                  : addressCoords
                  ? 'Update current location'
                  : 'Use current location'}
              </Text>
            </Pressable>
          </View>
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, styles.sectionTitleCompact]}>
              Message for the worker
            </Text>
            <TextInput
              accessibilityLabel="Message for the worker"
              value={messageForWorker}
              onChangeText={setMessageForWorker}
              placeholder="Describe the work (optional)"
              placeholderTextColor={colors.text.tertiary}
              multiline
              maxLength={500}
              textAlignVertical="top"
              style={[styles.messageInput, styles.messageInputCompact]}
            />
            <Text style={styles.inputHint}>
              This note goes with the request to {workerName.split(' ')[0]}.
            </Text>
          </View>
        </ScrollView>
        {Platform.OS === 'android' && showTimePicker && (
          <DateTimePicker
            value={selectedTime}
            mode="time"
            display="default"
            onChange={handleTimePickerChange}
          />
        )}
        {Platform.OS === 'ios' && (
          <Modal
            transparent
            visible={showTimePicker}
            animationType="slide"
            onRequestClose={() => setShowTimePicker(false)}
          >
            <View style={styles.timePickerModal}>
              <Pressable
                style={styles.timePickerBackdrop}
                onPress={() => setShowTimePicker(false)}
              />
              <View style={styles.timePickerSheet}>
                <View style={styles.timePickerHeader}>
                  <Pressable onPress={() => setShowTimePicker(false)}>
                    <Text style={styles.timePickerAction}>Cancel</Text>
                  </Pressable>
                  <Text style={styles.timePickerTitle}>Choose a time</Text>
                  <Pressable onPress={() => setShowTimePicker(false)}>
                    <Text style={styles.timePickerAction}>Done</Text>
                  </Pressable>
                </View>
                <DateTimePicker
                  value={selectedTime}
                  mode="time"
                  display="spinner"
                  onChange={handleTimePickerChange}
                />
              </View>
            </View>
          </Modal>
        )}
        <View style={styles.bottomBar}>
          {workerPhone || worker?.user?.phone ? (
            <Pressable
              style={styles.callRow}
              onPress={() =>
                void Linking.openURL(
                  `tel:${workerPhone || worker?.user?.phone}`,
                )
              }
            >
              <Ionicons
                name="call-outline"
                size={18}
                color={colors.primary[600]}
              />
              <View style={styles.callTextContainer}>
                <Text style={styles.callTitle}>
                  Call {workerName.split(' ')[0]} directly
                </Text>
                <Text style={styles.callSubtitle}>
                  {workerPhone || worker?.user?.phone}
                </Text>
              </View>
            </Pressable>
          ) : null}
          <Text style={styles.callNote}>
            Speak directly — no booking payment needed
          </Text>
          <Button
            title={
              payOnline
                ? `Confirm booking · Pay ₹${Math.round(total)} online`
                : 'Confirm booking · Pay later'
            }
            variant="primary"
            size="lg"
            fullWidth
            loading={booking}
            disabled={booking}
            onPress={handleConfirmBooking}
          />
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background.primary,
  },
  screen: {
    flex: 1,
  },
  content: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
    flexGrow: 1,
  },
  headerBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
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
  workerCard: {
    marginTop: spacing.lg,
  },
  workerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
  },
  workerInfo: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  workerName: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
    flexShrink: 1,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  ratingValue: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
    color: colors.text.primary,
  },
  ratingCount: {
    fontSize: fontSize.sm,
    color: colors.text.secondary,
  },
  ratingSeparator: {
    fontSize: fontSize.sm,
    color: colors.text.tertiary,
  },
  rateText: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
    color: colors.primary[600],
    marginLeft: spacing.sm,
  },
  section: {
    marginTop: spacing.xl,
  },
  sectionTitle: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
    marginBottom: spacing.md,
  },
  sectionTitleCompact: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
    color: colors.text.secondary,
    marginBottom: spacing.sm,
  },
  addressField: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 44,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.border.light,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.white,
  },
  addressInput: {
    flex: 1,
    paddingVertical: spacing.sm,
    color: colors.text.primary,
    fontSize: fontSize.sm,
  },
  suggestionList: {
    marginTop: spacing.xs,
    paddingVertical: spacing.xs,
    borderWidth: 1,
    borderColor: colors.border.light,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.white,
  },
  suggestionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  suggestionText: {
    flex: 1,
    color: colors.text.primary,
    fontSize: fontSize.sm,
    lineHeight: 19,
  },
  currentLocationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    marginTop: spacing.sm,
    paddingVertical: spacing.xs,
  },
  currentLocationText: {
    color: colors.primary[600],
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
  },
  dateCard: {
    padding: spacing.md,
  },
  datePicker: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  dateText: {
    fontSize: fontSize.base,
    color: colors.text.primary,
  },
  timeGrid: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  timeButton: {
    flex: 1,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border.light,
    backgroundColor: colors.white,
    alignItems: 'center',
  },
  timeButtonActive: {
    borderColor: colors.primary[500],
    backgroundColor: colors.primary[50],
  },
  timeText: {
    fontSize: fontSize.sm,
    color: colors.text.secondary,
    fontWeight: fontWeight.medium,
  },
  timeTextActive: {
    color: colors.primary[600],
  },
  customTimeInput: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 46,
    marginTop: spacing.md,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.border.light,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.white,
    color: colors.text.primary,
    fontSize: fontSize.sm,
  },
  webTimeContainer: {
    minHeight: 78,
    marginTop: spacing.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border.light,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.white,
  },
  customTimeLabel: {
    color: colors.text.primary,
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
  },
  timePickerValue: {
    marginTop: spacing.xs,
    color: colors.primary[700],
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
  },
  webTimeInput: {
    width: '100%',
    minHeight: 44,
    marginTop: spacing.sm,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.border.light,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.white,
    color: colors.text.primary,
    fontSize: fontSize.sm,
    boxSizing: 'border-box',
  },
  timePickerModal: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  timePickerBackdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(15, 23, 42, 0.42)',
  },
  timePickerSheet: {
    paddingBottom: spacing.xl,
    borderTopLeftRadius: borderRadius.xl,
    borderTopRightRadius: borderRadius.xl,
    backgroundColor: colors.white,
  },
  timePickerHeader: {
    minHeight: 54,
    paddingHorizontal: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: colors.border.light,
  },
  timePickerTitle: {
    color: colors.text.primary,
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
  },
  timePickerAction: {
    color: colors.primary[600],
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
  },
  inputHint: {
    marginTop: spacing.xs,
    color: colors.text.secondary,
    fontSize: fontSize.xs,
  },
  messageInput: {
    minHeight: 96,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderWidth: 1,
    borderColor: colors.border.light,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.white,
    color: colors.text.primary,
    fontSize: fontSize.sm,
  },
  messageInputCompact: {
    minHeight: 68,
    paddingVertical: spacing.sm,
    fontSize: fontSize.sm,
    lineHeight: 19,
  },
  sectionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  durationControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  durationButton: {
    width: 36,
    height: 36,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border.light,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  durationValue: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.medium,
    color: colors.text.primary,
    textAlign: 'center',
    minWidth: 70,
  },
  priceCard: {
    marginTop: spacing.lg,
  },
  priceContent: {
    padding: spacing.md,
  },
  priceTitle: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
    marginBottom: spacing.md,
  },
  priceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  priceLabel: {
    fontSize: fontSize.sm,
    color: colors.text.secondary,
    flexShrink: 0,
  },
  priceValue: {
    fontSize: fontSize.sm,
    color: colors.text.primary,
    flex: 1,
    marginLeft: spacing.sm,
    textAlign: 'right',
  },
  separator: {
    height: 1,
    backgroundColor: colors.border.light,
    marginVertical: spacing.sm,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: spacing.sm,
    backgroundColor: colors.background.secondary,
    borderRadius: borderRadius.lg,
  },
  totalLabel: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
    color: colors.text.primary,
  },
  totalAmount: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.semibold,
    color: colors.primary[600],
  },
  totalNote: {
    fontSize: fontSize.xs,
    color: colors.text.secondary,
    marginTop: spacing.xs,
    textAlign: 'center',
  },
  paymentCard: {
    marginTop: spacing.lg,
  },
  paymentContent: {
    padding: spacing.md,
  },
  paymentTitle: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
    marginBottom: spacing.md,
  },
  paymentOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 48,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border.light,
    backgroundColor: colors.white,
    marginBottom: spacing.sm,
  },
  paymentOptionActive: {
    borderColor: colors.primary[500],
    backgroundColor: colors.primary[50],
  },
  paymentOptionText: {
    fontSize: fontSize.sm,
    color: colors.text.secondary,
  },
  paymentOptionTextActive: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
    color: colors.primary[600],
  },
  addressCard: {
    marginTop: spacing.lg,
  },
  addressContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: spacing.md,
  },
  addressInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flex: 1,
  },
  addressText: {
    fontSize: fontSize.sm,
    color: colors.text.primary,
    flex: 1,
  },
  changeButton: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  changeText: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
    color: colors.primary[600],
  },
  bottomBar: {
    padding: spacing.lg,
    paddingBottom: Platform.OS === 'ios' ? spacing.md : spacing.lg,
    backgroundColor: colors.background.primary,
    borderTopWidth: 1,
    borderTopColor: colors.border.light,
    gap: spacing.md,
  },
  callRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.xl,
    borderWidth: 1,
    borderColor: colors.primary[100],
    backgroundColor: `${colors.primary[50]}`,
  },
  callTextContainer: {
    gap: spacing.xs,
  },
  callTitle: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
    color: colors.primary[700],
  },
  callSubtitle: {
    fontSize: fontSize.sm,
    color: colors.primary[600],
  },
  callNote: {
    fontSize: fontSize.xs,
    color: colors.text.secondary,
    textAlign: 'center',
  },
  photoCount: {
    fontSize: fontSize.xs,
    color: colors.text.secondary,
    fontWeight: fontWeight.medium,
  },
  photoRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  photoThumbWrap: {
    width: 72,
    height: 72,
    borderRadius: borderRadius.lg,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: colors.background.secondary,
  },
  photoThumb: {
    width: '100%',
    height: '100%',
  },
  photoRemoveBtn: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: 'rgba(0,0,0,0.65)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoAddBtn: {
    width: 72,
    height: 72,
    borderRadius: borderRadius.lg,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.primary[300],
    backgroundColor: colors.primary[50],
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  photoAddText: {
    fontSize: 11,
    color: colors.primary[700],
    fontWeight: fontWeight.medium,
  },
});
