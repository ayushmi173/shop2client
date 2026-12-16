'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Sparkles } from 'lucide-react';
import { useAuthStore } from '@/stores/auth';

/** Screens that behave like an app on phones: the marketing footer is hidden there. */
const APP_ROUTES = [
  /^\/workers(\/|$)/,
  /^\/worker(\/|$)/,
  /^\/requests(\/|$)/,
  /^\/favorites(\/|$)/,
  /^\/profile(\/|$)/,
  /^\/notifications(\/|$)/,
  /^\/messages(\/|$)/,
  /^\/admin(\/|$)/,
  /^\/auth(\/|$)/,
];

/**
 * Marketing screens have dedicated phone layouts in the design (no footer),
 * and only show the full web footer from the desktop breakpoint up.
 */
const MARKETING_ROUTES = [
  /^\/$/,
  /^\/how-it-works\/?$/,
  /^\/become-a-pro\/?$/,
  /^\/support\/?$/,
  /^\/terms\/?$/,
  /^\/privacy\/?$/,
];

const groups = [
  {
    title: 'Discover',
    links: [
      { label: 'Find a professional', href: '/workers' },
      { label: 'How it works', href: '/how-it-works' },
      { label: 'Become a pro', href: '/become-a-pro' },
    ],
  },
  {
    title: 'Account',
    links: [
      { label: 'Sign in', href: '/auth' },
      { label: 'Create account', href: '/auth?mode=signup' },
      { label: 'My requests', href: '/requests' },
    ],
  },
  {
    title: 'Company',
    links: [
      { label: 'Support', href: '/support' },
      { label: 'Terms', href: '/terms' },
      { label: 'Privacy', href: '/privacy' },
    ],
  },
];

export function Footer() {
  const pathname = usePathname() ?? '';
  const user = useAuthStore((state) => state.user);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const hydrated = useAuthStore((state) => state.hydrated);
  // Logged-in users don't need Sign in / Create account links in the footer.
  const visibleGroups =
    hydrated && isAuthenticated
      ? groups
          .map((group) => ({
            ...group,
            links: group.links.filter((link) => !link.href.startsWith('/auth')),
          }))
          .filter((group) => group.links.length > 0)
      : groups;
  const isAppRoute = APP_ROUTES.some((route) => route.test(pathname));
  const isMarketingRoute = MARKETING_ROUTES.some((route) =>
    route.test(pathname),
  );

  if (user?.role === 'ADMIN') return null;

  return (
    <footer
      className={`mt-auto border-t border-border bg-background ${
        isAppRoute ? 'hidden sm:block' : ''
      } ${isMarketingRoute && pathname !== '/' ? 'hidden lg:block' : ''}`}
    >
      <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-8 md:grid md:grid-cols-[1.4fr_repeat(3,1fr)] md:gap-8 md:py-10">
        <div className="flex flex-col gap-3 border-b border-border pb-6 md:border-0 md:pb-0">
          <Link href="/" className="flex items-center gap-2 text-foreground">
            <Sparkles className="h-4 w-4 text-primary" />
            <span className="text-lg font-semibold tracking-tight">
              MistriPe
            </span>
          </Link>
          <p className="max-w-xs text-sm text-muted-foreground">
            Trusted help, right at home. Book verified local professionals with
            confidence.
          </p>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-x-6 gap-y-6 md:contents">
          {visibleGroups.map((group) => (
            <div key={group.title} className="flex flex-col gap-2">
              <h3 className="text-sm font-semibold">{group.title}</h3>
              {group.links.map((link) => (
                <Link
                  key={link.label}
                  href={link.href}
                  className="text-sm text-muted-foreground transition-colors hover:text-primary"
                >
                  {link.label}
                </Link>
              ))}
            </div>
          ))}
        </div>
      </div>

      <div className="border-t border-border">
        <div className="mx-auto flex w-full max-w-7xl flex-col items-center justify-between gap-2 px-4 py-5 text-xs text-muted-foreground sm:flex-row sm:px-8">
          <p>© {new Date().getFullYear()} MistriPe. All rights reserved.</p>
          <p>Made for local communities across India.</p>
        </div>
      </div>
    </footer>
  );
}
