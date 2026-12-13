import { LogBox } from 'react-native';

const MSG91_WIDGET_ID =
  process.env.EXPO_PUBLIC_MSG91_WIDGET_ID || '366c6d6f3157363735313536';
const MSG91_TOKEN_AUTH = process.env.EXPO_PUBLIC_MSG91_TOKEN_AUTH || '';

LogBox.ignoreLogs([
  'BiometricAuth is undefined! Ensure the native module is properly linked.',
]);

let initialized = false;

function getOtpWidget() {
  // Lazy-require so BiometricAuth native module check does not run on app boot.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { OTPWidget } = require('@msg91comm/sendotp-react-native');
  return OTPWidget;
}

export function isMsg91Enabled(): boolean {
  return Boolean(MSG91_TOKEN_AUTH);
}

export function ensureMsg91Initialized(): boolean {
  if (!MSG91_TOKEN_AUTH) return false;
  if (!initialized) {
    getOtpWidget().initializeWidget(MSG91_WIDGET_ID, MSG91_TOKEN_AUTH);
    initialized = true;
  }
  return true;
}

export async function sendMsg91Otp(identifierNoPlus: string): Promise<{
  success: boolean;
  reqId?: string;
  otpLength?: number;
  message?: string;
}> {
  if (!ensureMsg91Initialized()) {
    return { success: false, message: 'MSG91 tokenAuth is not configured' };
  }

  const OTPWidget = getOtpWidget();
  const res = await OTPWidget.sendOTP({ identifier: identifierNoPlus });
  if (res?.type === 'success' && res?.message) {
    let otpLength = 4;
    try {
      const processInfo = await OTPWidget.getWidgetProcess();
      const detected = Number(
        processInfo?.otpLength || processInfo?.otp_length || 4,
      );
      if (detected >= 4 && detected <= 8) otpLength = detected;
    } catch {
      // Keep default 4-digit length if widget process lookup fails.
    }
    return { success: true, reqId: String(res.message), otpLength };
  }

  return {
    success: false,
    message: res?.message || 'Failed to send OTP via MSG91',
  };
}

export async function retryMsg91Otp(reqId: string): Promise<{
  success: boolean;
  message?: string;
}> {
  if (!ensureMsg91Initialized()) {
    return { success: false, message: 'MSG91 tokenAuth is not configured' };
  }

  const res = await getOtpWidget().retryOTP({ reqId, retryChannel: 11 });
  if (res?.type === 'success') {
    return { success: true };
  }
  return {
    success: false,
    message: res?.message || 'Failed to resend OTP',
  };
}

export async function verifyMsg91Otp(
  reqId: string,
  otp: string,
): Promise<{
  success: boolean;
  accessToken?: string;
  message?: string;
}> {
  if (!ensureMsg91Initialized()) {
    return { success: false, message: 'MSG91 tokenAuth is not configured' };
  }

  const res = await getOtpWidget().verifyOTP({ reqId, otp });
  if (res?.type === 'success' && res?.message) {
    return { success: true, accessToken: String(res.message) };
  }

  return {
    success: false,
    message: res?.message || 'Invalid or expired OTP',
  };
}
