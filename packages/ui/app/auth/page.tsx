'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Phone, ArrowRight, Loader2, ArrowLeft, Shield, CheckCircle, User, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Logo } from '@/components/ui/logo';
import { api } from '@/lib/api';
import { useAuthStore } from '@/stores/auth';

const phoneSchema = z.object({
  phone: z.string().regex(/^\+[1-9]\d{6,14}$/, 'Enter valid phone with country code (e.g., +919876543210)'),
});

const otpSchema = z.object({
  otp: z.string().length(6, 'OTP must be 6 digits'),
});

type PhoneFormData = z.infer<typeof phoneSchema>;
type OtpFormData = z.infer<typeof otpSchema>;

type AuthMode = 'login' | 'signup';

const features = [
  { icon: Shield, text: 'Secure OTP verification' },
  { icon: CheckCircle, text: 'No password required' },
  { icon: Phone, text: 'Login with phone number' },
];

export default function AuthPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { setAuth } = useAuthStore();

  const [mode, setMode] = useState<AuthMode>('login');
  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [phone, setPhone] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [devOtp, setDevOtp] = useState('');
  const [otp, setOtp] = useState<string[]>(new Array(6).fill(''));
  const [focusedIndex, setFocusedIndex] = useState(0);

  const isLogin = mode === 'login';

  const phoneForm = useForm<PhoneFormData>({
    resolver: zodResolver(phoneSchema),
    defaultValues: { phone: '+91' },
  });

  const otpForm = useForm<OtpFormData>({
    resolver: zodResolver(otpSchema),
    defaultValues: { otp: '' },
  });

  const handleSendOtp = async (data: PhoneFormData) => {
    setIsLoading(true);
    setError('');

    try {
      const response = await api.post<{ expiresIn: number; otp?: string }>(
        '/api/v1/auth/otp/send',
        { phone: data.phone },
      );

      if (response.success) {
        setPhone(data.phone);
        setStep('otp');
        // In dev mode, OTP is returned
        if (response.data?.otp) {
          setDevOtp(response.data.otp);
        }
      }
    } catch (err: any) {
      setError(err.error?.message || 'Failed to send OTP');
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyOtp = async (data: OtpFormData) => {
    setIsLoading(true);
    setError('');

    try {
      const response = await api.post<any>('/api/v1/auth/otp/verify', {
        phone,
        otp: data.otp,
      });

      if (response.success && response.data) {
        const { isNewUser } = response.data;

        // Login mode: user must already exist
        if (isLogin && isNewUser) {
          setError('No account found with this phone number. Please sign up instead.');
          setIsLoading(false);
          return;
        }

        // Signup mode: user must not already exist
        if (!isLogin && !isNewUser) {
          setError('An account already exists with this phone number. Please log in instead.');
          setIsLoading(false);
          return;
        }

        setAuth(response.data.user, response.data.tokens);

        // Redirect based on flow
        if (!isLogin && isNewUser) {
          // New user signed up — complete profile
          router.push('/profile/complete');
        } else {
          const returnUrl = searchParams.get('return') || '/';
          router.push(returnUrl);
        }
      }
    } catch (err: any) {
      setError(err.error?.message || 'Invalid OTP');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSwitchMode = () => {
    setMode((prev) => (prev === 'login' ? 'signup' : 'login'));
    setStep('phone');
    setError('');
    setDevOtp('');
    setPhone('');
  };

  const handleOtpChange = (value: string, index: number) => {
    const newOtp = [...otp];
    newOtp[index] = value;
    setOtp(newOtp);
    if (value && index < 5) {
      setFocusedIndex(index + 1);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent, index: number) => {
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      setFocusedIndex(index - 1);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex">
      {/* Left Side - Branding */}
      <div className="hidden lg:flex lg:w-1/2 gradient-hero relative overflow-hidden">
        <div className="absolute inset-0 bg-[url('/grid.svg')] opacity-10" />
        <div className="absolute top-0 right-0 w-96 h-96 bg-white/10 rounded-full -translate-y-1/2 translate-x-1/2" />
        <div className="absolute bottom-0 left-0 w-64 h-64 bg-white/10 rounded-full translate-y-1/2 -translate-x-1/2" />
        
        <div className="relative z-10 flex flex-col justify-center p-12 text-white">
          <Logo variant="white" size="lg" className="mb-8" />
          
          <h1 className="text-4xl font-bold mb-4">
            Welcome to LocalConnect
          </h1>
          <p className="text-xl text-white/80 mb-8 max-w-md">
            Connect with trusted local service professionals in your neighborhood.
          </p>

          <div className="space-y-4">
            {features.map((feature, index) => (
              <div key={index} className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center">
                  <feature.icon className="w-5 h-5" />
                </div>
                <span className="text-lg">{feature.text}</span>
              </div>
            ))}
          </div>

          <div className="mt-12 flex items-center gap-4">
            <div className="flex -space-x-3">
              {['A', 'B', 'C', 'D'].map((letter, i) => (
                <div
                  key={letter}
                  className="w-10 h-10 rounded-full bg-white/20 ring-2 ring-white/40 flex items-center justify-center font-semibold"
                  style={{ zIndex: 4 - i }}
                >
                  {letter}
                </div>
              ))}
            </div>
            <div>
              <p className="font-semibold">10,000+ Users</p>
              <p className="text-sm text-white/70">Trust LocalConnect</p>
            </div>
          </div>
        </div>
      </div>

      {/* Right Side - Auth Form */}
      <div className="flex-1 flex items-center justify-center p-6 bg-gradient-to-br from-gray-50 via-indigo-50 to-white">
        <div className="w-full max-w-md">
          {/* Mobile Logo */}
          <div className="lg:hidden text-center mb-8">
            <div className="w-12 h-12 bg-gradient-to-br from-primary to-purple-600 rounded-2xl flex items-center justify-center mx-auto shadow-lg shadow-primary/30">
              <Phone className="w-6 h-6 text-white" />
            </div>
          </div>

          <Card className="border shadow-xl overflow-hidden">
            {/* Accent header strip */}
            <div className={`h-3 bg-gradient-to-r ${isLogin ? 'from-primary to-indigo-600' : 'from-pink-500 to-rose-600'}`} />
            <CardHeader className="text-center pb-6">
              {/* Icon */}
              <div className={`w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4 ${
                isLogin
                  ? 'bg-gradient-to-br from-primary to-indigo-600 shadow-lg shadow-primary/30'
                  : 'bg-gradient-to-br from-pink-500 to-rose-600 shadow-lg shadow-pink-500/30'
              }`}>
                {isLogin ? (
                  <Phone className="w-8 h-8 text-white" />
                ) : (
                  <User className="w-8 h-8 text-white" />
                )}
              </div>

              {/* Mode Toggle - Segmented Control */}
              <div className="inline-flex items-center justify-center p-1 bg-gray-100 rounded-xl mb-4">
                <Button
                  variant="ghost"
                  size="sm"
                  className={`rounded-lg px-6 py-2 transition-all ${
                    isLogin
                      ? 'bg-white text-primary shadow-sm'
                      : 'text-gray-600 hover:text-primary'
                  }`}
                  onClick={() => setMode('login')}
                >
                  Log In
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className={`rounded-lg px-6 py-2 transition-all ${
                    !isLogin
                      ? 'bg-white text-pink-600 shadow-sm'
                      : 'text-gray-600 hover:text-pink-600'
                  }`}
                  onClick={() => setMode('signup')}
                >
                  Sign Up
                </Button>
              </div>

              <CardTitle className="text-3xl font-bold tracking-tight">
                {step === 'phone'
                  ? isLogin
                    ? 'Welcome Back'
                    : 'Create Account'
                  : 'Verify Phone'}
              </CardTitle>
              <CardDescription className="text-lg text-gray-600">
                {step === 'phone'
                  ? isLogin
                    ? 'Enter your phone number to log in'
                    : 'Join LocalConnect with your phone number'
                  : `Enter the 6-digit code sent to ${phone}`}
              </CardDescription>
            </CardHeader>

            <CardContent className="pt-6">
              {step === 'phone' ? (
                <form onSubmit={phoneForm.handleSubmit(handleSendOtp)} className="space-y-5">
                  <div>
                    <label className="text-sm font-semibold text-gray-700 mb-2 block">
                      Phone Number
                    </label>
                    <div className="relative">
                      <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                      <Input
                        {...phoneForm.register('phone')}
                        placeholder="+91 98765 43210"
                        className="h-14 pl-11 text-lg border-2 border-gray-200 focus:border-primary focus:ring-1 focus:ring-primary"
                        disabled={isLoading}
                      />
                    </div>
                    {phoneForm.formState.errors.phone && (
                      <p className="text-sm text-destructive mt-1.5">
                        {phoneForm.formState.errors.phone.message}
                      </p>
                    )}
                  </div>

                  {error && (
                    <div className="bg-red-50 border border-red-100 rounded-xl p-4">
                      <div className="flex items-start gap-2">
                        <AlertCircle className="w-5 h-5 text-red-500 mt-0.5 shrink-0" />
                        <span className="text-sm text-red-700">{error}</span>
                      </div>
                    </div>
                  )}

                  <Button type="submit" size="lg" className="w-full h-14 font-semibold" disabled={isLoading}>
                    {isLoading ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                      <>
                        {isLogin ? 'Get OTP' : 'Send OTP'}
                        <ArrowRight className="w-5 h-5 ml-2" />
                      </>
                    )}
                  </Button>

                  <p className="text-xs text-center text-muted-foreground">
                    By continuing, you agree to our{' '}
                    <a href="/terms" className="text-primary hover:underline">
                      Terms of Service
                    </a>{' '}
                    and{' '}
                    <a href="/privacy" className="text-primary hover:underline">
                      Privacy Policy
                    </a>
                  </p>
                </form>
              ) : (
                <form onSubmit={otpForm.handleSubmit(handleVerifyOtp)} className="space-y-5">
                  <div>
                    <label className="text-sm font-medium text-gray-700 mb-1.5 block">
                      Verification Code
                    </label>
                    <Input
                      {...otpForm.register('otp')}
                      placeholder="000000"
                      className="h-14 text-2xl text-center tracking-[0.5em] font-mono"
                      maxLength={6}
                      disabled={isLoading}
                    />
                    {otpForm.formState.errors.otp && (
                      <p className="text-sm text-destructive mt-1.5 text-center">
                        {otpForm.formState.errors.otp.message}
                      </p>
                    )}
                  </div>

                  {devOtp && (
                    <div className="bg-primary/5 p-4 rounded-xl text-center">
                      <Badge variant="info" className="mb-2">Dev Mode</Badge>
                      <p className="text-sm text-muted-foreground">
                        Your OTP is: <span className="font-mono font-bold text-primary text-lg">{devOtp}</span>
                      </p>
                    </div>
                  )}

                  {error && (
                    <div className="bg-destructive/10 text-destructive text-sm p-3 rounded-xl text-center">
                      {error}
                    </div>
                  )}

                  <Button type="submit" size="lg" className="w-full" disabled={isLoading}>
                    {isLoading ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                      isLogin ? 'Log In' : 'Verify & Create Account'
                    )}
                  </Button>

                  <Button
                    type="button"
                    variant="ghost"
                    className="w-full"
                    onClick={() => {
                      setStep('phone');
                      setError('');
                      setDevOtp('');
                    }}
                    disabled={isLoading}
                  >
                    <ArrowLeft className="w-4 h-4 mr-2" />
                    Change Phone Number
                  </Button>

                  <p className="text-xs text-center text-muted-foreground">
                    Didn't receive the code?{' '}
                    <button
                      type="button"
                      className="text-primary hover:underline font-medium"
                      onClick={() => phoneForm.handleSubmit(handleSendOtp)()}
                      disabled={isLoading}
                    >
                      Resend OTP
                    </button>
                  </p>
                </form>
              )}
            </CardContent>
          </Card>

          {/* Bottom Text - Switch between login and signup */}
          <p className="text-center text-sm text-muted-foreground mt-6">
            {isLogin
              ? "Don't have an account? "
              : 'Already have an account? '}
            <span
              className="text-foreground font-medium cursor-pointer hover:underline"
              onClick={handleSwitchMode}
            >
              {isLogin ? 'Sign Up' : 'Log In'}
            </span>
          </p>
        </div>
      </div>
    </div>
  );
}
