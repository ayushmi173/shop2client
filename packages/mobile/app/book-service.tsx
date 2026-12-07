import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Platform,
  Linking,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Card, Button, Badge, CallButton, Avatar } from '../src/components/ui';
import { colors } from '../src/theme/colors';
import { spacing, fontSize, fontWeight, borderRadius } from '../src/theme/spacing';
import { getFullName } from '../src/lib/utils';

export default function BookServiceScreen() {
  const params = useLocalSearchParams<{ workerId?: string; name?: string }>();
  const [selectedTime, setSelectedTime] = React.useState<string | null>('9:00 AM');
  const [durationHours, setDurationHours] = React.useState(2);

  const workerName = params.name || 'Aarav Singh';
  const hourlyRate = 650;
  const total = hourlyRate * durationHours;

  const TIME_SLOTS = ['9:00 AM', '11:30 AM', '2:00 PM'];

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={styles.headerBar}>
          <Pressable style={styles.backButton} onPress={() => router.back()}>
            <Ionicons name="chevron-back-outline" size={20} color={colors.primary[600]} />
            <Text style={styles.backText}>{workerName.split(' ')[0]}&rsquo;s profile</Text>
          </Pressable>
          <Text style={styles.headerTitle}>Book service</Text>
          <View style={styles.spacer} />
        </View>

        <Card variant="outlined" style={styles.workerCard}>
          <View style={styles.workerContent}>
            <Avatar
              imageUrl={undefined}
              firstName={workerName}
              size="lg"
            />
            <View style={styles.workerInfo}>
              <View style={styles.nameRow}>
                <Text style={styles.workerName}>{workerName}</Text>
                <Badge label="Verified" variant="success" size="sm" />
              </View>
              <View style={styles.ratingRow}>
                <Ionicons name="star" size={16} color={colors.warning[500]} />
                <Text style={styles.ratingValue}>4.9</Text>
                <Text style={styles.ratingCount}> (184)</Text>
                <Text style={styles.ratingSeparator}>&bull;</Text>
                <Text style={styles.rateText}>₹{hourlyRate}/hr</Text>
              </View>
            </View>
          </View>
        </Card>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Choose a date</Text>
          <Card variant="outlined" style={styles.dateCard}>
            <View style={styles.datePicker}>
              <Ionicons name="calendar-outline" size={24} color={colors.primary[600]} />
              <Text style={styles.dateText}>Tuesday, 18 June 2026</Text>
              <Ionicons name="chevron-forward-outline" size={18} color={colors.text.tertiary} />
            </View>
          </Card>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Pick a start time</Text>
          <View style={styles.timeGrid}>
            {TIME_SLOTS.map((time) => (
              <Pressable
                key={time}
                style={[
                  styles.timeButton,
                  selectedTime === time && styles.timeButtonActive,
                ]}
                onPress={() => setSelectedTime(time)}
              >
                <Text style={[styles.timeText, selectedTime === time && styles.timeTextActive]}>
                  {time}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <View style={styles.sectionRow}>
            <Text style={styles.sectionTitle}>Service duration</Text>
            <View style={styles.durationControls}>
              <Pressable style={styles.durationButton} onPress={() => setDurationHours(Math.max(1, durationHours - 1))}>
                <Ionicons name="remove-outline" size={16} color={colors.primary[600]} />
              </Pressable>
              <Text style={styles.durationValue}>{durationHours} hours</Text>
              <Pressable style={styles.durationButton} onPress={() => setDurationHours(durationHours + 1)}>
                <Ionicons name="add-outline" size={16} color={colors.primary[600]} />
              </Pressable>
            </View>
          </View>
        </View>

        <Card variant="outlined" style={styles.priceCard}>
          <View style={styles.priceContent}>
            <Text style={styles.priceTitle}>Price estimate</Text>
            <View style={styles.priceRow}>
              <Text style={styles.priceLabel}>Labour</Text>
              <Text style={styles.priceValue}>₹{hourlyRate} &times; {durationHours} hours = ₹{total}</Text>
            </View>
            <View style={styles.priceRow}>
              <Text style={styles.priceLabel}>Platform fee</Text>
              <Text style={styles.priceValue}>₹0</Text>
            </View>
            <View style={styles.separator} />
            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>Amount held securely</Text>
              <Text style={styles.totalAmount}>₹{total}</Text>
            </View>
            <Text style={styles.totalNote}>
              No payment is released until the job is complete.
            </Text>
          </View>
        </Card>

        <Card variant="filled" style={styles.addressCard}>
          <View style={styles.addressContent}>
            <View style={styles.addressInfo}>
              <Ionicons name="location-outline" size={16} color={colors.text.secondary} />
              <Text style={styles.addressText}>
                12, 5th Main Road, Indiranagar, Bengaluru
              </Text>
            </View>
            <Pressable style={styles.changeButton} onPress={() => {}}>
              <Text style={styles.changeText}>Change</Text>
            </Pressable>
          </View>
        </Card>

        <View style={styles.bottomBar}>
          <Pressable style={styles.callRow} onPress={() => Linking.openURL('tel:+919876543210')}>
            <Ionicons name="call-outline" size={18} color={colors.primary[600]} />
            <View style={styles.callTextContainer}>
              <Text style={styles.callTitle}>Call {workerName.split(' ')[0]} directly</Text>
              <Text style={styles.callSubtitle}>+91 98765 43210</Text>
            </View>
          </Pressable>
          <Text style={styles.callNote}>
            Speak directly &mdash; no booking payment needed
          </Text>
          <Button
            title={`Confirm booking &bull; ₹${total}`}
            variant="primary"
            size="lg"
            fullWidth
            onPress={() => {}}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background.primary,
  },
  content: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl,
    flexGrow: 1,
  },
  headerBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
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
    marginHorizontal: spacing.lg,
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
    marginHorizontal: spacing.lg,
    marginTop: spacing.xl,
  },
  sectionTitle: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
    marginBottom: spacing.md,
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
    marginHorizontal: spacing.lg,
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
  },
  priceValue: {
    fontSize: fontSize.sm,
    color: colors.text.primary,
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
  addressCard: {
    marginHorizontal: spacing.lg,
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
    backgroundColor: colors.background.primary,
    borderTopWidth: 1,
    borderTopColor: colors.border.light,
    gap: spacing.md,
  },
  callRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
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
});
