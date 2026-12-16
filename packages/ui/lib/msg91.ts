const MSG91_SCRIPT_URLS = [
  'https://verify.msg91.com/otp-provider.js',
  'https://verify.phone91.com/otp-provider.js',
];

export interface Msg91WidgetConfig {
  widgetId: string;
  tokenAuth: string;
  identifier?: string;
  exposeMethods?: boolean;
  captchaRenderId?: string;
  success?: (data: any) => void;
  failure?: (error: any) => void;
}

declare global {
  interface Window {
    initSendOTP?: (configuration: Msg91WidgetConfig) => void;
    sendOtp?: (
      identifier: string,
      success?: (data: any) => void,
      failure?: (error: any) => void,
    ) => void;
    verifyOtp?: (
      otp: string | number,
      success?: (data: any) => void,
      failure?: (error: any) => void,
      reqId?: string,
    ) => void;
    retryOtp?: (
      channel: string | null,
      success?: (data: any) => void,
      failure?: (error: any) => void,
      reqId?: string,
    ) => void;
    getWidgetData?: () => any;
    isCaptchaVerified?: () => boolean;
  }
}

let scriptPromise: Promise<void> | null = null;
let initializedKey: string | null = null;

/**
 * Loads MSG91's OTP widget script once with fallback from verify.msg91.com
 * to verify.phone91.com.
 */
export function loadMsg91OtpScript(): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.reject(
      new Error('MSG91 widget can only run in the browser'),
    );
  }

  if (typeof window.initSendOTP === 'function') {
    return Promise.resolve();
  }

  if (scriptPromise) {
    return scriptPromise;
  }

  scriptPromise = new Promise<void>((resolve, reject) => {
    let index = 0;

    const attempt = () => {
      const script = document.createElement('script');
      script.src = MSG91_SCRIPT_URLS[index];
      script.async = true;
      script.onload = () => {
        if (typeof window.initSendOTP === 'function') {
          resolve();
        } else {
          scriptPromise = null;
          reject(new Error('MSG91 widget loaded without initSendOTP'));
        }
      };
      script.onerror = () => {
        index += 1;
        if (index < MSG91_SCRIPT_URLS.length) {
          attempt();
        } else {
          scriptPromise = null;
          reject(new Error('Failed to load MSG91 OTP widget script'));
        }
      };
      document.head.appendChild(script);
    };

    attempt();
  });

  return scriptPromise;
}

/**
 * Loads the MSG91 script and initializes it once in Custom UI mode
 * (exposeMethods: true) so window.sendOtp / verifyOtp / retryOtp are available.
 */
export async function initMsg91CustomWidget(params: {
  widgetId: string;
  tokenAuth: string;
  captchaRenderId: string;
}): Promise<void> {
  await loadMsg91OtpScript();
  const key = `${params.widgetId}:${params.tokenAuth}:${params.captchaRenderId}`;
  if (initializedKey !== key || typeof window.sendOtp !== 'function') {
    if (initializedKey !== key) {
      window.initSendOTP?.({
        widgetId: params.widgetId,
        tokenAuth: params.tokenAuth,
        exposeMethods: true,
        captchaRenderId: params.captchaRenderId,
        success: () => {},
        failure: () => {},
      });
      initializedKey = key;
    }

    // initSendOTP attaches window.sendOtp asynchronously after loading widget config.
    const deadline = Date.now() + 5000;
    while (typeof window.sendOtp !== 'function' && Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 50));
    }
  }
}
