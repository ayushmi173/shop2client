import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  TextInput,
  Image,
  Alert,
} from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { AuthButton } from '../../src/components/auth';
import { isMsg91Enabled, sendMsg91Otp } from '../../src/lib/msg91';
import { useAuthStore } from '../../src/stores/auth';
import { useTranslation } from '../../src/hooks/useTranslation';
import { BrandMark } from '../../src/components/layout/BrandMark';
import {
  CountryPicker,
  DEFAULT_COUNTRY,
  formatE164,
  isValidPhoneDigits,
  type Country,
} from '../../src/components/CountryPicker';
import { colors } from '../../src/theme/colors';
import {
  spacing,
  fontSize,
  fontWeight,
  borderRadius,
} from '../../src/theme/spacing';

export default function LoginScreen() {
  const [phone, setPhone] = useState('');
  const [country, setCountry] = useState<Country>(DEFAULT_COUNTRY);
  const [isFocused, setIsFocused] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const { t, language, setLanguage } = useTranslation();

  const { sendOTP } = useAuthStore();

  const toggleLanguage = () => {
    setLanguage(language === 'en' ? 'hi' : 'en');
  };

  const handleContinue = async () => {
    const digits = phone.replace(/\D/g, '');
    if (!isValidPhoneDigits(country, digits)) {
      Alert.alert(t('common.error'), t('auth.enterMobile'));
      return;
    }

    const e164 = formatE164(country, digits);
    setIsLoading(true);
    try {
      if (isMsg91Enabled()) {
        const msg91 = await sendMsg91Otp(e164.replace(/^\+/, ''));
        if (msg91.success && msg91.reqId) {
          router.push({
            pathname: '/auth/otp',
            params: {
              phone: digits,
              dial: country.dial,
              reqId: msg91.reqId,
              otpLength: String(msg91.otpLength ?? 4),
            },
          });
        } else {
          Alert.alert(t('common.error'), msg91.message ?? t('common.tryAgain'));
        }
      } else {
        const result = await sendOTP(e164);
        if (result.success) {
          router.push({
            pathname: '/auth/otp',
            params: {
              phone: digits,
              dial: country.dial,
              ...(result.devOtp ? { devOtp: result.devOtp } : {}),
            },
          });
        } else {
          Alert.alert(
            t('common.error'),
            result.message ?? t('common.tryAgain'),
          );
        }
      }
    } catch (error) {
      console.error(error);
      Alert.alert(t('common.error'), t('auth.checkConnection'));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.keyboardView}
      >
        <View style={styles.topBar}>
          <Pressable
            style={styles.backButton}
            onPress={() =>
              router.canGoBack() ? router.back() : router.replace('/welcome')
            }
            hitSlop={8}
          >
            <Ionicons
              name="chevron-back"
              size={24}
              color={colors.text.primary}
            />
          </Pressable>
          <Pressable style={styles.languageButton} onPress={toggleLanguage}>
            <Ionicons
              name="globe-outline"
              size={16}
              color={colors.text.primary}
            />
            <Text style={styles.languageText}>{t('auth.language')}</Text>
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Brand */}
          <View style={styles.brand}>
            <BrandMark />
            <Text style={styles.brandText}>MistriPe</Text>
          </View>

          <View style={styles.hero}>
            <Image
              source={require('../../assets/hero.jpg')}
              style={styles.heroImage}
            />
          </View>

          <View style={styles.main}>
            <Text style={styles.title}>{t('auth.welcomeBack')}</Text>
            <Text style={styles.subtitle}>{t('auth.signInSubtitle')}</Text>

            <Text style={styles.label}>{t('auth.mobileNumber')}</Text>
            <View
              style={[styles.inputGroup, isFocused && styles.inputGroupFocused]}
            >
              <CountryPicker value={country} onChange={setCountry} />
              <TextInput
                style={styles.textInput}
                placeholder={t('auth.placeholderPhone')}
                placeholderTextColor={colors.secondary[400]}
                value={phone}
                onChangeText={(value) => setPhone(value.replace(/\D/g, ''))}
                onFocus={() => setIsFocused(true)}
                onBlur={() => setIsFocused(false)}
                keyboardType="phone-pad"
                maxLength={country.code === 'IN' ? 10 : 15}
                returnKeyType="done"
                onSubmitEditing={handleContinue}
              />
            </View>
            <Text style={styles.helper}>{t('auth.otpSent')}</Text>

            <View style={styles.buttonSpacer} />
            <AuthButton
              title={t('auth.continueOTP')}
              onPress={handleContinue}
              loading={isLoading}
            />

            <View style={styles.privacyRow}>
              <Ionicons
                name="lock-closed-outline"
                size={14}
                color={colors.text.secondary}
              />
              <Text style={styles.privacyText}>{t('auth.numberPrivate')}</Text>
            </View>

            <View style={styles.dividerRow}>
              <View style={styles.divider} />
              <Text style={styles.dividerText}>{t('auth.newToMistriPe')}</Text>
              <View style={styles.divider} />
            </View>

            <Pressable
              style={styles.secondaryButton}
              onPress={() => router.push('/auth/signup')}
            >
              <Text style={styles.secondaryButtonText}>
                {t('auth.createAnAccount')}
              </Text>
            </Pressable>
          </View>

          <Text style={styles.legal}>
            {t('auth.agreeTerms')} {t('auth.termsOfService')} {t('auth.and')}{' '}
            {t('auth.privacyPolicy')}.
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.white,
  },
  keyboardView: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
  },
  backButton: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  languageButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  languageText: {
    fontSize: fontSize.sm,
    color: colors.text.primary,
  },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: spacing.lg,
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xl,
  },
  brandText: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
    letterSpacing: -0.4,
  },
  hero: {
    marginHorizontal: spacing.xl,
    marginBottom: spacing.lg,
  },
  heroImage: {
    width: '100%',
    height: 144,
    borderRadius: borderRadius['2xl'],
    backgroundColor: colors.background.secondary,
  },
  main: {
    flex: 1,
    paddingHorizontal: spacing.xl,
  },
  title: {
    fontSize: 30,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: fontSize.base,
    color: colors.text.secondary,
    lineHeight: 22,
    marginTop: spacing.sm,
    marginBottom: spacing.xl,
  },
  label: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
    color: colors.text.primary,
    marginBottom: spacing.sm,
  },
  inputGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 48,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border.light,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.white,
    gap: spacing.sm,
  },
  inputGroupFocused: {
    borderColor: colors.primary[500],
  },
  prefix: {
    fontSize: fontSize.base,
    color: colors.text.secondary,
  },
  textInput: {
    flex: 1,
    fontSize: fontSize.base,
    color: colors.text.primary,
    paddingVertical: 0,
  },
  helper: {
    fontSize: fontSize.xs,
    color: colors.text.tertiary,
    marginTop: spacing.sm,
  },
  buttonSpacer: {
    height: spacing.xl,
  },
  privacyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: spacing.md,
  },
  privacyText: {
    fontSize: fontSize.xs,
    color: colors.text.secondary,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginVertical: spacing.xl,
  },
  divider: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border.light,
  },
  dividerText: {
    fontSize: fontSize.sm,
    color: colors.text.secondary,
  },
  secondaryButton: {
    height: 48,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.background.secondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryButtonText: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.medium,
    color: colors.text.primary,
  },
  legal: {
    fontSize: 11,
    color: colors.text.tertiary,
    textAlign: 'center',
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xl,
  },
});
