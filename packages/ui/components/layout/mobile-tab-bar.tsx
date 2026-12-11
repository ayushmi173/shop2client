'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { CalendarDays, Heart, Search, UserRound } from 'lucide-react';
import { cn } from '@/lib/utils';

const TABS = [
  { href: '/workers', label: 'Discover', icon: Search },
  { href: '/requests', label: 'Bookings', icon: CalendarDays },
  { href: '/favorites', label: 'Saved', icon: Heart },
  { href: '/profile', label: 'Profile', icon: UserRound },
];

/** App-style bottom navigation for phones, as in the mobile Discover screen. */
export function MobileTabBar({ className }: { className?: string }) {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Primary"
      className={cn(
        'fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-border bg-background/95 px-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 backdrop-blur',
        className,
      )}
    >
      {TABS.map((tab) => {
        const active =
          pathname === tab.href || pathname.startsWith(`${tab.href}/`);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'flex h-14 flex-col items-center justify-center gap-1 rounded-lg text-xs font-medium transition-colors',
              active ? 'text-primary' : 'text-muted-foreground hover:bg-muted',
            )}
          >
            <tab.icon className="size-5" />
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
