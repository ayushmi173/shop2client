'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  BadgeIndianRupee,
  Loader2,
  LockKeyhole,
  ShieldCheck,
} from 'lucide-react';
import {
  Alert,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardTitle,
  Field,
  FieldDescription,
  FieldLabel,
  Input,
} from '@/components/design/ui';
import { api, API_BASE_URL } from '@/lib/api';
import {
  CountryCodeSelect,
  formatE164,
  splitPhoneWithCountry,
} from '@/components/ui/country-code-select';
import { initMsg91CustomWidget } from '@/lib/msg91';
import { FacebookIcon, GoogleIcon } from '@/components/design/social-icons';
import { useAuthStore } from '@/stores/auth';

type Step = 'phone' | 'otp';
type AuthMethod = 'otp' | 'password';
type OAuthProvider = 'google' | 'facebook';

function normalizePhone(value: string) {
  const digits = value.replace(/\D/g, '');
  if (digits.startsWith('91') && digits.length > 10) return `+${digits}`;
  if (digits.length === 10) return `+91${digits}`;
  return value.startsWith('+') ? value : `+${digits}`;
}

/** Initial value for the phone field, prefilled from an onboarding link. */
function phoneFieldValue(raw: string | null) {
  if (!raw?.trim()) return '+91';
  return normalizePhone(raw.trim());
}

function AuthPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { setAuth, isAuthenticated, user } = useAuthStore();

  const [mode, setMode] = useState<'login' | 'signup'>(
    searchParams.get('mode') === 'signup' ? 'signup' : 'login',
  );
  const [authMethod, setAuthMethod] = useState<AuthMethod>('otp');
  const [step, setStep] = useState<Step>('phone');
  const initialPhone = splitPhoneWithCountry(searchParams.get('phone'));
  const [country, setCountry] = useState(initialPhone.country);
  const [phone, setPhone] = useState(initialPhone.digits);
  const [email, setEmail] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [otp, setOtp] = useState('');
  const [otpLength, setOtpLength] = useState(4);
  const [resendTimer, setResendTimer] = useState(0);
  const [devOtp, setDevOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const msg91WidgetId =
    process.env.NEXT_PUBLIC_MSG91_WIDGET_ID || '366c6d6f3157363735313536';
  const msg91TokenAuth = process.env.NEXT_PUBLIC_MSG91_TOKEN_AUTH || '';
  const useMsg91Custom = Boolean(msg91TokenAuth);
  const [providers, setProviders] = useState<Record<
    OAuthProvider,
    boolean
  > | null>(null);
  const [oauthLoading, setOauthLoading] = useState<OAuthProvider | null>(null);
  // Set when this page itself signs the user in. The redirect effect below
  // must then stand down, otherwise it races the post-verification redirect
  // (e.g. a brand-new user would land on "/" instead of "/profile/complete",
  // leaving their profile uncreated).
  const justAuthenticated = useRef(false);

  const isLogin = mode === 'login';
  const rawReturn =
    searchParams.get('return') || searchParams.get('redirect') || '/';
  // Only allow internal paths after sign-in (prevents open redirects).
  const returnUrl =
    rawReturn.startsWith('/') &&
    !rawReturn.startsWith('//') &&
    !rawReturn.includes('\\')
      ? rawReturn
      : '/';

  useEffect(() => {
    if (isAuthenticated && !justAuthenticated.current) {
      if (returnUrl.startsWith('/admin') && user?.role !== 'ADMIN') {
        router.replace(user?.role === 'WORKER' ? '/worker/dashboard' : '/');
        return;
      }
      router.replace(returnUrl);
    }
  }, [isAuthenticated, returnUrl, router, user?.role]);

  // Only show providers the backend actually has credentials for.
  useEffect(() => {
    let cancelled = false;
    api
      .get<Record<OAuthProvider, boolean>>('/api/v1/auth/oauth/providers')
      .then((response) => {
        if (!cancelled && response.success && response.data) {
          setProviders(response.data);
        }
      })
      .catch(() => {
        // Social sign-in is optional; keep the OTP form usable if this fails.
      });
    const submitPasswordAuth = async () => {
      if (loading) return;
      setError('');

      if (isLogin) {
        if (!identifier.trim() || !password) {
          setError('Enter your mobile number or email and password.');
          return;
        }
        setLoading(true);
        try {
          const response = await api.post<any>('/api/v1/auth/password/login', {
            identifier: identifier.trim(),
            password,
          });
          if (response.success && response.data) {
            justAuthenticated.current = true;
            setAuth(response.data.user, response.data.tokens);
            router.push(returnUrl);
          }
        } catch (err: any) {
          setError(
            err?.error?.message || 'Invalid mobile number/email or password.',
          );
        } finally {
          setLoading(false);
        }
        return;
      }

      const trimmedName = firstName.trim();
      const trimmedEmail = email.trim();
      const hasPhone = phone.replace(/\D/g, '').length >= 7;
      const normalized = hasPhone
        ? formatE164(country.dial, phone)
        : undefined;

      if (trimmedName.length < 2) {
        setError('First name must be at least 2 characters.');
        return;
      }
      if (normalized && !/^\+[1-9]\d{6,14}$/.test(normalized)) {
        setError('Enter a valid mobile number, e.g. +91 98765 43210.');
        return;
      }
      if (!normalized && !trimmedEmail) {
        setError('Provide at least a mobile number or email address.');
        return;
      }
      if (password.length < 6) {
        setError('Password must be at least 6 characters.');
        return;
      }

      setLoading(true);
      try {
        const response = await api.post<any>('/api/v1/auth/password/signup', {
          firstName: trimmedName,
          lastName: lastName.trim() || undefined,
          phone: normalized,
          email: trimmedEmail || undefined,
          password,
        });
        if (response.success && response.data) {
          justAuthenticated.current = true;
          setAuth(response.data.user, response.data.tokens);
          router.push(returnUrl);
        }
      } catch (err: any) {
        setError(
          err?.error?.message || 'Could not create account. Please try again.',
        );
      } finally {
        setLoading(false);
      }
    };

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!useMsg91Custom) return;
    initMsg91CustomWidget({
      widgetId: msg91WidgetId,
      tokenAuth: msg91TokenAuth,
      captchaRenderId: 'msg91-captcha',
    }).catch(() => {
      // Errors are surfaced if user triggers OTP send before script is ready.
    });
  }, [msg91TokenAuth, msg91WidgetId, useMsg91Custom]);

  useEffect(() => {
    if (resendTimer <= 0) return;
    const id = setInterval(() => {
      setResendTimer((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [resendTimer]);

  const startOAuth = (provider: OAuthProvider) => {
    setError('');
    setOauthLoading(provider);
    const params = new URLSearchParams({
      redirect_uri: `${window.location.origin}/auth/callback`,
      returnTo: returnUrl,
    });
    window.location.href = `${API_BASE_URL}/api/v1/auth/oauth/${provider}?${params.toString()}`;
  };

  const handleModeSwitch = () => {
    setMode((current) => (current === 'login' ? 'signup' : 'login'));
    setStep('phone');
    setOtp('');
    setError('');
  };

  const sendOtp = async () => {
    // Guard against double submits (Enter key + button click) racing each
    // other: two sends would create two codes and the one shown to the user
    // may not be the one the backend treats as latest.
    if (loading) return;
    setError('');
    const normalized = formatE164(country.dial, phone);
    if (!/^\+[1-9]\d{6,14}$/.test(normalized)) {
      setError('Enter a valid mobile number.');
      return;
    }

    setLoading(true);
    try {
      if (useMsg91Custom) {
        await initMsg91CustomWidget({
          widgetId: msg91WidgetId,
          tokenAuth: msg91TokenAuth,
          captchaRenderId: 'msg91-captcha',
        });
        const identifierNoPlus = normalized.replace(/\D/g, '');
        await new Promise<void>((resolve, reject) => {
          if (typeof window.sendOtp !== 'function') {
            reject(new Error('MSG91 OTP widget is not ready yet.'));
            return;
          }
          window.sendOtp(
            identifierNoPlus,
            () => resolve(),
            (err: any) =>
              reject(
                new Error(
                  err?.message || 'Could not send the code. Please try again.',
                ),
              ),
          );
        });
        const widgetData = window.getWidgetData?.();
        const detectedLen = Number(
          widgetData?.otpLength || widgetData?.otp_length || 4,
        );
        if (detectedLen >= 4 && detectedLen <= 8) {
          setOtpLength(detectedLen);
        }
        setPhone(normalized);
        setOtp('');
        setStep('otp');
        setResendTimer(30);
      } else {
        const response = await api.post<{ expiresIn: number; otp?: string }>(
          '/api/v1/auth/otp/send',
          {
            phone: normalized,
            mode,
          },
        );
        if (response.success) {
          setOtpLength(6);
          setPhone(normalized);
          setStep('otp');
          setResendTimer(30);
          if (response.data?.otp) setDevOtp(response.data.otp);
        }
      }
    } catch (err: any) {
      setError(
        err?.message ||
          err?.error?.message ||
          'Could not send the code. Please try again.',
      );
    } finally {
      setLoading(false);
    }
  };

  const resendOtp = async () => {
    if (loading || resendTimer > 0) return;
    if (!useMsg91Custom) {
      await sendOtp();
      return;
    }
    setError('');
    setLoading(true);
    try {
      await new Promise<void>((resolve, reject) => {
        if (typeof window.retryOtp !== 'function') {
          reject(new Error('MSG91 OTP widget is not ready yet.'));
          return;
        }
        window.retryOtp(
          null,
          () => resolve(),
          (err: any) =>
            reject(
              new Error(
                err?.message || 'Could not resend OTP. Please try again.',
              ),
            ),
        );
      });
      setOtp('');
      setResendTimer(30);
    } catch (err: any) {
      setError(err?.message || 'Could not resend OTP. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const verifyOtp = async () => {
    if (loading) return;
    setError('');
    const cleanOtp = otp.replace(/\D/g, '');
    if (cleanOtp.length !== otpLength) {
      setError(`Enter the ${otpLength}-digit code.`);
      return;
    }

    setLoading(true);
    try {
      if (useMsg91Custom) {
        const msg91Data = await new Promise<any>((resolve, reject) => {
          if (typeof window.verifyOtp !== 'function') {
            reject(new Error('MSG91 OTP widget is not ready yet.'));
            return;
          }
          window.verifyOtp(
            cleanOtp,
            (data: any) => resolve(data),
            (err: any) =>
              reject(
                new Error(
                  err?.message ||
                    'Invalid or expired OTP. Please check the code or resend.',
                ),
              ),
          );
        });

        const accessToken =
          typeof msg91Data === 'string'
            ? msg91Data
            : msg91Data?.message || msg91Data?.accessToken || msg91Data?.token;

        if (!accessToken) {
          setError('Verification succeeded without an access token.');
          return;
        }

        const response = await api.post<any>('/api/v1/auth/otp/msg91/verify', {
          accessToken,
          phone,
        });

        if (response.success && response.data) {
          const { isNewUser, user, tokens } = response.data;
          justAuthenticated.current = true;
          setAuth(user, tokens);
          router.push(isNewUser ? '/profile/complete' : returnUrl);
        }
      } else {
        const response = await api.post<any>('/api/v1/auth/otp/verify', {
          phone,
          otp: cleanOtp,
        });

        if (response.success && response.data) {
          const { isNewUser, user, tokens } = response.data;
          justAuthenticated.current = true;
          setAuth(user, tokens);
          router.push(isNewUser ? '/profile/complete' : returnUrl);
        }
      }
    } catch (err: any) {
      setError(
        err?.message || err?.error?.message || 'Invalid or expired code.',
      );
    } finally {
      setLoading(false);
    }
  };

  const submitPasswordAuth = async () => {
    if (loading) return;
    setError('');

    if (isLogin) {
      if (!identifier.trim() || !password) {
        setError('Enter your mobile number or email and password.');
        return;
      }
      setLoading(true);
      try {
        const response = await api.post<any>('/api/v1/auth/password/login', {
          identifier: identifier.trim(),
          password,
        });
        if (response.success && response.data) {
          justAuthenticated.current = true;
          setAuth(response.data.user, response.data.tokens);
          router.push(returnUrl);
        }
      } catch (err: any) {
        setError(
          err?.error?.message || 'Invalid mobile number/email or password.',
        );
      } finally {
        setLoading(false);
      }
      return;
    }

    const trimmedName = firstName.trim();
    const trimmedEmail = email.trim();
    const hasPhone = phone.replace(/\D/g, '').length >= 7;
    const normalized = hasPhone ? formatE164(country.dial, phone) : undefined;

    if (trimmedName.length < 2) {
      setError('First name must be at least 2 characters.');
      return;
    }
    if (normalized && !/^\+[1-9]\d{6,14}$/.test(normalized)) {
      setError('Enter a valid mobile number, e.g. +91 98765 43210.');
      return;
    }
    if (!normalized && !trimmedEmail) {
      setError('Provide at least a mobile number or email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setLoading(true);
    try {
      const response = await api.post<any>('/api/v1/auth/password/signup', {
        firstName: trimmedName,
        lastName: lastName.trim() || undefined,
        phone: normalized,
        email: trimmedEmail || undefined,
        password,
      });
      if (response.success && response.data) {
        justAuthenticated.current = true;
        setAuth(response.data.user, response.data.tokens);
        router.push(returnUrl);
      }
    } catch (err: any) {
      setError(
        err?.error?.message || 'Could not create account. Please try again.',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="mx-auto grid w-full max-w-6xl grid-cols-1 items-center gap-6 px-4 pb-10 pt-3 sm:gap-10 sm:px-8 sm:py-10 lg:grid-cols-2 lg:gap-16 lg:py-12">
      <section className="flex flex-col gap-4 sm:gap-8">
        <img
          alt="Friendly Indian homeowner meeting verified local service professionals outside a Bengaluru apartment."
          src="/assets/generated/344d55cd-4d24-4a7e-a1bb-39e37681af07.jpg"
          className="h-36 w-full max-w-lg rounded-xl object-cover sm:mb-2 sm:h-56 lg:h-64"
        />
        <div className="flex flex-col gap-2 sm:gap-4">
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl lg:text-4xl">
            {isLogin
              ? 'Trusted help, right at home.'
              : 'A better way to get things done.'}
          </h1>
          <p className="text-sm text-muted-foreground sm:text-lg">
            {isLogin
              ? 'Book verified local professionals with confidence, from first message to finished job.'
              : 'Join MistriPe to find dependable help nearby, or grow your service business with verified customers.'}
          </p>
        </div>
        <div className="hidden flex-col gap-5 sm:flex">
          {[
            { icon: ShieldCheck, text: 'Identity-verified professionals' },
            {
              icon: BadgeIndianRupee,
              text: 'Clear pricing before work begins',
            },
            { icon: LockKeyhole, text: 'Your phone number stays private' },
          ].map((item) => (
            <div key={item.text} className="flex items-center gap-4">
              <div className="rounded-lg bg-muted p-3">
                <item.icon className="h-5 w-5 text-primary" />
              </div>
              <p className="font-medium">{item.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="flex flex-col items-center gap-4 sm:gap-6">
        <Card className="w-full max-w-lg overflow-visible rounded-xl border shadow-sm">
          <CardContent className="flex flex-col gap-5 p-5 sm:gap-6 sm:p-8">
            <div className="flex flex-col gap-2">
              <CardTitle className="text-2xl">
                {step === 'phone'
                  ? isLogin
                    ? 'Welcome back'
                    : 'Create your account'
                  : 'Verify your number'}
              </CardTitle>
              <CardDescription>
                {step === 'phone'
                  ? isLogin
                    ? 'Sign in to your MistriPe account.'
                    : 'Start with your mobile number. We’ll verify it with a one-time code.'
                  : `Enter the ${otpLength}-digit code sent to ${phone}.`}
              </CardDescription>
            </div>

            {step === 'phone' ? (
              <div className="flex flex-col gap-5">
                <div className="grid grid-cols-2 rounded-lg bg-muted p-1">
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMethod('otp');
                      setError('');
                    }}
                    className={`rounded-md py-2 text-sm font-medium transition ${
                      authMethod === 'otp'
                        ? 'bg-background text-foreground shadow-sm'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    OTP
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMethod('password');
                      setError('');
                    }}
                    className={`rounded-md py-2 text-sm font-medium transition ${
                      authMethod === 'password'
                        ? 'bg-background text-foreground shadow-sm'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    Password
                  </button>
                </div>

                {(providers?.google || providers?.facebook) && (
                  <div className="flex flex-col gap-3">
                    {providers?.google && (
                      <Button
                        type="button"
                        variant="outline"
                        className="h-11 w-full gap-2.5 font-medium"
                        onClick={() => startOAuth('google')}
                        disabled={loading || oauthLoading !== null}
                      >
                        {oauthLoading === 'google' ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <GoogleIcon className="h-4 w-4" />
                        )}
                        Continue with Google
                      </Button>
                    )}
                    {providers?.facebook && (
                      <Button
                        type="button"
                        variant="outline"
                        className="h-11 w-full gap-2.5 font-medium"
                        onClick={() => startOAuth('facebook')}
                        disabled={loading || oauthLoading !== null}
                      >
                        {oauthLoading === 'facebook' ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <FacebookIcon className="h-4 w-4" />
                        )}
                        Continue with Facebook
                      </Button>
                    )}

                    <div className="relative py-1 text-center">
                      <span className="absolute inset-x-0 top-1/2 h-px bg-border" />
                      <span className="relative bg-card px-2 text-xs text-muted-foreground">
                        or continue with mobile number
                      </span>
                    </div>
                  </div>
                )}

                {authMethod === 'otp' ? (
                  <>
                    <Field>
                      <FieldLabel htmlFor="phone">Mobile number</FieldLabel>
                      <div className="flex items-center gap-2">
                        <CountryCodeSelect
                          value={country}
                          onChange={setCountry}
                          disabled={loading}
                        />
                        <Input
                          id="phone"
                          type="tel"
                          value={phone}
                          onChange={(event) =>
                            setPhone(event.target.value.replace(/\D/g, ''))
                          }
                          onKeyDown={(event) =>
                            event.key === 'Enter' && sendOtp()
                          }
                          placeholder="98765 43210"
                          className="h-11 flex-1"
                          autoComplete="tel-national"
                        />
                      </div>
                      <FieldDescription>
                        We’ll send a one-time code to verify it’s you.
                      </FieldDescription>
                    </Field>

                    {error && <Alert variant="destructive">{error}</Alert>}

                    <Button
                      className="h-11 w-full font-semibold"
                      onClick={sendOtp}
                      disabled={loading}
                    >
                      {loading ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        'Continue with OTP'
                      )}
                    </Button>
                    <div id="msg91-captcha" />

                    <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
                      <LockKeyhole className="h-4 w-4" />
                      Password-free and secure.
                    </div>
                  </>
                ) : (
                  <div className="flex flex-col gap-4">
                    {!isLogin && (
                      <div className="grid grid-cols-2 gap-3">
                        <Field>
                          <FieldLabel htmlFor="firstName">
                            First name
                          </FieldLabel>
                          <Input
                            id="firstName"
                            value={firstName}
                            onChange={(event) =>
                              setFirstName(event.target.value)
                            }
                            placeholder="Aarav"
                            className="h-11"
                            autoComplete="given-name"
                          />
                        </Field>
                        <Field>
                          <FieldLabel htmlFor="lastName">Last name</FieldLabel>
                          <Input
                            id="lastName"
                            value={lastName}
                            onChange={(event) =>
                              setLastName(event.target.value)
                            }
                            placeholder="Sharma"
                            className="h-11"
                            autoComplete="family-name"
                          />
                        </Field>
                      </div>
                    )}

                    {isLogin ? (
                      <Field>
                        <FieldLabel htmlFor="identifier">
                          Mobile number or Email
                        </FieldLabel>
                        <Input
                          id="identifier"
                          value={identifier}
                          onChange={(event) =>
                            setIdentifier(event.target.value)
                          }
                          onKeyDown={(event) =>
                            event.key === 'Enter' && submitPasswordAuth()
                          }
                          placeholder="+91 98765 43210 or you@example.com"
                          className="h-11"
                          autoComplete="username"
                        />
                      </Field>
                    ) : (
                      <>
                        <Field>
                          <FieldLabel htmlFor="signupPhone">
                            Mobile number
                          </FieldLabel>
                          <div className="flex items-center gap-2">
                            <CountryCodeSelect
                              value={country}
                              onChange={setCountry}
                              disabled={loading}
                            />
                            <Input
                              id="signupPhone"
                              type="tel"
                              value={phone}
                              onChange={(event) =>
                                setPhone(event.target.value.replace(/\D/g, ''))
                              }
                              placeholder="98765 43210"
                              className="h-11 flex-1"
                              autoComplete="tel-national"
                            />
                          </div>
                        </Field>
                        <Field>
                          <FieldLabel htmlFor="signupEmail">
                            Email (optional if mobile entered)
                          </FieldLabel>
                          <Input
                            id="signupEmail"
                            type="email"
                            value={email}
                            onChange={(event) => setEmail(event.target.value)}
                            placeholder="you@example.com"
                            className="h-11"
                            autoComplete="email"
                          />
                        </Field>
                      </>
                    )}

                    <Field>
                      <FieldLabel htmlFor="password">Password</FieldLabel>
                      <Input
                        id="password"
                        type="password"
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                        onKeyDown={(event) =>
                          event.key === 'Enter' && submitPasswordAuth()
                        }
                        placeholder={
                          isLogin
                            ? 'Enter your password'
                            : 'At least 6 characters'
                        }
                        className="h-11"
                        autoComplete={
                          isLogin ? 'current-password' : 'new-password'
                        }
                      />
                    </Field>

                    {error && <Alert variant="destructive">{error}</Alert>}

                    <Button
                      className="h-11 w-full font-semibold"
                      onClick={submitPasswordAuth}
                      disabled={loading}
                    >
                      {loading ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : isLogin ? (
                        'Sign in with Password'
                      ) : (
                        'Create Account'
                      )}
                    </Button>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex flex-col gap-5">
                <Field>
                  <FieldLabel htmlFor="otp">One-time password</FieldLabel>
                  <Input
                    id="otp"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={otpLength}
                    value={otp}
                    onChange={(event) => setOtp(event.target.value)}
                    onKeyDown={(event) => event.key === 'Enter' && verifyOtp()}
                    placeholder={otpLength === 4 ? '1234' : '246810'}
                    className="h-11 text-center text-lg tracking-[0.4em]"
                  />
                  <FieldDescription>
                    {devOtp ? (
                      <span>
                        Development code:{' '}
                        <span className="font-mono font-semibold text-primary">
                          {devOtp}
                        </span>
                      </span>
                    ) : (
                      'Enter the code from your SMS.'
                    )}
                  </FieldDescription>
                </Field>

                {error && <Alert variant="destructive">{error}</Alert>}

                <Button
                  className="h-11 w-full font-semibold"
                  onClick={verifyOtp}
                  disabled={loading}
                >
                  {loading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : isLogin ? (
                    'Verify and sign in'
                  ) : (
                    'Verify and create account'
                  )}
                </Button>
                <Button
                  variant="link"
                  className="self-start px-0"
                  onClick={resendOtp}
                  disabled={loading || resendTimer > 0}
                >
                  {resendTimer > 0
                    ? `Resend code in ${resendTimer}s`
                    : 'Resend code'}
                </Button>
                <Button
                  variant="ghost"
                  className="w-full"
                  onClick={() => {
                    setStep('phone');
                    setOtp('');
                    setError('');
                  }}
                >
                  Change number
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        <button
          type="button"
          className="text-sm font-medium text-primary hover:underline"
          onClick={handleModeSwitch}
        >
          {isLogin
            ? 'New here? Create an account'
            : 'Already have an account? Sign in'}
        </button>
      </section>
    </main>
  );
}

export default function AuthPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[50vh] items-center justify-center">
          <Loader2 className="h-7 w-7 animate-spin text-primary" />
        </div>
      }
    >
      <AuthPageInner />
    </Suspense>
  );
}
