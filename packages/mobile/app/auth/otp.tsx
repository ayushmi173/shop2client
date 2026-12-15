import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  TextInput,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { OTPIllustration, AuthButton } from '../../src/components/auth';
import { BrandMark } from '../../src/components/layout/BrandMark';
import { api } from '../../src/lib/api';
import { retryMsg91Otp, verifyMsg91Otp } from '../../src/lib/msg91';
import { useAuthStore } from '../../src/stores/auth';
import { colors } from '../../src/theme/colors';
import {
  spacing,
  fontSize,
  fontWeight,
  borderRadius,
} from '../../src/theme/spacing';

export default function OTPScreen() {
  const params = useLocalSearchParams<{
    phone?: string;
    dial?: string;
    name?: string;
    email?: string;
    devOtp?: string;
    reqId?: string;
    otpLength?: string;
  }>();
  // Country dial code selected on the login/signup screen (defaults to India
  // for older links such as forgot-password, which don't pass one).
  const dial = params.dial?.startsWith('+') ? params.dial : '+91';
  const phoneDigits = params.phone?.replace(/\D/g, '') ?? '';
  const parsedLen = Number(params.otpLength);
  const otpLength =
    Number.isFinite(parsedLen) && parsedLen >= 4 && parsedLen <= 8
      ? parsedLen
      : params.reqId
        ? 4
        : 6;
  const [otp, setOtp] = useState<string[]>(() => new Array(otpLength).fill(''));
  const [isLoading, setIsLoading] = useState(false);
  const [resendTimer, setResendTimer] = useState(30);
  const [focusedIndex, setFocusedIndex] = useState(0);
  // Text from the API, shown under the code boxes when a verify fails.
  const [error, setError] = useState('');
  // Shown only when the API sends the code back (no live SMS provider).
  const [devOtp, setDevOtp] = useState(params.devOtp ?? '');

  // React Native 0.88 exposes different web/native TextInput instance types;
  // the shared ref only needs the imperative focus method.
  const inputRefs = useRef<any[]>([]);
  const { verifyOTP, verifyMsg91Token, sendOTP } = useAuthStore();

  useEffect(() => {
    // Focus first input on mount
    inputRefs.current[0]?.focus();

    // Start resend timer
    const timer = setInterval(() => {
      setResendTimer((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  const handleOtpChange = (value: string, index: number) => {
    if (error) setError('');
    if (value.length > 1) {
      // Handle paste
      const pastedOtp = value.slice(0, otpLength).split('');
      const newOtp = [...otp];
      pastedOtp.forEach((char, i) => {
        if (i < otpLength) newOtp[i] = char;
      });
      setOtp(newOtp);
      inputRefs.current[Math.min(pastedOtp.length, otpLength - 1)]?.focus();
      return;
    }

    const newOtp = [...otp];
    newOtp[index] = value;
    setOtp(newOtp);

    // Auto-focus next input
    if (value && index < otpLength - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyPress = (e: any, index: number) => {
    if (e.nativeEvent.key === 'Backspace' && !otp[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handleVerify = async () => {
    const otpCode = otp.join('');
    if (otpCode.length !== otpLength) {
      setError(`Please enter the ${otpLength}-digit verification code.`);
      return;
    }

    setError('');
    setIsLoading(true);
    try {
      const phone = phoneDigits ? `${dial}${phoneDigits}` : '';
      let result: { success: boolean; message?: string };

      if (params.reqId) {
        const msg91Res = await verifyMsg91Otp(params.reqId, otpCode);
        if (!msg91Res.success || !msg91Res.accessToken) {
          setError(
            msg91Res.message ||
              'Invalid or expired OTP. Please check the code and try again.',
          );
          return;
        }
        result = await verifyMsg91Token(msg91Res.accessToken, phone);
      } else {
        result = await verifyOTP(phone, otpCode);
      }

      if (result.success) {
        if (params.name?.trim()) {
          const parts = params.name.trim().split(/\s+/);
          const firstName = parts[0];
          const lastName = parts.slice(1).join(' ') || undefined;
          try {
            const completeRes = await api.post<{ user: any; tokens: any }>(
              '/auth/register/complete',
              {
                firstName,
                lastName,
                email: params.email?.trim() || undefined,
                role: 'USER',
              },
            );
            if (completeRes.data?.user) {
              useAuthStore.getState().setUser(completeRes.data.user);
            }
          } catch {
            // Non-fatal: user is already signed in and can edit profile later.
          }
        }
        router.replace('/(tabs)');
      } else {
        setError(
          result.message ||
            'Invalid or expired OTP. Please check the code and try again.',
        );
      }
    } catch (err: any) {
      setError(
        err?.error?.message || 'Could not verify the code. Please try again.',
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleResend = async () => {
    if (resendTimer > 0) return;

    try {
      if (params.reqId) {
        const retryRes = await retryMsg91Otp(params.reqId);
        if (retryRes.success) {
          setResendTimer(30);
          setOtp(new Array(otpLength).fill(''));
          setError('');
          inputRefs.current[0]?.focus();
        } else {
          setError(retryRes.message || 'Could not resend OTP.');
        }
      } else {
        const phone = phoneDigits ? `${dial}${phoneDigits}` : '';
        const result = await sendOTP(phone);
        if (result.success) {
          setDevOtp(result.devOtp ?? '');
          setResendTimer(30);
          setOtp(new Array(otpLength).fill(''));
          setError('');
          inputRefs.current[0]?.focus();
        }
      }
    } catch (error) {
      console.error(error);
    }
  };

  const fillDevOtp = () => {
    if (devOtp.length !== otpLength) return;
    setError('');
    setOtp(devOtp.padEnd(otpLength, ' ').slice(0, otpLength).split(''));
    inputRefs.current[otpLength - 1]?.focus();
  };

  const maskedPhone = phoneDigits
    ? `${dial} ${phoneDigits.slice(0, 2)}****${phoneDigits.slice(-2)}`
    : `${dial} ********`;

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
              router.canGoBack() ? router.back() : router.replace('/auth/login')
            }
            hitSlop={8}
          >
            <Ionicons
              name="chevron-back"
              size={24}
              color={colors.text.primary}
            />
          </Pressable>
          <View style={styles.secureLabel}>
            <Ionicons
              name="lock-closed-outline"
              size={14}
              color={colors.text.secondary}
            />
            <Text style={styles.secureText}>Secure verification</Text>
          </View>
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

          <View style={styles.content}>
            <View style={styles.illustrationContainer}>
              <OTPIllustration size={180} />
            </View>
            <Text style={styles.title}>Verify your number</Text>
            <Text style={styles.subtitle}>
              Enter the {otpLength}-digit code sent to{'\n'}
              <Text style={styles.phoneNumber}>{maskedPhone}</Text>
            </Text>

            {/* Test code, only when the API returns one (no live SMS provider) */}
            {devOtp ? (
              <Pressable style={styles.devBanner} onPress={fillDevOtp}>
                <Text style={styles.devBannerText}>
                  Test mode · code <Text style={styles.devCode}>{devOtp}</Text>
                </Text>
                <Text style={styles.devHint}>Tap to fill</Text>
              </Pressable>
            ) : null}

            <View style={styles.otpContainer}>
              {otp.map((digit, index) => (
                <TextInput
                  key={index}
                  ref={(ref) => {
                    inputRefs.current[index] = ref;
                  }}
                  style={[
                    styles.otpInput,
                    focusedIndex === index && styles.otpInputFocused,
                    digit && styles.otpInputFilled,
                  ]}
                  value={digit}
                  onChangeText={(value) => handleOtpChange(value, index)}
                  onKeyPress={(e) => handleKeyPress(e, index)}
                  onFocus={() => setFocusedIndex(index)}
                  keyboardType="number-pad"
                  maxLength={index === 0 ? otpLength : 1}
                  selectTextOnFocus
                  accessibilityLabel={`OTP digit ${index + 1}`}
                />
              ))}
            </View>

            {error ? (
              <Text style={styles.errorText} accessibilityRole="alert">
                {error}
              </Text>
            ) : null}

            <View style={styles.resendContainer}>
              {resendTimer > 0 ? (
                <Text style={styles.resendTimerText}>
                  Didn’t receive it? Resend in{' '}
                  <Text style={styles.timerValue}>{resendTimer}s</Text>
                </Text>
              ) : (
                <Pressable onPress={handleResend} hitSlop={8}>
                  <Text style={styles.resendLink}>
                    Resend verification code
                  </Text>
                </Pressable>
              )}
            </View>
          </View>

          <View style={styles.bottomSection}>
            <AuthButton
              title="Verify and continue"
              onPress={handleVerify}
              loading={isLoading}
            />
            <Text style={styles.helperText}>
              Your number is only used to secure your account.
            </Text>
          </View>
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
  secureLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  secureText: {
    fontSize: fontSize.xs,
    color: colors.text.secondary,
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
    paddingVertical: spacing.lg,
  },
  brandText: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
    letterSpacing: -0.4,
  },
  content: {
    paddingHorizontal: spacing.xl,
    alignItems: 'center',
    paddingTop: spacing['2xl'],
  },
  illustrationContainer: {
    width: 180,
    height: 180,
    marginBottom: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 28,
    fontWeight: fontWeight.semibold,
    color: colors.text.primary,
    marginBottom: spacing.md,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: fontSize.base,
    color: colors.text.secondary,
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: spacing.xl,
  },
  phoneNumber: {
    color: colors.primary[600],
    fontWeight: fontWeight.semibold,
  },
  devBanner: {
    alignSelf: 'stretch',
    alignItems: 'center',
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.primary[200],
    backgroundColor: colors.primary[50],
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.lg,
  },
  devBannerText: {
    fontSize: fontSize.sm,
    color: colors.text.secondary,
  },
  devCode: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.bold,
    letterSpacing: 2,
    color: colors.primary[700],
  },
  devHint: {
    fontSize: fontSize.xs,
    color: colors.text.tertiary,
    marginTop: 2,
  },
  otpContainer: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  errorText: {
    fontSize: fontSize.sm,
    color: colors.error[600],
    textAlign: 'center',
    marginTop: -spacing.sm,
    marginBottom: spacing.md,
  },
  otpInput: {
    width: 45,
    height: 52,
    borderRadius: borderRadius.lg,
    borderWidth: 2,
    borderColor: colors.secondary[200],
    fontSize: 22,
    fontWeight: fontWeight.bold,
    textAlign: 'center',
    color: colors.text.primary,
    backgroundColor: colors.secondary[50],
  },
  otpInputFocused: {
    borderColor: colors.primary[500],
    backgroundColor: colors.white,
  },
  otpInputFilled: {
    borderColor: colors.primary[500],
    backgroundColor: colors.primary[50],
  },
  resendContainer: {
    alignItems: 'center',
  },
  resendTimerText: {
    fontSize: fontSize.sm,
    color: colors.text.secondary,
    textAlign: 'center',
  },
  timerValue: {
    color: colors.primary[600],
    fontWeight: fontWeight.semibold,
  },
  resendLink: {
    fontSize: fontSize.base,
    color: colors.primary[600],
    fontWeight: fontWeight.semibold,
  },
  bottomSection: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xl,
    paddingBottom: spacing.md,
  },
  helperText: {
    marginTop: spacing.md,
    color: colors.text.tertiary,
    fontSize: fontSize.xs,
    textAlign: 'center',
  },
});
