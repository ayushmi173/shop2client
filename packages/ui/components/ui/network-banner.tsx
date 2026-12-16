'use client';

import { useEffect, useState } from 'react';
import { WifiOff, Wifi } from 'lucide-react';

/**
 * Displays a non-intrusive banner when the browser goes offline and briefly
 * confirms when connectivity returns.
 */
export function NetworkBanner() {
  const [offline, setOffline] = useState(false);
  const [reconnected, setReconnected] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    setOffline(!navigator.onLine);

    let timer: ReturnType<typeof setTimeout> | null = null;

    const handleOffline = () => {
      if (timer) clearTimeout(timer);
      setReconnected(false);
      setOffline(true);
    };

    const handleOnline = () => {
      setOffline(false);
      setReconnected(true);
      timer = setTimeout(() => setReconnected(false), 3000);
    };

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    return () => {
      if (timer) clearTimeout(timer);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, []);

  if (!offline && !reconnected) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium ${
        offline
          ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
          : 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300'
      }`}
    >
      {offline ? (
        <>
          <WifiOff className="h-3.5 w-3.5" />
          <span>
            You’re offline. Some features may be unavailable until you
            reconnect.
          </span>
        </>
      ) : (
        <>
          <Wifi className="h-3.5 w-3.5" />
          <span>Back online</span>
        </>
      )}
    </div>
  );
}
