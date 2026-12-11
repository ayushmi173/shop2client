import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Alert,
  Linking,
  Pressable,
  TextInput,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { Card, Avatar, Badge, Button, CallButton } from '../ui';
import { MobileEstimateModal } from '../requests/MobileEstimateModal';
import { colors } from '../../theme/colors';
import {
  spacing,
  fontSize,
  fontWeight,
  borderRadius,
} from '../../theme/spacing';
import { ServiceRequest } from '../../types';
import {
  getFullName,
  formatRelativeTime,
  getStatusColor,
} from '../../lib/utils';
import { api } from '../../lib/api';
import { router } from 'expo-router';

interface JobRequestCardProps {
  request: ServiceRequest;
  variant?: 'pending' | 'active' | 'completed';
  onAccept?: (id: string) => Promise<boolean>;
  onReject?: (id: string) => Promise<boolean>;
  onStart?: (id: string, otp?: string) => Promise<boolean>;
  onComplete?: (
    id: string,
    finalPrice: number,
    otp?: string,
  ) => Promise<boolean>;
}

export function JobRequestCard({
  request,
  variant = 'pending',
  onAccept,
  onReject,
  onStart,
  onComplete,
}: JobRequestCardProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [checkInCode, setCheckInCode] = useState('');
  const [checkOutCode, setCheckOutCode] = useState('');
  const [finalPrice, setFinalPrice] = useState(
    request.estimatedPrice != null ? String(request.estimatedPrice) : '',
  );
  const [now, setNow] = useState(Date.now());
  const customerName = getFullName(
    request.user.firstName,
    request.user.lastName,
  );
  const statusColor = getStatusColor(request.status);
  const canContactCustomer =
    request.status === 'ACCEPTED' || request.status === 'IN_PROGRESS';
  const requestedDate = request.preferredDate
    ? new Date(request.preferredDate).toLocaleDateString('en-IN', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : 'Date not specified';

  useEffect(() => {
    if (request.status !== 'IN_PROGRESS' || !request.checkedInAt) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [request.status, request.checkedInAt]);

  const checkedInAt = request.checkedInAt
    ? new Date(request.checkedInAt).getTime()
    : null;
  const elapsedSeconds = checkedInAt
    ? Math.max(0, Math.floor((now - checkedInAt) / 1000))
    : 0;
  const elapsedTime = [
    Math.floor(elapsedSeconds / 3600),
    Math.floor((elapsedSeconds % 3600) / 60),
    elapsedSeconds % 60,
  ]
    .map((part) => String(part).padStart(2, '0'))
    .join(':');

  const openDirections = async () => {
    if (!request.serviceAddress) return;
    const url = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
      request.serviceAddress,
    )}`;
    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert('Unable to open maps', 'Please try again later.');
    }
  };

  const openCustomerMessages = async () => {
    try {
      const response = await api.post<{ id: string }>('/messages/start', {
        customerId: request.user.id,
      });
      if (!response.data?.id)
        throw new Error('Conversation could not be opened');
      router.push({
        pathname: '/message-aarav',
        params: {
          conversationId: response.data.id,
          name: customerName,
          participantAvatar: request.user.avatarUrl ?? '',
        },
      });
    } catch (error: any) {
      Alert.alert(
        'Messages unavailable',
        error?.error?.message || error?.message || 'Please try again.',
      );
    }
  };

  const handleAccept = async () => {
    if (!onAccept) return;
    setIsLoading(true);
    const success = await onAccept(request.id);
    setIsLoading(false);
    if (success) {
      Alert.alert('Success', 'Job request accepted!');
    }
  };

  const handleReject = async () => {
    Alert.alert(
      'Reject Request',
      'Are you sure you want to reject this job request?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reject',
          style: 'destructive',
          onPress: async () => {
            if (!onReject) return;
            setIsLoading(true);
            await onReject(request.id);
            setIsLoading(false);
          },
        },
      ],
    );
  };

  const [etaSent, setEtaSent] = useState<number | null>(
    request.enRouteAt ? request.etaMinutes ?? 15 : null,
  );
  const [sendingEta, setSendingEta] = useState(false);
  const [arrivedSent, setArrivedSent] = useState(
    Boolean(request.arrivalNotifiedAt),
  );
  const [vehicleInput, setVehicleInput] = useState(
    request.vehicleDetails ?? '',
  );
  const [estimateOpen, setEstimateOpen] = useState(false);

  const sendOnMyWay = async (minutes: number) => {
    setSendingEta(true);
    try {
      let coords: { latitude?: number; longitude?: number } = {};
      try {
        const perm = await Location.requestForegroundPermissionsAsync();
        if (perm.granted) {
          const pos = await Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.Balanced,
          });
          coords = {
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
          };
        }
      } catch {
        // GPS optional fallback
      }
      await api.post(`/service-requests/${request.id}/tracking/start`, {
        ...coords,
        etaMinutes: minutes,
        vehicleDetails: vehicleInput.trim() || undefined,
      });
      setEtaSent(minutes);
      setArrivedSent(false);
      Alert.alert(
        'Live tracking started',
        `Customer notified: arriving in ~${minutes} mins.`,
      );
    } catch {
      Alert.alert('Could not start tracking', 'Please try again.');
    } finally {
      setSendingEta(false);
    }
  };

  const markArrived = async () => {
    setSendingEta(true);
    try {
      await api.post(`/service-requests/${request.id}/tracking/arrived`);
      setArrivedSent(true);
      Alert.alert(
        'Arrival sent',
        'The customer has been notified that you arrived.',
      );
    } catch {
      Alert.alert('Could not send arrival', 'Please try again.');
    } finally {
      setSendingEta(false);
    }
  };

  const handleStart = async () => {
    const otp =
      request.verificationMode === 'QUICK' ? undefined : checkInCode.trim();
    if (request.verificationMode !== 'QUICK' && !/^\d{4}$/.test(otp ?? '')) {
      Alert.alert(
        'Check-in code required',
        'Enter the 4-digit code shared by the customer.',
      );
      return;
    }
    if (!onStart) return;
    setIsLoading(true);
    const success = await onStart(request.id, otp);
    setIsLoading(false);
    if (success) {
      setCheckInCode('');
      Alert.alert('Checked in', 'The job timer has started.');
    } else {
      Alert.alert(
        'Could not check in',
        'Check the customer code and try again.',
      );
    }
  };

  const handleComplete = async () => {
    const amount = Number(finalPrice);
    const otp =
      request.verificationMode === 'QUICK' ? undefined : checkOutCode.trim();
    if (!Number.isFinite(amount) || amount < 0) {
      Alert.alert(
        'Final amount required',
        'Enter the final job amount before checking out.',
      );
      return;
    }
    if (request.verificationMode !== 'QUICK' && !/^\d{4}$/.test(otp ?? '')) {
      Alert.alert(
        'Check-out code required',
        'Enter the 4-digit code shared by the customer.',
      );
      return;
    }
    if (!onComplete) return;
    setIsLoading(true);
    const success = await onComplete(request.id, amount, otp);
    setIsLoading(false);
    if (success) {
      setCheckOutCode('');
      Alert.alert('Job completed', `Recorded work time: ${elapsedTime}.`);
    } else {
      Alert.alert(
        'Could not check out',
        'Check the customer code and final amount, then try again.',
      );
    }
  };

  return (
    <Card style={styles.card}>
      {/* Header with status badge */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Badge
            label={
              request.urgency === 'EMERGENCY'
                ? 'Emergency'
                : variant === 'pending'
                ? 'New Job Request'
                : request.status === 'IN_PROGRESS'
                ? 'Work in progress'
                : 'Accepted job'
            }
            variant={
              request.urgency === 'EMERGENCY'
                ? 'error'
                : variant === 'pending'
                ? 'info'
                : 'success'
            }
          />
          <Text style={styles.time}>
            {formatRelativeTime(request.createdAt)}
          </Text>
        </View>

        {variant !== 'pending' && (
          <View
            style={[styles.statusBadge, { backgroundColor: statusColor.bg }]}
          >
            <Text style={[styles.statusText, { color: statusColor.text }]}>
              {request.status.replace('_', ' ')}
            </Text>
          </View>
        )}
      </View>

      {/* Customer info */}
      <View style={styles.customerRow}>
        <Avatar
          imageUrl={request.user.avatarUrl}
          firstName={request.user.firstName}
          lastName={request.user.lastName}
          size="md"
        />
        <View style={styles.customerInfo}>
          <Text style={styles.customerName}>{customerName}</Text>
          {request.user.location && (
            <View style={styles.locationRow}>
              <Ionicons
                name="location"
                size={14}
                color={colors.text.tertiary}
              />
              <Text style={styles.location} numberOfLines={1}>
                {request.user.location.address}, {request.user.location.city}
              </Text>
            </View>
          )}
        </View>

        {canContactCustomer && request.user.phone && (
          <CallButton
            phone={request.user.phone}
            variant="floating"
            style={styles.callButton}
            onCallStarted={() => {
              void api
                .post('/workers/me/call-events', { requestId: request.id })
                .catch(() => {
                  // Do not interrupt the call if activity logging is unavailable.
                });
            }}
          />
        )}
      </View>
      {canContactCustomer && (
        <Button
          title={`Message ${request.user.firstName}`}
          variant="outline"
          size="sm"
          onPress={() => void openCustomerMessages()}
          style={styles.messageButton}
        />
      )}

      {/* Job details */}
      <View style={styles.jobDetails}>
        <View style={styles.detailRow}>
          <Ionicons
            name="construct-outline"
            size={16}
            color={colors.primary[600]}
          />
          <Text style={styles.detailText}>{request.profession.name}</Text>
        </View>

        {request.title && <Text style={styles.jobTitle}>{request.title}</Text>}

        {request.description && (
          <Text style={styles.jobDescription}>{request.description}</Text>
        )}

        <View style={styles.detailList}>
          <View style={styles.detailLine}>
            <Ionicons
              name="calendar-outline"
              size={16}
              color={colors.primary[600]}
            />
            <Text style={styles.metaText}>{requestedDate}</Text>
          </View>
          <View style={styles.detailLine}>
            <Ionicons
              name="time-outline"
              size={16}
              color={colors.primary[600]}
            />
            <Text style={styles.metaText}>
              {request.preferredTimeSlot || 'Time not specified'}
              {request.serviceDurationMinutes
                ? ` · ${request.serviceDurationMinutes} min`
                : ''}
            </Text>
          </View>
          <View style={styles.detailLine}>
            <Ionicons
              name="location-outline"
              size={16}
              color={colors.primary[600]}
            />
            <Text style={styles.metaText}>
              {request.serviceAddress ||
                'Exact address available after acceptance'}
            </Text>
            {request.serviceAddress && (
              <Text
                style={styles.directionsLink}
                onPress={() => void openDirections()}
              >
                Directions
              </Text>
            )}
          </View>
          {request.estimatedPrice != null && (
            <View style={styles.detailLine}>
              <Ionicons
                name="cash-outline"
                size={16}
                color={colors.primary[600]}
              />
              <Text style={styles.price}>₹{request.estimatedPrice}</Text>
            </View>
          )}
          {request.sitePhotos && request.sitePhotos.length > 0 && (
            <View style={styles.sitePhotosWrap}>
              <Text style={styles.sitePhotosLabel}>
                Site photos ({request.sitePhotos.length})
              </Text>
              <View style={styles.sitePhotosRow}>
                {request.sitePhotos.map((uri, idx) => (
                  <Image
                    key={`${idx}-${uri.slice(0, 16)}`}
                    source={{ uri }}
                    style={styles.sitePhotoThumb}
                  />
                ))}
              </View>
            </View>
          )}
        </View>
      </View>

      {/* Action buttons for pending requests */}
      {variant === 'pending' && (
        <View style={styles.actionRow}>
          <Button
            title="Reject"
            variant="outline"
            size="md"
            onPress={handleReject}
            disabled={isLoading}
            style={styles.rejectButton}
          />
          <Button
            title="Accept"
            variant="primary"
            size="md"
            onPress={handleAccept}
            loading={isLoading}
            style={styles.acceptButton}
          />
        </View>
      )}

      {variant !== 'pending' && request.status === 'ACCEPTED' && (
        <View style={styles.stagePanel}>
          <View style={styles.etaRow}>
            <Text style={styles.etaLabel}>
              {etaSent ? `On the way · ETA ~${etaSent}m` : 'On my way:'}
            </Text>
            <View style={styles.etaChips}>
              {[15, 30, 45].map((mins) => (
                <Pressable
                  key={mins}
                  disabled={sendingEta}
                  onPress={() => void sendOnMyWay(mins)}
                  style={[
                    styles.etaChip,
                    etaSent === mins && styles.etaChipActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.etaChipText,
                      etaSent === mins && styles.etaChipTextActive,
                    ]}
                  >
                    {mins}m
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
          <TextInput
            value={vehicleInput}
            onChangeText={setVehicleInput}
            placeholder="Vehicle details (optional, e.g. Activa · UP78 AB 1234)"
            placeholderTextColor={colors.text.tertiary}
            style={styles.vehicleInput}
          />
          <View style={styles.trackingBtnRow}>
            {etaSent != null && !arrivedSent && (
              <Button
                title="I've arrived"
                variant="outline"
                size="sm"
                disabled={sendingEta}
                onPress={() => void markArrived()}
                style={{ flex: 1 }}
              />
            )}
            <Button
              title="Estimate & PDF"
              variant="outline"
              size="sm"
              onPress={() => setEstimateOpen(true)}
              style={{ flex: 1 }}
            />
          </View>
          <Text style={styles.stageTitle}>Check in to start this job</Text>
          {request.verificationMode === 'QUICK' ? (
            <Text style={styles.stageHint}>
              Quick mode: no customer code is needed.
            </Text>
          ) : (
            <>
              <Text style={styles.stageHint}>
                Ask the customer for their 4-digit check-in code.
              </Text>
              <TextInput
                value={checkInCode}
                onChangeText={(value) =>
                  setCheckInCode(value.replace(/\D/g, '').slice(0, 4))
                }
                placeholder="4-digit check-in code"
                keyboardType="number-pad"
                maxLength={4}
                secureTextEntry
                accessibilityLabel="Customer check-in code"
                style={styles.codeInput}
              />
            </>
          )}
          <Button
            title="Start job"
            variant="primary"
            onPress={() => void handleStart()}
            loading={isLoading}
            disabled={isLoading}
            style={styles.stageButton}
          />
        </View>
      )}

      {variant !== 'pending' && request.status === 'IN_PROGRESS' && (
        <View style={styles.stagePanel}>
          <View style={styles.timerRow}>
            <Ionicons
              name="timer-outline"
              size={20}
              color={colors.primary[600]}
            />
            <View style={styles.timerCopy}>
              <Text style={styles.stageTitle}>Job in progress</Text>
              <Text style={styles.timerValue}>{elapsedTime}</Text>
            </View>
          </View>
          <Text style={styles.stageHint}>
            Ask the customer for their check-out code when the work is finished.
          </Text>
          <Button
            title="Digital Estimate & PDF"
            variant="outline"
            size="sm"
            onPress={() => setEstimateOpen(true)}
            style={{ marginTop: spacing.xs, marginBottom: spacing.xs }}
          />
          {request.verificationMode !== 'QUICK' && (
            <TextInput
              value={checkOutCode}
              onChangeText={(value) =>
                setCheckOutCode(value.replace(/\D/g, '').slice(0, 4))
              }
              placeholder="4-digit check-out code"
              keyboardType="number-pad"
              maxLength={4}
              secureTextEntry
              accessibilityLabel="Customer check-out code"
              style={styles.codeInput}
            />
          )}
          <TextInput
            value={finalPrice}
            onChangeText={setFinalPrice}
            placeholder="Final amount (₹)"
            keyboardType="decimal-pad"
            accessibilityLabel="Final job amount"
            style={styles.codeInput}
          />
          <Button
            title="Complete job"
            variant="primary"
            onPress={() => void handleComplete()}
            loading={isLoading}
            disabled={isLoading}
            style={styles.stageButton}
          />
        </View>
      )}

      <MobileEstimateModal
        visible={estimateOpen}
        request={request}
        role="worker"
        onClose={() => setEstimateOpen(false)}
        onSuccess={() => {
          Alert.alert('Estimate saved', 'The customer has been notified.');
        }}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    marginBottom: spacing.md,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  time: {
    fontSize: fontSize.xs,
    color: colors.text.tertiary,
  },
  statusBadge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.sm,
  },
  statusText: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.medium,
  },
  customerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingBottom: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.light,
  },
  customerInfo: {
    flex: 1,
  },
  customerName: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  location: {
    fontSize: fontSize.sm,
    color: colors.text.tertiary,
    flex: 1,
  },
  callButton: {
    width: 44,
    height: 44,
  },
  messageButton: {
    marginTop: spacing.sm,
    alignSelf: 'flex-start',
  },
  jobDetails: {
    paddingTop: spacing.md,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  detailText: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
    color: colors.primary[600],
  },
  jobTitle: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.medium,
    color: colors.text.primary,
    marginTop: spacing.sm,
  },
  jobDescription: {
    fontSize: fontSize.sm,
    color: colors.text.secondary,
    marginTop: spacing.xs,
    lineHeight: 21,
    marginBottom: spacing.xs,
  },
  detailList: {
    marginTop: spacing.md,
    gap: spacing.sm,
  },
  detailLine: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  directionsLink: {
    color: colors.primary[600],
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    marginTop: spacing.md,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  metaText: {
    fontSize: fontSize.sm,
    color: colors.text.secondary,
  },
  price: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.bold,
    color: colors.success[600],
  },
  actionRow: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border.light,
  },
  rejectButton: {
    flex: 1,
    borderColor: colors.error[200],
  },
  acceptButton: {
    flex: 1,
  },
  stagePanel: {
    marginTop: spacing.lg,
    padding: spacing.md,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.background.secondary,
  },
  etaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
    paddingBottom: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border.light,
  },
  etaLabel: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
    color: colors.text.secondary,
  },
  etaChips: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  etaChip: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.border.medium,
    backgroundColor: colors.background.primary,
  },
  etaChipActive: {
    borderColor: colors.success[600],
    backgroundColor: colors.success[600],
  },
  etaChipText: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
  },
  etaChipTextActive: {
    color: colors.white,
  },
  stageTitle: {
    color: colors.text.primary,
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
  },
  stageHint: {
    marginTop: spacing.xs,
    marginBottom: spacing.sm,
    color: colors.text.secondary,
    fontSize: fontSize.xs,
    lineHeight: 18,
  },
  codeInput: {
    minHeight: 46,
    marginTop: spacing.sm,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.border.medium,
    borderRadius: borderRadius.md,
    backgroundColor: colors.white,
    color: colors.text.primary,
    fontSize: fontSize.sm,
  },
  stageButton: {
    marginTop: spacing.md,
  },
  timerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  timerCopy: {
    flex: 1,
  },
  timerValue: {
    marginTop: 2,
    color: colors.primary[600],
    fontSize: fontSize.xl,
    fontWeight: fontWeight.bold,
    fontVariant: ['tabular-nums'],
  },
  sitePhotosWrap: {
    marginTop: spacing.xs,
    gap: 6,
  },
  sitePhotosLabel: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
    color: colors.text.secondary,
  },
  sitePhotosRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  sitePhotoThumb: {
    width: 56,
    height: 56,
    borderRadius: borderRadius.md,
    backgroundColor: colors.background.secondary,
  },
  vehicleInput: {
    borderWidth: 1,
    borderColor: colors.border.light,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.white,
    paddingHorizontal: spacing.sm,
    paddingVertical: 8,
    fontSize: fontSize.xs,
    color: colors.text.primary,
    marginBottom: spacing.xs,
  },
  trackingBtnRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
});
