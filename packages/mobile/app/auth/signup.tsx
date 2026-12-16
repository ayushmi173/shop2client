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
  COUNTRIES,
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

export default function SignUpScreen() {
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [country, setCountry] = useState<Country>(COUNTRIES[0]);
  const [email, setEmail] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [focusedField, setFocusedField] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const { t, language, setLanguage } = useTranslation();

  const { sendOTP } = useAuthStore();

  const toggleLanguage = () => {
    setLanguage(language === 'en' ? 'hi' : 'en');
  };

  const digits = phone.replace(/\D/g, '');
  const canContinue =
    fullName.trim().length > 1 && isValidPhoneDigits(country, digits) && agreed;

  const handleContinue = async () => {
    if (!canContinue) {
      return;
    }

    setIsLoading(true);
    try {
      if (isMsg91Enabled()) {
        const msg91 = await sendMsg91Otp(
          `${country.dial.replace('+', '')}${digits}`,
        );
        if (msg91.success && msg91.reqId) {
          router.push({
            pathname: '/auth/otp',
            params: {
              phone: digits,
              dial: country.dial,
              name: fullName.trim(),
              email: email.trim(),
              reqId: msg91.reqId,
              otpLength: String(msg91.otpLength ?? 4),
            },
          });
        } else {
          Alert.alert(t('common.error'), msg91.message ?? t('common.tryAgain'));
        }
      } else {
        const result = await sendOTP(`${country.dial}${digits}`);
        if (result.success) {
          router.push({
            pathname: '/auth/otp',
            params: {
              phone: digits,
              dial: country.dial,
              name: fullName.trim(),
              email: email.trim(),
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

          <Text style={styles.title}>{t('auth.createAccount')}</Text>
          <Text style={styles.subtitle}>{t('auth.createAccountSubtitle')}</Text>

          <Text style={styles.label}>{t('auth.fullName')}</Text>
          <TextInput
            style={[
              styles.input,
              focusedField === 'name' && styles.inputFocused,
            ]}
            placeholder={t('auth.placeholderName')}
            placeholderTextColor={colors.secondary[400]}
            value={fullName}
            onChangeText={setFullName}
            onFocus={() => setFocusedField('name')}
            onBlur={() => setFocusedField(null)}
            autoCapitalize="words"
            returnKeyType="next"
          />

          <Text style={styles.label}>{t('auth.mobileNumber')}</Text>
          <View
            style={[
              styles.inputGroup,
              focusedField === 'phone' && styles.inputFocused,
            ]}
          >
            <CountryPicker value={country} onChange={setCountry} />
            <TextInput
              style={styles.groupInput}
              placeholder={t('auth.placeholderPhone')}
              placeholderTextColor={colors.secondary[400]}
              value={phone}
              onChangeText={(value) => setPhone(value.replace(/\D/g, ''))}
              onFocus={() => setFocusedField('phone')}
              onBlur={() => setFocusedField(null)}
              keyboardType="phone-pad"
              maxLength={country.code === 'IN' ? 10 : 15}
            />
          </View>

          <Text style={styles.label}>{t('auth.emailOptional')}</Text>
          <TextInput
            style={[
              styles.input,
              focusedField === 'email' && styles.inputFocused,
            ]}
            placeholder={t('auth.placeholderEmail')}
            placeholderTextColor={colors.secondary[400]}
            value={email}
            onChangeText={setEmail}
            onFocus={() => setFocusedField('email')}
            onBlur={() => setFocusedField(null)}
            keyboardType="email-address"
            autoCapitalize="none"
          />

          <Pressable style={styles.agreeRow} onPress={() => setAgreed(!agreed)}>
            <View style={[styles.checkbox, agreed && styles.checkboxChecked]}>
              {agreed && (
                <Ionicons name="checkmark" size={14} color={colors.white} />
              )}
            </View>
            <Text style={styles.agreeText}>
              {t('auth.agreeTerms')}{' '}
              <Text style={styles.link}>{t('auth.termsOfService')}</Text>{' '}
              {t('auth.and')}{' '}
              <Text style={styles.link}>{t('auth.privacyPolicy')}</Text>
            </Text>
          </Pressable>

          <View style={styles.ctaGroup}>
            <AuthButton
              title={t('auth.sendVerificationCode')}
              onPress={handleContinue}
              loading={isLoading}
              disabled={!canContinue}
            />
            <Text style={styles.note}>{t('auth.verifyNote')}</Text>
          </View>

          <View style={styles.footer}>
            <Ionicons
              name="lock-closed-outline"
              size={14}
              color={colors.text.tertiary}
            />
            <Text style={styles.footerText}>{t('auth.detailsProtected')}</Text>
          </View>

          <Pressable
            style={styles.signInRow}
            onPress={() => router.push('/auth/login')}
          >
            <Text style={styles.signInText}>
              {t('auth.joinedBefore')}{' '}
              <Text style={styles.link}>{t('auth.signIn')}</Text>
            </Text>
          </Pressable>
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
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.xl,
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingTop: spacing['3xl'],
    paddingBottom: spacing.xl,
  },
  brandText: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
    letterSpacing: -0.4,
  },
  hero: {
    marginBottom: spacing.xl,
  },
  heroImage: {
    width: '100%',
    height: 160,
    borderRadius: borderRadius['2xl'],
    backgroundColor: colors.background.secondary,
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
    marginTop: spacing.md,
  },
  input: {
    height: 48,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border.light,
    paddingHorizontal: spacing.md,
    fontSize: fontSize.base,
    color: colors.text.primary,
    backgroundColor: colors.white,
  },
  inputFocused: {
    borderColor: colors.primary[500],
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
  prefix: {
    fontSize: fontSize.base,
    color: colors.text.secondary,
  },
  groupInput: {
    flex: 1,
    fontSize: fontSize.base,
    color: colors.text.primary,
    paddingVertical: 0,
  },
  agreeRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    marginTop: spacing.xl,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: colors.border.medium,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  checkboxChecked: {
    backgroundColor: colors.primary[600],
    borderColor: colors.primary[600],
  },
  agreeText: {
    flex: 1,
    fontSize: fontSize.sm,
    lineHeight: 20,
    color: colors.text.primary,
  },
  link: {
    color: colors.primary[600],
    fontWeight: fontWeight.medium,
  },
  ctaGroup: {
    marginTop: spacing.xl,
    gap: spacing.md,
  },
  note: {
    fontSize: fontSize.sm,
    color: colors.text.secondary,
    textAlign: 'center',
    lineHeight: 20,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border.light,
    marginTop: spacing['2xl'],
    paddingTop: spacing.lg,
  },
  footerText: {
    flex: 1,
    fontSize: 11,
    lineHeight: 16,
    color: colors.text.tertiary,
  },
  signInRow: {
    alignItems: 'center',
    paddingTop: spacing.xl,
  },
  signInText: {
    fontSize: fontSize.sm,
    color: colors.text.secondary,
  },
});
