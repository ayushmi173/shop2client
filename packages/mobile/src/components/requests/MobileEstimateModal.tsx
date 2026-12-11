import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as WebBrowser from 'expo-web-browser';
import { api } from '../../lib/api';
import { colors } from '../../theme/colors';
import {
  borderRadius,
  fontSize,
  fontWeight,
  spacing,
} from '../../theme/spacing';
import { ServiceRequest } from '../../types';
import { Button } from '../ui';

export function MobileEstimateModal({
  visible,
  request,
  role,
  onClose,
  onSuccess,
}: {
  visible: boolean;
  request: ServiceRequest | null;
  role: 'worker' | 'customer';
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [labour, setLabour] = useState('0');
  const [material, setMaterial] = useState('0');
  const [visiting, setVisiting] = useState('0');
  const [additional, setAdditional] = useState('0');
  const [warranty, setWarranty] = useState('0');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!request || !visible) return;
    setLabour(String(request.labourCharges ?? 0));
    setMaterial(String(request.materialCharges ?? 0));
    setVisiting(String(request.visitingCharges ?? 0));
    setAdditional(String(request.additionalCharges ?? 0));
    setWarranty(String(request.warrantyMonths ?? 0));
  }, [request, visible]);

  const parsed = useMemo(() => {
    const l = Math.max(0, Number(labour) || 0);
    const m = Math.max(0, Number(material) || 0);
    const v = Math.max(0, Number(visiting) || 0);
    const a = Math.max(0, Number(additional) || 0);
    const w = Math.max(0, Math.round(Number(warranty) || 0));
    return {
      labour: l,
      material: m,
      visiting: v,
      additional: a,
      warranty: w,
      total: l + m + v + a,
    };
  }, [labour, material, visiting, additional, warranty]);

  const canWorkerEdit =
    role === 'worker' &&
    request &&
    (request.status === 'ACCEPTED' || request.status === 'IN_PROGRESS');

  const saveWorkerEstimate = async () => {
    if (!request) return;
    setBusy(true);
    try {
      await api.post(`/service-requests/${request.id}/estimate`, {
        labourCharges: parsed.labour,
        materialCharges: parsed.material,
        visitingCharges: parsed.visiting,
        additionalCharges: parsed.additional,
        warrantyMonths: parsed.warranty,
      });
      onSuccess();
      onClose();
    } catch (err: any) {
      Alert.alert('Could not save', err?.error?.message || 'Try again.');
    } finally {
      setBusy(false);
    }
  };

  const approveCustomerEstimate = async () => {
    if (!request) return;
    setBusy(true);
    try {
      await api.post(
        `/service-requests/${request.id}/estimate/approve-customer`,
      );
      onSuccess();
      onClose();
    } catch (err: any) {
      Alert.alert('Could not approve', err?.error?.message || 'Try again.');
    } finally {
      setBusy(false);
    }
  };

  const openPdfOrShare = async (openWhatsApp: boolean) => {
    if (!request) return;
    setBusy(true);
    try {
      const res = await api.post<{ pdfUrl: string; whatsappUrl: string }>(
        `/service-requests/${request.id}/quotation/share-whatsapp`,
      );
      if (openWhatsApp && res.data?.whatsappUrl) {
        await Linking.openURL(res.data.whatsappUrl);
      } else if (res.data?.pdfUrl) {
        await WebBrowser.openBrowserAsync(res.data.pdfUrl);
      }
    } catch (err: any) {
      Alert.alert('Could not open PDF', err?.error?.message || 'Try again.');
    } finally {
      setBusy(false);
    }
  };

  if (!request) return null;
  const isCompleted = request.status === 'COMPLETED';
  const hasAnyEstimate =
    request.labourCharges != null ||
    request.materialCharges != null ||
    request.visitingCharges != null ||
    request.additionalCharges != null ||
    request.warrantyMonths != null;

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
              <Text style={styles.title}>
                {isCompleted
                  ? 'Final Bill & Warranty'
                  : 'Transparent Digital Estimate'}
              </Text>
              <Text style={styles.subtitle}>
                {request.title} · #{request.requestNumber}
              </Text>
            </View>
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={22} color={colors.text.primary} />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.body}
          >
            <View style={styles.approvalBar}>
              <Text style={styles.approvalText}>
                Worker:{' '}
                {request.estimateApprovedByWorker ? 'Approved' : 'Pending'}
              </Text>
              <Text style={styles.approvalText}>
                Customer:{' '}
                {request.estimateApprovedByCustomer ? 'Approved' : 'Pending'}
              </Text>
            </View>

            {canWorkerEdit ? (
              <View style={styles.grid}>
                <View style={styles.field}>
                  <Text style={styles.label}>Labour (₹)</Text>
                  <TextInput
                    style={styles.input}
                    keyboardType="numeric"
                    value={labour}
                    onChangeText={setLabour}
                  />
                </View>
                <View style={styles.field}>
                  <Text style={styles.label}>Material (₹)</Text>
                  <TextInput
                    style={styles.input}
                    keyboardType="numeric"
                    value={material}
                    onChangeText={setMaterial}
                  />
                </View>
                <View style={styles.field}>
                  <Text style={styles.label}>Visiting (₹)</Text>
                  <TextInput
                    style={styles.input}
                    keyboardType="numeric"
                    value={visiting}
                    onChangeText={setVisiting}
                  />
                </View>
                <View style={styles.field}>
                  <Text style={styles.label}>Additional (₹)</Text>
                  <TextInput
                    style={styles.input}
                    keyboardType="numeric"
                    value={additional}
                    onChangeText={setAdditional}
                  />
                </View>
                <View style={[styles.field, { width: '100%' }]}>
                  <Text style={styles.label}>Warranty (months)</Text>
                  <TextInput
                    style={styles.input}
                    keyboardType="numeric"
                    value={warranty}
                    onChangeText={setWarranty}
                  />
                </View>
              </View>
            ) : (
              <View style={styles.breakdown}>
                <Row label="Labour charges" value={`₹${parsed.labour}`} />
                <Row label="Material charges" value={`₹${parsed.material}`} />
                <Row label="Visiting charges" value={`₹${parsed.visiting}`} />
                <Row label="Additional work" value={`₹${parsed.additional}`} />
              </View>
            )}

            <View style={styles.totalBox}>
              <View>
                <Text style={styles.totalLabel}>
                  {isCompleted && request.finalPrice != null
                    ? 'FINAL BILL'
                    : 'ESTIMATED TOTAL'}
                </Text>
                <Text style={styles.totalValue}>
                  ₹
                  {isCompleted && request.finalPrice != null
                    ? request.finalPrice
                    : parsed.total}
                </Text>
              </View>
              <Text style={styles.warrantyBadge}>
                {parsed.warranty > 0
                  ? `${parsed.warranty} mo warranty`
                  : 'Standard terms'}
              </Text>
            </View>

            <View style={styles.actionRow}>
              <Button
                title="MistriPe PDF"
                variant="outline"
                size="sm"
                disabled={busy}
                onPress={() => void openPdfOrShare(false)}
                style={{ flex: 1 }}
              />
              <Button
                title="Share WhatsApp"
                variant="outline"
                size="sm"
                disabled={busy}
                onPress={() => void openPdfOrShare(true)}
                style={{ flex: 1 }}
              />
            </View>

            {canWorkerEdit && (
              <Button
                title="Save & approve estimate"
                loading={busy}
                onPress={saveWorkerEstimate}
              />
            )}
            {role === 'customer' &&
              hasAnyEstimate &&
              !request.estimateApprovedByCustomer &&
              (request.status === 'ACCEPTED' ||
                request.status === 'IN_PROGRESS') && (
                <Button
                  title="Approve estimate"
                  loading={busy}
                  onPress={approveCustomerEstimate}
                />
              )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '88%',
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
  body: {
    paddingTop: spacing.md,
    gap: spacing.md,
    paddingBottom: spacing.lg,
  },
  approvalBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: spacing.sm,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.background.secondary,
  },
  approvalText: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  field: {
    width: '48%',
    gap: 4,
  },
  label: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.medium,
    color: colors.text.secondary,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.border.light,
    borderRadius: borderRadius.lg,
    paddingHorizontal: spacing.sm,
    paddingVertical: 8,
    fontSize: fontSize.sm,
    color: colors.text.primary,
  },
  breakdown: {
    borderWidth: 1,
    borderColor: colors.border.light,
    borderRadius: borderRadius.xl,
    paddingHorizontal: spacing.md,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.light,
  },
  rowLabel: {
    fontSize: fontSize.sm,
    color: colors.text.secondary,
  },
  rowValue: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
  },
  totalBox: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: borderRadius.xl,
    backgroundColor: colors.primary[50],
  },
  totalLabel: {
    fontSize: 11,
    fontWeight: fontWeight.bold,
    color: colors.primary[700],
  },
  totalValue: {
    fontSize: fontSize.xl,
    fontWeight: fontWeight.bold,
    color: colors.text.primary,
  },
  warrantyBadge: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
    color: '#047857',
    backgroundColor: '#ecfdf5',
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: borderRadius.full,
  },
  actionRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
});
