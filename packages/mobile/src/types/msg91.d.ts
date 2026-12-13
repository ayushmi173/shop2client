/**
 * Type shim for @msg91comm/sendotp-react-native.
 *
 * The published widget still ships React Native 0.7x-era source files, which
 * fail type-checking against React Native 0.88 (removed `absoluteFillObject`,
 * stricter TextStyle, implicit any). The package is only used behind the
 * lazy require in `src/lib/msg91.ts`; this shim keeps the public surface we
 * actually call typed without pulling the incompatible source into the
 * TypeScript program.
 */
declare module '@msg91comm/sendotp-react-native' {
  export interface Msg91OtpResponse {
    type?: 'success' | 'error' | string;
    message?: string;
  }

  export interface Msg91WidgetProcess {
    otpLength?: number;
    otp_length?: number;
  }

  export interface Msg91OtpWidget {
    initializeWidget(widgetId: string, tokenAuth: string): void;
    sendOTP(args: {
      identifier: string;
    }): Promise<Msg91OtpResponse>;
    retryOTP(args: {
      reqId: string;
      retryChannel?: number;
    }): Promise<Msg91OtpResponse>;
    verifyOTP(args: {
      reqId: string;
      otp: string;
    }): Promise<Msg91OtpResponse>;
    getWidgetProcess(): Promise<Msg91WidgetProcess>;
  }

  export const OTPWidget: Msg91OtpWidget;
}
