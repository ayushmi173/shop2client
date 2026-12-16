import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as WebBrowser from 'expo-web-browser';
import { api, API_BASE_URL } from '../../lib/api';
import { env } from '../../lib/env';
import { colors } from '../../theme/colors';
import {
  borderRadius,
  fontSize,
  fontWeight,
  spacing,
} from '../../theme/spacing';
import { Button } from '../ui';

interface TrackingData {
  id: string;
  requestNumber: string;
  title: string;
  status: string;
  professionName?: string;
  serviceAddress?: string | null;
  enRouteAt?: string | null;
  etaMinutes?: number | null;
  estimatedArrivalAt?: string | null;
  workerLatitude?: number | null;
  workerLongitude?: number | null;
  workerLocationUpdatedAt?: string | null;
  workerIdentity?: string | null;
  vehicleDetails?: string | null;
  arrivalNotifiedAt?: string | null;
  trackingSharedWith?: string[];
  sharePath?: string;
  worker?: {
    firstName: string;
    lastName?: string | null;
    phone?: string | null;
    isVerified?: boolean;
  } | null;
}

const WEB_BASE_URL =
  env.webUrl ||
  API_BASE_URL.replace(/\/api\/v1\/?$/, '').replace(':3001', ':3004');

export function MobileTrackingModal({
  visible,
  requestId,
  onClose,
}: {
  visible: boolean;
  requestId: string | null;
  onClose: () => void;
}) {
  const [data, setData] = useState<TrackingData | null>(null);
  const [loading, setLoading] = useState(false);
  const [contactInput, setContactInput] = useState('');
  const [savingShare, setSavingShare] = useState(false);

  const load = useCallback(async () => {
    if (!requestId) return;
    try {
      const res = await api.get<TrackingData>(
        `/service-requests/${requestId}/tracking`,
      );
      if (res.data) setData(res.data);
    } catch {
      // keep existing snapshot
    } finally {
      setLoading(false);
    }
  }, [requestId]);

  useEffect(() => {
    if (!visible || !requestId) return;
    setLoading(true);
    void load();
    const timer = setInterval(() => void load(), 10_000);
    return () => clearInterval(timer);
  }, [visible, requestId, load]);

  const shareUrl = data?.sharePath ? `${WEB_BASE_URL}${data.sharePath}` : '';

  const openWebMap = async () => {
    if (!shareUrl) return;
    await WebBrowser.openBrowserAsync(shareUrl);
  };

  const shareWithFamily = async () => {
    if (!data || !shareUrl) return;
    await Share.share({
      message: `Track ${
        data.worker?.firstName || 'our MistriPe pro'
      } live for "${data.title}": ${shareUrl}`,
      url: shareUrl,
    });
  };

  const addFamilyContact = async () => {
    if (!requestId || !contactInput.trim()) return;
    setSavingShare(true);
    try {
      const next = Array.from(
        new Set([...(data?.trackingSharedWith ?? []), contactInput.trim()]),
      );
      const res = await api.post<{
        trackingSharedWith: string[];
        sharePath: string;
      }>(`/service-requests/${requestId}/tracking/share`, { contacts: next });
      setData((prev) =>
        prev
          ? {
              ...prev,
              trackingSharedWith: res.data?.trackingSharedWith ?? next,
              sharePath: res.data?.sharePath ?? prev.sharePath,
            }
          : prev,
      );
      setContactInput('');
    } catch (err: any) {
      Alert.alert('Could not update', err?.error?.message || 'Try again.');
    } finally {
      setSavingShare(false);
    }
  };

  const workerName = data?.worker
    ? `${data.worker.firstName} ${data.worker.lastName ?? ''}`.trim()
    : 'Assigned Pro';

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View>
              <Text style={styles.title}>Live Worker Tracking</Text>
              {data && (
                <Text style={styles.subtitle}>
                  {data.title} · #{data.requestNumber}
                </Text>
              )}
            </View>
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={22} color={colors.text.primary} />
            </Pressable>
          </View>

          {loading && !data ? (
            <View style={styles.loadingWrap}>
              <ActivityIndicator color={colors.primary[600]} />
              <Text style={styles.loadingText}>Loading live location…</Text>
            </View>
          ) : data ? (
            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.body}
            >
              {data.arrivalNotifiedAt ? (
                <View style={[styles.banner, styles.bannerArrived]}>
                  <Ionicons name="checkmark-circle" size={20} color="#047857" />
                  <View style={styles.bannerTextWrap}>
                    <Text style={styles.bannerTitle}>
                      Your professional has arrived!
                    </Text>
                    <Text style={styles.bannerSub}>
                      Arrived at{' '}
                      {new Date(data.arrivalNotifiedAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </Text>
                  </View>
                </View>
              ) : data.enRouteAt ? (
                <View style={[styles.banner, styles.bannerEnRoute]}>
                  <Ionicons
                    name="navigate"
                    size={20}
                    color={colors.primary[600]}
                  />
                  <View style={styles.bannerTextWrap}>
                    <Text style={styles.bannerTitle}>
                      On the way · ETA ~{data.etaMinutes ?? 15} mins
                    </Text>
                    <Text style={styles.bannerSub}>
                      {data.estimatedArrivalAt
                        ? `Expected by ${new Date(
                            data.estimatedArrivalAt,
                          ).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}`
                        : 'En route'}
                      {data.workerLatitude != null &&
                      data.workerLongitude != null
                        ? ` · GPS (${data.workerLatitude.toFixed(
                            4,
                          )}, ${data.workerLongitude.toFixed(4)})`
                        : ''}
                    </Text>
                  </View>
                </View>
              ) : (
                <View style={styles.banner}>
                  <Ionicons
                    name="time-outline"
                    size={20}
                    color={colors.text.secondary}
                  />
                  <View style={styles.bannerTextWrap}>
                    <Text style={styles.bannerTitle}>Awaiting departure</Text>
                    <Text style={styles.bannerSub}>
                      Live GPS &amp; ETA will update automatically once the pro
                      starts travelling.
                    </Text>
                  </View>
                </View>
              )}

              <View style={styles.infoCard}>
                <Text style={styles.infoLabel}>
                  WORKER IDENTITY &amp; VEHICLE
                </Text>
                <Text style={styles.infoPrimary}>
                  {workerName}
                  {data.worker?.isVerified ? ' · Verified Pro' : ''}
                </Text>
                {data.workerIdentity && (
                  <Text style={styles.infoSub}>{data.workerIdentity}</Text>
                )}
                <Text style={styles.infoSub}>
                  Vehicle: {data.vehicleDetails || 'Not specified'}
                </Text>
                {data.worker?.phone && (
                  <Pressable
                    onPress={() =>
                      void Linking.openURL(`tel:${data.worker?.phone}`)
                    }
                    style={styles.phoneLink}
                  >
                    <Ionicons
                      name="call-outline"
                      size={14}
                      color={colors.primary[600]}
                    />
                    <Text style={styles.phoneText}>{data.worker.phone}</Text>
                  </Pressable>
                )}
              </View>

              <View style={styles.shareCard}>
                <Text style={styles.infoLabel}>SHARE TRACKING WITH FAMILY</Text>
                <View style={styles.shareRow}>
                  <TextInput
                    style={styles.input}
                    placeholder="Family name or phone…"
                    placeholderTextColor={colors.text.tertiary}
                    value={contactInput}
                    onChangeText={setContactInput}
                  />
                  <Button
                    title="Add"
                    size="sm"
                    disabled={savingShare || !contactInput.trim()}
                    onPress={addFamilyContact}
                  />
                </View>
                {(data.trackingSharedWith ?? []).length > 0 && (
                  <Text style={styles.sharedList}>
                    Shared with: {(data.trackingSharedWith ?? []).join(', ')}
                  </Text>
                )}
                <View style={styles.actionRow}>
                  <Button
                    title="Open live map"
                    variant="outline"
                    size="sm"
                    onPress={openWebMap}
                    style={{ flex: 1 }}
                  />
                  <Button
                    title="Share link"
                    size="sm"
                    onPress={shareWithFamily}
                    style={{ flex: 1 }}
                  />
                </View>
              </View>
            </ScrollView>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '85%',
    backgroundColor: colors.background.primary,
    borderTopLeftRadius: borderRadius['2xl'],
    borderTopRightRadius: borderRadius['2xl'],
    padding: spacing.lg,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingBottom: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.light,
  },
  title: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.bold,
    color: colors.text.primary,
  },
  subtitle: {
    marginTop: 2,
    fontSize: fontSize.xs,
    color: colors.text.secondary,
  },
  closeBtn: {
    padding: 4,
  },
  loadingWrap: {
    paddingVertical: spacing['2xl'],
    alignItems: 'center',
    gap: spacing.sm,
  },
  loadingText: {
    fontSize: fontSize.sm,
    color: colors.text.secondary,
  },
  body: {
    paddingTop: spacing.md,
    gap: spacing.md,
    paddingBottom: spacing.lg,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: borderRadius.xl,
    backgroundColor: colors.background.secondary,
  },
  bannerEnRoute: {
    backgroundColor: colors.primary[50],
  },
  bannerArrived: {
    backgroundColor: '#ecfdf5',
  },
  bannerTextWrap: {
    flex: 1,
  },
  bannerTitle: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
  },
  bannerSub: {
    marginTop: 2,
    fontSize: fontSize.xs,
    color: colors.text.secondary,
  },
  infoCard: {
    padding: spacing.md,
    borderRadius: borderRadius.xl,
    borderWidth: 1,
    borderColor: colors.border.light,
    gap: 4,
  },
  infoLabel: {
    fontSize: 11,
    fontWeight: fontWeight.bold,
    color: colors.primary[600],
    letterSpacing: 0.4,
  },
  infoPrimary: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
  },
  infoSub: {
    fontSize: fontSize.xs,
    color: colors.text.secondary,
  },
  phoneLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
  phoneText: {
    fontSize: fontSize.xs,
    color: colors.primary[600],
    fontWeight: fontWeight.semibold,
  },
  shareCard: {
    padding: spacing.md,
    borderRadius: borderRadius.xl,
    borderWidth: 1,
    borderColor: colors.border.light,
    gap: spacing.sm,
  },
  shareRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'center',
  },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border.light,
    borderRadius: borderRadius.lg,
    paddingHorizontal: spacing.sm,
    paddingVertical: 8,
    fontSize: fontSize.sm,
    color: colors.text.primary,
  },
  sharedList: {
    fontSize: fontSize.xs,
    color: colors.text.secondary,
  },
  actionRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: 4,
  },
});
