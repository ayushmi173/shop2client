'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { AlertTriangle, Loader2 } from 'lucide-react';
import { Alert, Button, Card, CardContent } from '@/components/design/ui';
import { api } from '@/lib/api';
import { useAuthStore } from '@/stores/auth';
import type { AuthResponse } from '@/types';

type ExchangeResponse = AuthResponse & { returnTo?: string };

function OAuthCallbackInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const setAuth = useAuthStore((state) => state.setAuth);
  const [error, setError] = useState('');
  const started = useRef(false);

  const code = searchParams.get('code');
  const oauthError = searchParams.get('error');
  const provider = searchParams.get('provider');

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    if (oauthError) {
      const message =
        oauthError === 'access_denied'
          ? 'Sign-in was cancelled. You can try again whenever you are ready.'
          : oauthError === 'provider_not_configured'
          ? `${
              provider === 'facebook' ? 'Facebook' : 'Google'
            } sign-in is not configured yet. Please use your mobile number for now.`
          : 'We could not complete that sign-in. Please try again.';
      setError(message);
      return;
    }

    if (!code) {
      setError('This sign-in link is missing its code. Please start again.');
      return;
    }

    (async () => {
      try {
        const response = await api.post<ExchangeResponse>(
          '/api/v1/auth/oauth/exchange',
          { code },
        );

        if (!response.success || !response.data) {
          throw new Error('Sign-in failed');
        }

        const { user, tokens, isNewUser, returnTo } = response.data;
        setAuth(user, tokens);
        const target =
          returnTo && returnTo.startsWith('/') && !returnTo.startsWith('//')
            ? returnTo
            : '/';
        router.replace(isNewUser ? '/profile/complete' : target);
      } catch (err: any) {
        setError(
          err?.error?.message ||
            'That sign-in link has expired. Please start again.',
        );
      }
    })();
  }, [code, oauthError, provider, router, setAuth]);

  return (
    <main className="flex min-h-[60vh] items-center justify-center px-4 py-10">
      <Card className="w-full max-w-md rounded-xl border shadow-sm">
        <CardContent className="flex flex-col items-center gap-4 p-8 text-center">
          {error ? (
            <>
              <div className="flex size-12 items-center justify-center rounded-xl bg-destructive/10">
                <AlertTriangle className="size-6 text-destructive" />
              </div>
              <div className="flex flex-col gap-1">
                <h1 className="text-xl font-semibold tracking-tight">
                  Could not sign you in
                </h1>
                <p className="text-sm text-muted-foreground">{error}</p>
              </div>
              <Alert variant="destructive" className="text-left">
                If this keeps happening, use the mobile number option instead.
              </Alert>
              <div className="flex w-full flex-col gap-2">
                <Button asChild className="h-11 w-full">
                  <Link href="/auth">Back to sign in</Link>
                </Button>
                <Button asChild variant="outline" className="h-11 w-full">
                  <Link href="/support">Contact support</Link>
                </Button>
              </div>
            </>
          ) : (
            <>
              <div className="flex size-12 items-center justify-center rounded-xl bg-primary/10">
                <Loader2 className="size-6 animate-spin text-primary" />
              </div>
              <div className="flex flex-col gap-1">
                <h1 className="text-xl font-semibold tracking-tight">
                  Signing you in
                </h1>
                <p className="text-sm text-muted-foreground">
                  Just a moment while we finish connecting your account.
                </p>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </main>
  );
}

export default function OAuthCallbackPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[50vh] items-center justify-center">
          <Loader2 className="h-7 w-7 animate-spin text-primary" />
        </div>
      }
    >
      <OAuthCallbackInner />
    </Suspense>
  );
}
