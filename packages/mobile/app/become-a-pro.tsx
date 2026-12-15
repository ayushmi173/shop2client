import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Platform,
  Image,
} from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Button, Input, Card } from '../src/components/ui';
import {
  CountryPicker,
  CountryFlag,
  DEFAULT_COUNTRY,
  formatE164,
  isValidPhoneDigits,
  splitPhoneWithCountry,
  type Country,
} from '../src/components/CountryPicker';
import { useAuthStore } from '../src/stores/auth';
import { colors } from '../src/theme/colors';
import {
  spacing,
  fontSize,
  fontWeight,
  borderRadius,
} from '../src/theme/spacing';

const SERVICES = [
  { value: 'Plumber', label: 'Plumber', icon: 'water-outline' },
  { value: 'Electrician', label: 'Electrician', icon: 'flash-outline' },
  { value: 'Home cleaner', label: 'Home cleaner', icon: 'sparkles-outline' },
  { value: 'Carpenter', label: 'Carpenter', icon: 'construct-outline' },
];

export default function BecomeAProScreen() {
  const [selectedService, setSelectedService] = React.useState<string | null>(
    null,
  );
  const [phone, setPhone] = React.useState('');
  const [country, setCountry] = React.useState<Country>(DEFAULT_COUNTRY);
  const { user, isAuthenticated } = useAuthStore();

  // Use the phone on the signed-in account instead of asking again.
  const accountSplit = isAuthenticated
    ? splitPhoneWithCountry(user?.phone)
    : null;
  const accountPhone = accountSplit?.digits ?? '';
  const effectiveCountry = accountPhone
    ? (accountSplit?.country ?? country)
    : country;
  const phoneValue = accountPhone || phone;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        <View style={styles.headerBar}>
          <Pressable
            style={styles.backButton}
            onPress={() =>
              router.canGoBack() ? router.back() : router.replace('/')
            }
          >
            <Ionicons
              name="chevron-back-outline"
              size={20}
              color={colors.primary[600]}
            />
            <Text style={styles.backText}>Back</Text>
          </Pressable>
          <Text style={styles.headerTitle}>Become a pro</Text>
          <View style={styles.spacer} />
        </View>

        {/* Hero */}
        <Image source={require('../assets/hero.jpg')} style={styles.hero} />

        <View style={styles.heading}>
          <Text style={styles.headline}>
            Build your local business with MistriPe
          </Text>
          <Text style={styles.subhead}>
            Find nearby customers, set your rates, and choose when you work.
          </Text>
        </View>

        <View style={styles.features}>
          <View style={styles.featureItem}>
            <View style={styles.featureIcon}>
              <Ionicons
                name="wallet-outline"
                size={20}
                color={colors.primary[600]}
              />
            </View>
            <View style={styles.featureBody}>
              <Text style={styles.featureTitle}>Set your own rates</Text>
              <Text style={styles.featureText}>
                Choose what you charge for your work.
              </Text>
            </View>
          </View>
          <View style={styles.featureItem}>
            <View style={styles.featureIcon}>
              <Ionicons
                name="shield-checkmark-outline"
                size={20}
                color={colors.primary[600]}
              />
            </View>
            <View style={styles.featureBody}>
              <Text style={styles.featureTitle}>Build trust</Text>
              <Text style={styles.featureText}>
                Get verified and build customer trust.
              </Text>
            </View>
          </View>
          <View style={styles.featureItem}>
            <View style={styles.featureIcon}>
              <Ionicons
                name="calendar-outline"
                size={20}
                color={colors.primary[600]}
              />
            </View>
            <View style={styles.featureBody}>
              <Text style={styles.featureTitle}>Choose your schedule</Text>
              <Text style={styles.featureText}>
                Work on a schedule that suits you.
              </Text>
            </View>
          </View>
        </View>

        <Card variant="outlined" style={styles.formCard}>
          <View style={styles.formContent}>
            <View style={styles.formHeading}>
              <Text style={styles.formTitle}>Start your application</Text>
              <Text style={styles.formDescription}>
                Tell us how to reach you and what work you do.
              </Text>
            </View>
            <View style={styles.formField}>
              <Text style={styles.fieldLabel}>Mobile number</Text>
              <Input
                placeholder="10-digit mobile number"
                value={phoneValue}
                onChangeText={(value) =>
                  setPhone(
                    value
                      .replace(/\D/g, '')
                      .slice(0, country.code === 'IN' ? 10 : 15),
                  )
                }
                editable={!accountPhone}
                keyboardType="phone-pad"
                maxLength={effectiveCountry.code === 'IN' ? 10 : 15}
                size="sm"
                leftAdornment={
                  accountPhone ? (
                    <View style={styles.countryAdornment}>
                      <CountryFlag country={effectiveCountry} />
                      <Text style={styles.countryCode}>
                        {effectiveCountry.dial}
                      </Text>
                    </View>
                  ) : (
                    <CountryPicker value={country} onChange={setCountry} />
                  )
                }
                containerStyle={styles.inputContainer}
                variant="filled"
              />
              <Text style={styles.fieldHint}>
                {accountPhone
                  ? 'We use the mobile number on your account.'
                  : 'We’ll prefill your registration form on the next step.'}
              </Text>
            </View>

            <View style={styles.formField}>
              <Text style={styles.fieldLabel}>Service</Text>
              <View style={styles.serviceGrid}>
                {SERVICES.map((service) => {
                  const active = selectedService === service.value;
                  return (
                    <Pressable
                      key={service.value}
                      style={[
                        styles.serviceChip,
                        active && styles.serviceChipActive,
                      ]}
                      onPress={() => setSelectedService(service.value)}
                    >
                      <Ionicons
                        name={service.icon as keyof typeof Ionicons.glyphMap}
                        size={16}
                        color={
                          active ? colors.primary[700] : colors.text.secondary
                        }
                      />
                      <Text
                        style={[
                          styles.serviceChipText,
                          active && styles.serviceChipTextActive,
                        ]}
                      >
                        {service.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <Button
              title="Continue to registration"
              variant="primary"
              size="md"
              onPress={() => {
                if (
                  !isValidPhoneDigits(effectiveCountry, phoneValue) ||
                  !selectedService
                ) {
                  return;
                }
                router.push({
                  pathname: '/worker/register',
                  params: {
                    phone: formatE164(effectiveCountry, phoneValue),
                    service: selectedService,
                  },
                });
              }}
              fullWidth
              style={styles.submitButton}
            />
            {(!phoneValue || !selectedService) && (
              <Text style={styles.submitHint}>
                Choose a service to continue.
              </Text>
            )}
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
    paddingBottom: spacing.xl * 2,
    flexGrow: 1,
  },
  headerBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 0,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xs,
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
  hero: {
    width: '100%',
    height: 112,
    borderRadius: borderRadius.xl,
    marginTop: spacing.sm,
    backgroundColor: colors.background.secondary,
  },
  heading: {
    marginTop: spacing.sm,
  },
  headline: {
    fontSize: fontSize.xl,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
    lineHeight: fontSize.xl * 1.2,
    marginBottom: spacing.xs,
  },
  subhead: {
    fontSize: fontSize.base,
    color: colors.text.secondary,
    lineHeight: fontSize.base * 1.4,
  },
  features: {
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  featureBody: {
    flex: 1,
  },
  featureIcon: {
    width: 28,
    height: 28,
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
    fontSize: fontSize.xs,
    color: colors.text.secondary,
    lineHeight: fontSize.xs * 1.35,
    marginTop: 1,
  },
  formCard: {
    marginTop: spacing.md,
  },
  formContent: {
    gap: spacing.lg,
  },
  formHeading: {
    gap: spacing.xs,
  },
  formTitle: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
  },
  formDescription: {
    fontSize: fontSize.sm,
    lineHeight: fontSize.sm * 1.45,
    color: colors.text.secondary,
  },
  formField: {
    gap: spacing.xs,
  },
  fieldLabel: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
  },
  countryAdornment: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  countryCode: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
    color: colors.text.secondary,
  },
  inputContainer: {
    marginBottom: 0,
  },
  serviceGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  serviceChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.full,
    borderWidth: 1,
    borderColor: colors.border.light,
    backgroundColor: colors.background.secondary,
  },
  serviceChipActive: {
    borderColor: colors.primary[500],
    backgroundColor: colors.primary[50],
  },
  serviceChipText: {
    fontSize: fontSize.sm,
    color: colors.text.secondary,
  },
  serviceChipTextActive: {
    color: colors.primary[700],
    fontWeight: fontWeight.medium,
  },
  fieldHint: {
    fontSize: fontSize.xs,
    color: colors.text.secondary,
  },
  submitButton: {
    marginTop: spacing.xs,
  },
  submitHint: {
    marginTop: -spacing.md,
    textAlign: 'center',
    fontSize: fontSize.xs,
    color: colors.text.secondary,
  },
});
