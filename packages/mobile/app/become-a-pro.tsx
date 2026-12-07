import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Platform,
} from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Button, Input, Card } from '../src/components/ui';
import { colors } from '../src/theme/colors';
import { spacing, fontSize, fontWeight, borderRadius } from '../src/theme/spacing';

const SERVICES = [
  { value: 'Plumber', label: 'Plumber', icon: 'water-outline' },
  { value: 'Electrician', label: 'Electrician', icon: 'flash-outline' },
  { value: 'Home cleaner', label: 'Home cleaner', icon: 'sparkles-outline' },
  { value: 'Carpenter', label: 'Carpenter', icon: 'construct-outline' },
];

export default function BecomeAProScreen() {
  const [selectedService, setSelectedService] = React.useState<string | null>(null);
  const [phone, setPhone] = React.useState('');
  const [name, setName] = React.useState('');

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={styles.headerBar}>
          <Pressable style={styles.backButton} onPress={() => router.back()}>
            <Ionicons name="chevron-back-outline" size={20} color={colors.primary[600]} />
            <Text style={styles.backText}>Back</Text>
          </Pressable>
          <Text style={styles.headerTitle}>Become a pro</Text>
          <View style={styles.spacer} />
        </View>

        {/* Hero Placeholder */}
        <View style={styles.heroPlaceholder}>
          <Ionicons name="briefcase-outline" size={48} color={colors.text.tertiary} />
        </View>

        <View style={styles.heading}>
          <Text style={styles.headline}>Build your local business with MistriPe</Text>
          <Text style={styles.subhead}>
            Get discovered by people nearby and stay in control of your schedule.
          </Text>
        </View>

        <View style={styles.features}>
          <View style={styles.featureItem}>
            <View style={styles.featureIcon}>
              <Ionicons name="wallet-outline" size={20} color={colors.primary[600]} />
            </View>
            <View>
              <Text style={styles.featureTitle}>Set your own rates</Text>
              <Text style={styles.featureText}>
                Share an hourly rate and minimum visit charge.
              </Text>
            </View>
          </View>
          <View style={styles.featureItem}>
            <View style={styles.featureIcon}>
              <Ionicons name="shield-checkmark-outline" size={20} color={colors.primary[600]} />
            </View>
            <View>
              <Text style={styles.featureTitle}>Build trust</Text>
              <Text style={styles.featureText}>
                Complete identity and skill checks for a verified profile.
              </Text>
            </View>
          </View>
          <View style={styles.featureItem}>
            <View style={styles.featureIcon}>
              <Ionicons name="calendar-outline" size={20} color={colors.primary[600]} />
            </View>
            <View>
              <Text style={styles.featureTitle}>Choose your schedule</Text>
              <Text style={styles.featureText}>
                Let customers know when you can take a job.
              </Text>
            </View>
          </View>
        </View>

        <Card variant="outlined" style={styles.formCard}>
          <View style={styles.formContent}>
            <View style={styles.formField}>
              <Text style={styles.fieldLabel}>Mobile number</Text>
              <View style={styles.inputGroup}>
                <Text style={styles.countryCode}>+91</Text>
                <Input
                  placeholder="Mobile number"
                  value={phone}
                  onChangeText={setPhone}
                  containerStyle={styles.inputContainer}
                  variant="filled"
                />
              </View>
              <Text style={styles.fieldHint}>
                This is a sample prototype; no message is actually sent.
              </Text>
            </View>

            <View style={styles.formField}>
              <Text style={styles.fieldLabel}>Service</Text>
              <View style={styles.inputGroup}>
                <Input
                  placeholder="Select service"
                  value={selectedService || ''}
                  onChangeText={(t) => setSelectedService(t || null)}
                  containerStyle={styles.inputContainer}
                  variant="filled"
                  leftIcon="construct-outline"
                />
              </View>
            </View>

            <Button
              title="Request onboarding link"
              variant="primary"
              size="sm"
              onPress={() => router.push('/worker/register')}
              fullWidth
              disabled={!phone || !selectedService}
              style={styles.submitButton}
            />
          </View>
        </Card>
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
  heroPlaceholder: {
    width: '100%',
    height: 160,
    borderRadius: borderRadius.xl,
    marginHorizontal: spacing.lg,
    marginTop: spacing.lg,
    backgroundColor: colors.background.secondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heading: {
    marginHorizontal: spacing.lg,
    marginTop: spacing.md,
  },
  headline: {
    fontSize: fontSize.xl,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
    lineHeight: fontSize.xl * 1.2,
    marginBottom: spacing.sm,
  },
  subhead: {
    fontSize: fontSize.base,
    color: colors.text.secondary,
    lineHeight: fontSize.base * 1.6,
  },
  features: {
    gap: spacing.md,
    marginTop: spacing.xl,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  featureIcon: {
    width: 32,
    height: 32,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.primary[50],
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  featureTitle: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
  },
  featureText: {
    fontSize: fontSize.sm,
    color: colors.text.secondary,
    lineHeight: fontSize.sm * 1.5,
    marginTop: 2,
  },
  formCard: {
    marginHorizontal: spacing.lg,
    marginTop: spacing.xl,
  },
  formContent: {
    gap: spacing.lg,
  },
  formField: {
    gap: spacing.xs,
  },
  fieldLabel: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
  },
  inputGroup: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  countryCode: {
    fontSize: fontSize.base,
    color: colors.text.secondary,
    paddingHorizontal: spacing.sm,
  },
  inputContainer: {
    flex: 1,
  },
  fieldHint: {
    fontSize: fontSize.xs,
    color: colors.text.secondary,
  },
  submitButton: {
    marginTop: spacing.lg,
  },
});
