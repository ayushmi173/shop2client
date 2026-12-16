import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import {
  Button,
  Card,
  RequestCardSkeleton,
  ShimmerList,
} from '../../src/components/ui';
import { MobileTrackingModal } from '../../src/components/requests/MobileTrackingModal';
import { MobileEstimateModal } from '../../src/components/requests/MobileEstimateModal';
import { api } from '../../src/lib/api';
import { ServiceRequest } from '../../src/types';
import { colors } from '../../src/theme/colors';
import {
  borderRadius,
  fontSize,
  fontWeight,
  spacing,
} from '../../src/theme/spacing';

export default function CustomerRequestsScreen() {
  const [requests, setRequests] = useState<ServiceRequest[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [now, setNow] = useState(Date.now());
  const [busyId, setBusyId] = useState<string | null>(null);
  const [reviewTarget, setReviewTarget] = useState<ServiceRequest | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [trackingRequestId, setTrackingRequestId] = useState<string | null>(
    null,
  );
  const [estimateTarget, setEstimateTarget] = useState<ServiceRequest | null>(
    null,
  );

  const runAction = async (
    requestId: string,
    fn: () => Promise<void>,
    successMsg?: string,
  ) => {
    setBusyId(requestId);
    try {
      await fn();
      await loadRequests();
      if (successMsg) Alert.alert('Updated', successMsg);
    } catch (err: any) {
      Alert.alert('Action failed', err?.error?.message || 'Please try again.');
    } finally {
      setBusyId(null);
    }
  };

  const confirmPrice = (req: ServiceRequest) =>
    void runAction(
      req.id,
      async () => {
        await api.post(`/service-requests/${req.id}/confirm-price`);
      },
      'Price confirmed. Your worker can start the job.',
    );

  const confirmCompletion = (req: ServiceRequest) =>
    void runAction(
      req.id,
      async () => {
        await api.post(`/service-requests/${req.id}/confirm-completion`);
      },
      'Thank you for confirming completion.',
    );

  const cancelBooking = (req: ServiceRequest) => {
    Alert.alert(
      'Cancel booking?',
      'Are you sure you want to cancel this request?',
      [
        { text: 'Keep booking', style: 'cancel' },
        {
          text: 'Cancel booking',
          style: 'destructive',
          onPress: () =>
            void runAction(
              req.id,
              async () => {
                await api.post(`/service-requests/${req.id}/cancel`, {
                  reason: 'Cancelled by customer',
                });
              },
              'Your booking was cancelled.',
            ),
        },
      ],
    );
  };

  const triggerSos = (req: ServiceRequest) => {
    Alert.alert(
      'Emergency SOS',
      'Send an SOS alert to MistriPe safety team? Call 112 immediately if you are in danger.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Call 112', onPress: () => void Linking.openURL('tel:112') },
        {
          text: 'Send SOS Alert',
          style: 'destructive',
          onPress: () =>
            void runAction(
              req.id,
              async () => {
                await api.post(`/service-requests/${req.id}/sos`, {
                  message: 'Customer triggered emergency SOS from mobile app',
                });
              },
              'SOS alert sent to safety support.',
            ),
        },
      ],
    );
  };

  const rebook = (req: ServiceRequest) =>
    void runAction(
      req.id,
      async () => {
        await api.post(`/service-requests/${req.id}/rebook`);
      },
      'Rebooked! The worker has been notified.',
    );

  const submitReview = async () => {
    if (!reviewTarget || submittingReview) return;
    setSubmittingReview(true);
    try {
      await api.post('/reviews', {
        serviceRequestId: reviewTarget.id,
        rating: reviewRating,
        comment: reviewComment.trim() || undefined,
      });
      setReviewTarget(null);
      setReviewComment('');
      setReviewRating(5);
      await loadRequests();
      Alert.alert('Thank you', 'Your review has been submitted.');
    } catch (err: any) {
      Alert.alert(
        'Review failed',
        err?.error?.message || 'Could not submit review.',
      );
    } finally {
      setSubmittingReview(false);
    }
  };

  const loadRequests = useCallback(async () => {
    setError('');
    try {
      const response = await api.get<ServiceRequest[]>(
        '/service-requests/my-requests?page=1&limit=50',
      );
      setRequests(response.data ?? []);
    } catch (loadError: any) {
      setError(loadError?.error?.message || 'Could not load your bookings.');
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadRequests();
    }, [loadRequests]),
  );

  useEffect(() => {
    if (
      !requests.some(
        (request) => request.status === 'IN_PROGRESS' && request.checkedInAt,
      )
    )
      return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [requests]);

  const refresh = () => {
    setRefreshing(true);
    void loadRequests();
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={refresh} />
        }
      >
        <Text style={styles.eyebrow}>YOUR SERVICES</Text>
        <Text style={styles.title}>Bookings</Text>
        <Text style={styles.subtitle}>
          Track requests and share job codes with your worker.
        </Text>

        {/* Prominent banner for pending quotes */}
        {requests.filter((r) => r.status === 'PENDING' && !r.worker).length >
          0 && (
          <Card style={styles.pendingBanner}>
            <View style={styles.bannerContent}>
              <View style={styles.bannerIcon}>
                <Ionicons name="star" size={24} color={colors.primary[600]} />
              </View>
              <View style={styles.bannerText}>
                <Text style={styles.bannerTitle}>
                  Compare quotes from nearby pros
                </Text>
                <Text style={styles.bannerSubtitle}>
                  You have pending requests waiting for quotes.
                </Text>
              </View>
            </View>
          </Card>
        )}

        {isLoading ? (
          <ShimmerList count={3} renderItem={() => <RequestCardSkeleton />} />
        ) : error ? (
          <Card style={styles.infoCard}>
            <Text style={styles.infoText}>{error}</Text>
          </Card>
        ) : requests.length === 0 ? (
          <View style={styles.empty}>
            <Ionicons
              name="receipt-outline"
              size={32}
              color={colors.primary[600]}
            />
            <Text style={styles.emptyTitle}>No bookings yet</Text>
            <Text style={styles.infoText}>
              When you request a service, it will appear here.
            </Text>
          </View>
        ) : (
          requests.map((request) => (
            <RequestCard
              key={request.id}
              request={request}
              now={now}
              busy={busyId === request.id}
              onConfirmPrice={() => confirmPrice(request)}
              onConfirmCompletion={() => confirmCompletion(request)}
              onCancel={() => cancelBooking(request)}
              onSos={() => triggerSos(request)}
              onRebook={() => rebook(request)}
              onRepeat={() =>
                router.push({
                  pathname: '/repeat-booking',
                  params: {
                    requestId: request.id,
                    title: request.title ?? '',
                  },
                })
              }
              onRefresh={loadRequests}
              onReview={() => {
                setReviewTarget(request);
                setReviewRating(5);
                setReviewComment('');
              }}
              onTrack={() => setTrackingRequestId(request.id)}
              onEstimate={() => setEstimateTarget(request)}
            />
          ))
        )}
      </ScrollView>

      <Modal
        visible={Boolean(reviewTarget)}
        transparent
        animationType="slide"
        onRequestClose={() => setReviewTarget(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <Text style={styles.modalTitle}>Rate your experience</Text>
            <Text style={styles.modalSub}>{reviewTarget?.title}</Text>
            <View style={styles.starRow}>
              {[1, 2, 3, 4, 5].map((star) => (
                <Pressable key={star} onPress={() => setReviewRating(star)}>
                  <Ionicons
                    name={star <= reviewRating ? 'star' : 'star-outline'}
                    size={32}
                    color={colors.warning[500]}
                  />
                </Pressable>
              ))}
            </View>
            <TextInput
              value={reviewComment}
              onChangeText={setReviewComment}
              placeholder="Share what went well (optional)"
              multiline
              style={styles.modalInput}
            />
            <View style={styles.modalActions}>
              <Button
                title="Cancel"
                variant="outline"
                size="sm"
                onPress={() => setReviewTarget(null)}
              />
              <Button
                title={submittingReview ? 'Submitting…' : 'Submit review'}
                size="sm"
                loading={submittingReview}
                onPress={() => void submitReview()}
              />
            </View>
          </View>
        </View>
      </Modal>

      <MobileTrackingModal
        visible={Boolean(trackingRequestId)}
        requestId={trackingRequestId}
        onClose={() => setTrackingRequestId(null)}
      />

      <MobileEstimateModal
        visible={Boolean(estimateTarget)}
        request={estimateTarget}
        role="customer"
        onClose={() => setEstimateTarget(null)}
        onSuccess={() => void loadRequests()}
      />
    </SafeAreaView>
  );
}

function RequestCard({
  request,
  now,
  busy,
  onConfirmPrice,
  onConfirmCompletion,
  onCancel,
  onSos,
  onRebook,
  onRepeat,
  onRefresh,
  onReview,
  onTrack,
  onEstimate,
}: {
  request: ServiceRequest;
  now: number;
  busy: boolean;
  onConfirmPrice: () => void;
  onConfirmCompletion: () => void;
  onCancel: () => void;
  onSos: () => void;
  onRepeat: () => void;
  onRebook: () => void;
  onRefresh: () => Promise<void>;
  onReview: () => void;
  onTrack: () => void;
  onEstimate: () => void;
}) {
  const statusColor =
    request.status === 'COMPLETED'
      ? colors.success[600]
      : request.status === 'CANCELLED' || request.status === 'REJECTED'
      ? colors.error[600]
      : colors.primary[600];
  const checkInCode = request.checkInOtp;
  const checkOutCode = request.checkOutOtp;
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

  return (
    <Card style={styles.requestCard}>
      <View style={styles.cardHeader}>
        <View style={styles.cardTitleWrap}>
          <Text style={styles.profession}>{request.profession.name}</Text>
          <Text style={styles.requestTitle}>{request.title}</Text>
        </View>
        <Text style={[styles.status, { color: statusColor }]}>
          {request.status.replace('_', ' ')}
        </Text>
      </View>

      <Text style={styles.description}>{request.description}</Text>
      {request.status === 'PENDING' && request.worker && (
        <Text style={styles.pendingNotice}>
          Waiting for this professional to accept. Your visit is not confirmed
          until they do.
        </Text>
      )}
      {request.status === 'ACCEPTED' && (
        <Text style={styles.acceptedNotice}>
          The professional accepted your request. Watch for their travel updates
          here; acceptance alone does not confirm arrival.
        </Text>
      )}
      {request.status === 'REJECTED' && (
        <Text style={styles.pendingNotice}>
          {request.responseTimedOut
            ? 'The professional did not respond in time. This visit was not confirmed; please choose another professional.'
            : 'The professional declined this request. This visit was not confirmed; please choose another professional.'}
        </Text>
      )}

      <View style={styles.detailRow}>
        <Ionicons
          name="calendar-outline"
          size={16}
          color={colors.text.tertiary}
        />
        <Text style={styles.detailText}>
          {request.preferredDate
            ? new Date(request.preferredDate).toLocaleDateString('en-IN', {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              })
            : 'Date not specified'}
          {request.preferredTimeSlot ? ` · ${request.preferredTimeSlot}` : ''}
        </Text>
      </View>

      {request.status === 'ACCEPTED' && (request as any).enRouteAt && (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.xs,
            backgroundColor: colors.success[50] ?? '#ecfdf5',
            paddingHorizontal: spacing.md,
            paddingVertical: spacing.sm,
            borderRadius: borderRadius.lg,
            marginBottom: spacing.sm,
          }}
        >
          <Ionicons name="navigate" size={16} color={colors.success[600]} />
          <Text
            style={{
              fontSize: fontSize.xs,
              fontWeight: fontWeight.semibold,
              color: colors.success[700] ?? '#047857',
            }}
          >
            Pro is on the way · ETA ~{(request as any).etaMinutes ?? 15} mins
          </Text>
        </View>
      )}
      {request.status === 'ACCEPTED' &&
        request.verificationMode === 'QUICK' && (
          <CodePanel
            title="Quick check-in"
            message="This booking uses Quick mode. No check-in code is required."
          />
        )}
      {request.status === 'ACCEPTED' &&
        request.verificationMode !== 'QUICK' && (
          <CodePanel
            title="Check-in code"
            message={
              checkInCode
                ? 'Give this code to your worker when they arrive to start the job timer.'
                : 'Your worker has checked in, or the code is no longer needed.'
            }
            code={checkInCode}
          />
        )}
      {request.status === 'IN_PROGRESS' &&
        request.verificationMode === 'QUICK' && (
          <CodePanel
            title="Work in progress"
            message="Quick mode is enabled, so no check-out code is required."
            timer={request.checkedInAt ? elapsedTime : undefined}
          />
        )}
      {request.status === 'IN_PROGRESS' &&
        request.verificationMode !== 'QUICK' && (
          <CodePanel
            title="Check-out code"
            message={
              checkOutCode
                ? 'Share this code with your worker when the work is finished.'
                : 'The check-out code will appear here after your worker checks in. Pull down to refresh.'
            }
            code={checkOutCode}
            timer={request.checkedInAt ? elapsedTime : undefined}
          />
        )}
      {request.status === 'COMPLETED' &&
        request.serviceDurationMinutes != null && (
          <View style={styles.completedRow}>
            <Ionicons
              name="timer-outline"
              size={17}
              color={colors.success[600]}
            />
            <Text style={styles.completedText}>
              Recorded work time: {request.serviceDurationMinutes} min
            </Text>
          </View>
        )}

      <View style={styles.actionsRow}>
        {request.status === 'REJECTED' && (
          <Button
            title="Find another professional"
            size="sm"
            onPress={() =>
              router.push({
                pathname: '/(tabs)/workers',
                params: { profession: request.profession.slug },
              } as never)
            }
          />
        )}
        {request.status === 'PENDING' && !request.worker && (
          <CompareQuotesPanel
            requestId={request.id}
            busy={busy}
            onBooked={onRefresh}
          />
        )}
        {request.status === 'ACCEPTED' && (
          <Button
            title={request.arrivalNotifiedAt ? 'Arrived · Track' : 'Track live'}
            variant={request.enRouteAt ? 'primary' : 'outline'}
            size="sm"
            onPress={onTrack}
          />
        )}
        {['ACCEPTED', 'IN_PROGRESS', 'COMPLETED'].includes(request.status) && (
          <Button
            title={
              request.status === 'COMPLETED'
                ? 'Bill & PDF'
                : request.estimateApprovedByWorker &&
                  !request.estimateApprovedByCustomer
                ? 'Approve estimate'
                : 'Digital estimate'
            }
            variant={
              request.estimateApprovedByWorker &&
              !request.estimateApprovedByCustomer
                ? 'primary'
                : 'outline'
            }
            size="sm"
            onPress={onEstimate}
          />
        )}
        {request.status === 'ACCEPTED' &&
          request.estimatedPrice != null &&
          !(request as any).priceConfirmedAt && (
            <Button
              title={`Confirm ₹${request.estimatedPrice}`}
              size="sm"
              disabled={busy}
              onPress={onConfirmPrice}
            />
          )}
        {request.status === 'IN_PROGRESS' && (
          <Button
            title="SOS Alert"
            variant="outline"
            size="sm"
            disabled={busy}
            onPress={onSos}
          />
        )}
        {['PENDING', 'ACCEPTED'].includes(request.status) && (
          <Button
            title="Cancel"
            variant="outline"
            size="sm"
            disabled={busy}
            onPress={onCancel}
          />
        )}
        {request.status === 'COMPLETED' &&
          !(request as any).customerConfirmedAt && (
            <Button
              title="Confirm done"
              size="sm"
              disabled={busy}
              onPress={onConfirmCompletion}
            />
          )}
        {request.status === 'COMPLETED' && (
          <>
            <Button
              title="Rate"
              variant="outline"
              size="sm"
              disabled={busy}
              onPress={onReview}
            />
            <Button
              title="Rebook"
              variant="outline"
              size="sm"
              disabled={busy}
              onPress={onRebook}
            />
            <Button
              title="Repeat"
              variant="outline"
              size="sm"
              disabled={busy}
              onPress={onRepeat}
            />
          </>
        )}
      </View>
    </Card>
  );
}

function CodePanel({
  title,
  message,
  code,
  timer,
}: {
  title: string;
  message: string;
  code?: string;
  timer?: string;
}) {
  return (
    <View style={styles.codePanel}>
      <Text style={styles.codeTitle}>{title}</Text>
      <Text style={styles.codeMessage}>{message}</Text>
      {timer && <Text style={styles.timer}>Job timer · {timer}</Text>}
      {code && (
        <Text selectable style={styles.code}>
          {code}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background.secondary },
  content: { padding: spacing.lg, paddingBottom: spacing['3xl'] },
  eyebrow: {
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
  },
  subtitle: {
    marginTop: spacing.xs,
    marginBottom: spacing.lg,
    color: colors.text.secondary,
    fontSize: fontSize.sm,
  },
  centered: { padding: spacing['2xl'], alignItems: 'center' },
  requestCard: { marginBottom: spacing.md },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  cardTitleWrap: { flex: 1 },
  profession: {
    color: colors.primary[600],
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
  },
  requestTitle: {
    marginTop: 2,
    color: colors.text.primary,
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
  },
  status: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.bold,
  },
  description: {
    marginTop: spacing.sm,
    color: colors.text.secondary,
    fontSize: fontSize.sm,
    lineHeight: 20,
  },
  pendingNotice: {
    marginTop: spacing.sm,
    padding: spacing.sm,
    overflow: 'hidden',
    borderRadius: borderRadius.md,
    backgroundColor: colors.warning[50] ?? '#fffbeb',
    color: colors.warning[800] ?? '#92400e',
    fontSize: fontSize.xs,
    lineHeight: 18,
  },
  acceptedNotice: {
    marginTop: spacing.sm,
    padding: spacing.sm,
    borderRadius: borderRadius.md,
    backgroundColor: colors.success[50] ?? '#ecfdf5',
    color: colors.success[800] ?? '#065f46',
    fontSize: fontSize.xs,
    lineHeight: 18,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  detailText: { color: colors.text.secondary, fontSize: fontSize.sm, flex: 1 },
  codePanel: {
    marginTop: spacing.md,
    padding: spacing.md,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.primary[50],
  },
  codeTitle: {
    color: colors.text.primary,
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
  },
  codeMessage: {
    marginTop: spacing.xs,
    color: colors.text.secondary,
    fontSize: fontSize.xs,
    lineHeight: 18,
  },
  code: {
    alignSelf: 'flex-start',
    marginTop: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.md,
    overflow: 'hidden',
    backgroundColor: colors.white,
    color: colors.primary[700],
    fontSize: fontSize['2xl'],
    fontWeight: fontWeight.bold,
    letterSpacing: 5,
  },
  timer: {
    marginTop: spacing.sm,
    color: colors.primary[700],
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
    fontVariant: ['tabular-nums'],
  },
  completedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  completedText: {
    color: colors.success[700],
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
  },
  empty: {
    alignItems: 'center',
    padding: spacing['2xl'],
    borderRadius: borderRadius.xl,
    backgroundColor: colors.white,
  },
  emptyTitle: {
    marginTop: spacing.md,
    color: colors.text.primary,
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
  },
  infoCard: { marginTop: spacing.md },
  infoText: {
    color: colors.text.secondary,
    fontSize: fontSize.sm,
    lineHeight: 20,
    textAlign: 'center',
  },
  actionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: colors.white,
    borderTopLeftRadius: borderRadius['2xl'],
    borderTopRightRadius: borderRadius['2xl'],
    padding: spacing.xl,
    gap: spacing.md,
  },
  modalTitle: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.bold,
    color: colors.text.primary,
  },
  modalSub: {
    fontSize: fontSize.sm,
    color: colors.text.secondary,
  },
  starRow: {
    flexDirection: 'row',
    gap: spacing.md,
    justifyContent: 'center',
    paddingVertical: spacing.sm,
  },
  modalInput: {
    borderWidth: 1,
    borderColor: colors.border.light,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    minHeight: 80,
    textAlignVertical: 'top',
    color: colors.text.primary,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.sm,
  },

  pendingBanner: {
    marginTop: spacing.md,
    backgroundColor: colors.primary[50],
    borderColor: colors.primary[200],
    borderWidth: 1,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
  },

  bannerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },

  bannerIcon: {
    flexShrink: 0,
  },

  bannerText: {
    flex: 1,
  },

  bannerTitle: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
  },

  bannerSubtitle: {
    fontSize: fontSize.xs,
    color: colors.text.secondary,
  },
});

function CompareQuotesPanel({
  requestId,
  busy,
  onBooked,
}: {
  requestId: string;
  busy: boolean;
  onBooked: () => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [quotes, setQuotes] = useState<any[]>([]);

  const toggle = async () => {
    if (open) {
      setOpen(false);
      return;
    }
    setOpen(true);
    setLoading(true);
    try {
      const res = await api.get<any[]>(`/service-requests/${requestId}/quotes`);
      setQuotes(Array.isArray(res.data) ? res.data : []);
    } catch {
      setQuotes([]);
    } finally {
      setLoading(false);
    }
  };

  const accept = async (quoteId: string) => {
    setLoading(true);
    try {
      await api.post(`/service-requests/${requestId}/quotes/${quoteId}/accept`);
      setOpen(false);
      await onBooked();
    } catch (err: any) {
      Alert.alert(
        'Could not book quote',
        err?.error?.message || 'Please try again.',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={{ width: '100%', gap: spacing.sm }}>
      <Button
        title={open ? 'Hide quotes' : 'Compare quotes'}
        size="lg"
        variant="primary"
        disabled={busy}
        onPress={() => void toggle()}
      />
      {open && (
        <View style={{ gap: spacing.xs, paddingTop: spacing.xs }}>
          {loading ? (
            <ActivityIndicator size="small" color={colors.primary[600]} />
          ) : quotes.length === 0 ? (
            <Text
              style={{ fontSize: fontSize.xs, color: colors.text.secondary }}
            >
              No quotes yet. Nearby pros have been notified.
            </Text>
          ) : (
            quotes.map((q) => {
              const name =
                `${q.worker?.firstName ?? ''} ${
                  q.worker?.lastName ?? ''
                }`.trim() || 'Local pro';
              return (
                <View
                  key={q.id}
                  style={{
                    borderWidth: 1,
                    borderColor: colors.border.light,
                    borderRadius: borderRadius.lg,
                    padding: spacing.sm,
                    gap: spacing.xs,
                  }}
                >
                  <View
                    style={{
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <Text
                      style={{
                        fontWeight: fontWeight.semibold,
                        color: colors.text.primary,
                      }}
                    >
                      {name}
                    </Text>
                    <Text
                      style={{
                        fontWeight: fontWeight.bold,
                        color: colors.primary[700],
                      }}
                    >
                      ₹{Math.round(q.amount)} · ~{q.estimatedHours}h
                    </Text>
                  </View>
                  {q.note ? (
                    <Text
                      style={{
                        fontSize: fontSize.xs,
                        color: colors.text.secondary,
                      }}
                    >
                      {q.note}
                    </Text>
                  ) : null}
                  <Button
                    title="Accept & Book"
                    size="sm"
                    onPress={() => void accept(q.id)}
                  />
                </View>
              );
            })
          )}
        </View>
      )}
    </View>
  );
}
