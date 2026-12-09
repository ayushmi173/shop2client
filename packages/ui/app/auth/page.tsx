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
import { FacebookIcon, GoogleIcon } from '@/components/design/social-icons';
import { useAuthStore } from '@/stores/auth';

type Step = 'phone' | 'otp';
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
  const { setAuth, isAuthenticated } = useAuthStore();

  const [mode, setMode] = useState<'login' | 'signup'>(
    searchParams.get('mode') === 'signup' ? 'signup' : 'login',
  );
  const [step, setStep] = useState<Step>('phone');
  const [phone, setPhone] = useState(() => phoneFieldValue(searchParams.get('phone')));
  const [otp, setOtp] = useState('');
  const [devOtp, setDevOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [providers, setProviders] = useState<Record<OAuthProvider, boolean> | null>(null);
  const [oauthLoading, setOauthLoading] = useState<OAuthProvider | null>(null);
  // Set when this page itself signs the user in. The redirect effect below
  // must then stand down, otherwise it races the post-verification redirect
  // (e.g. a brand-new user would land on "/" instead of "/profile/complete",
  // leaving their profile uncreated).
  const justAuthenticated = useRef(false);

  const isLogin = mode === 'login';
  const rawReturn = searchParams.get('return') || '/';
  // Only allow internal paths after sign-in (prevents open redirects).
  const returnUrl =
    rawReturn.startsWith('/') && !rawReturn.startsWith('//') && !rawReturn.includes('\\')
      ? rawReturn
      : '/';

  useEffect(() => {
    if (isAuthenticated && !justAuthenticated.current) {
      router.replace(returnUrl);
    }
  }, [isAuthenticated, returnUrl, router]);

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
    return () => {
      cancelled = true;
    };
  }, []);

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
    const normalized = normalizePhone(phone);
    if (!/^\+[1-9]\d{6,14}$/.test(normalized)) {
      setError('Enter a valid mobile number, e.g. +91 98765 43210.');
      return;
    }

    setLoading(true);
    try {
      const response = await api.post<{ expiresIn: number; otp?: string }>('/api/v1/auth/otp/send', {
        phone: normalized,
      });
      if (response.success) {
        setPhone(normalized);
        setStep('otp');
        if (response.data?.otp) setDevOtp(response.data.otp);
      }
    } catch (err: any) {
      setError(err?.error?.message || 'Could not send the code. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const verifyOtp = async () => {
    if (loading) return;
    setError('');
    if (otp.replace(/\D/g, '').length !== 6) {
      setError('Enter the 6-digit code.');
      return;
    }

    setLoading(true);
    try {
      const response = await api.post<any>('/api/v1/auth/otp/verify', {
        phone,
        otp: otp.replace(/\D/g, ''),
      });

      if (response.success && response.data) {
        const { isNewUser, user, tokens } = response.data;
        if (isLogin && isNewUser) {
          setError('No account found with this number. Create an account instead.');
          return;
        }
        if (!isLogin && !isNewUser) {
          setError('An account already exists with this number. Sign in instead.');
          return;
        }

        justAuthenticated.current = true;
        setAuth(user, tokens);
        if (!isLogin && isNewUser) {
          router.push('/profile/complete');
        } else {
          router.push(returnUrl);
        }
      }
    } catch (err: any) {
      setError(err?.error?.message || 'Invalid or expired code.');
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
            {isLogin ? 'Trusted help, right at home.' : 'A better way to get things done.'}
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
            { icon: BadgeIndianRupee, text: 'Clear pricing before work begins' },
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
        <Card className="w-full max-w-lg rounded-xl border shadow-sm">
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
                  : `Enter the 6-digit code sent to ${phone}.`}
              </CardDescription>
            </div>

            {step === 'phone' ? (
              <div className="flex flex-col gap-5">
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
                    {!providers?.google && (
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
                    {!providers?.facebook && (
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

                <Field>
                  <FieldLabel htmlFor="phone">Mobile number</FieldLabel>
                  <Input
                    id="phone"
                    type="tel"
                    value={phone}
                    onChange={(event) => setPhone(event.target.value)}
                    onKeyDown={(event) => event.key === 'Enter' && sendOtp()}
                    placeholder="+91 98765 43210"
                    className="h-11"
                    autoComplete="tel"
                  />
                  <FieldDescription>
                    We’ll send a one-time code to verify it’s you.
                  </FieldDescription>
                </Field>

                {error && <Alert variant="destructive">{error}</Alert>}

                <Button className="h-11 w-full font-semibold" onClick={sendOtp} disabled={loading}>
                  {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Continue with OTP'}
                </Button>

                <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
                  <LockKeyhole className="h-4 w-4" />
                  Password-free and secure.
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-5">
                <Field>
                  <FieldLabel htmlFor="otp">One-time password</FieldLabel>
                  <Input
                    id="otp"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    value={otp}
                    onChange={(event) => setOtp(event.target.value)}
                    onKeyDown={(event) => event.key === 'Enter' && verifyOtp()}
                    placeholder="246810"
                    className="h-11 text-center text-lg tracking-[0.4em]"
                  />
                  <FieldDescription>
                    {devOtp ? (
                      <span>
                        Development code:{' '}
                        <span className="font-mono font-semibold text-primary">{devOtp}</span>
                      </span>
                    ) : (
                      'Enter the code from your SMS.'
                    )}
                  </FieldDescription>
                </Field>

                {error && <Alert variant="destructive">{error}</Alert>}

                <Button className="h-11 w-full font-semibold" onClick={verifyOtp} disabled={loading}>
                  {loading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : isLogin ? (
                    'Verify and sign in'
                  ) : (
                    'Verify and create account'
                  )}
                </Button>
                <Button variant="link" className="self-start px-0" onClick={sendOtp} disabled={loading}>
                  Resend code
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
          {isLogin ? 'New here? Create an account' : 'Already have an account? Sign in'}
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
