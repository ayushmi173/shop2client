'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { NetworkBanner } from '@/components/ui/network-banner';
import { isProduction, reportEnvIssues } from '@/lib/env';

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 60 * 1000, // 1 minute
            refetchOnWindowFocus: false,
            retry: 1,
          },
        },
      }),
  );

  useEffect(() => {
    // Surface missing or malformed public env vars once, in development.
    reportEnvIssues();

    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
      return;
    }

    if (isProduction) {
      navigator.serviceWorker.register('/sw.js').catch(() => {
        // Ignore registration errors on unsupported contexts
      });
      return;
    }

    // A production build served from the same origin can leave a service
    // worker behind. Its cached chunks would then be served to `next dev`,
    // so pages keep running old code after a recompile (for example
    // /become-a-pro no longer prefilling the signed-in phone number). Remove
    // it and its caches while developing.
    navigator.serviceWorker
      .getRegistrations()
      .then((registrations) =>
        Promise.all(
          registrations.map((registration) => registration.unregister()),
        ),
      )
      .then(() =>
        typeof caches === 'undefined'
          ? []
          : caches
              .keys()
              .then((keys) =>
                Promise.all(
                  keys
                    .filter((key) => key.startsWith('mistripe-'))
                    .map((key) => caches.delete(key)),
                ),
              ),
      )
      .catch(() => {
        // Cleanup is best-effort and must never break the page.
      });
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <NetworkBanner />
      {children}
    </QueryClientProvider>
  );
}
