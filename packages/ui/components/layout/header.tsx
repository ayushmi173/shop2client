'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Bell,
  FileText,
  Globe,
  Gavel,
  Heart,
  LayoutDashboard,
  MessageSquare,
  LogOut,
  Menu,
  Shield,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { Button } from '@/components/design/ui';
import { Logo } from './logo';
import { useAuthStore } from '@/stores/auth';
import { useLanguageStore, WEB_COPY } from '@/stores/language';
import { api, API_BASE_URL } from '@/lib/api';
import { cn } from '@/lib/utils';

export function Header() {
  const pathname = usePathname();
  const { user, isAuthenticated, logout } = useAuthStore();
  const { language, setLanguage } = useLanguageStore();
  const t = WEB_COPY[language];
  const isAdmin = user?.role === 'ADMIN';
  const isWorker = user?.role === 'WORKER';
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  const navItems = isWorker
    ? [
        { href: '/worker/dashboard', label: t.dashboard },
        { href: '/worker/subscription', label: 'Pro Plans' },
        { href: '/worker/documents', label: 'Documents' },
        { href: '/worker/dashboard/settings', label: 'Settings' },
        { href: '/support', label: t.support },
      ]
    : [
        { href: '/workers', label: t.discover },
        { href: '/leaderboard', label: t.topPros },
        { href: '/how-it-works', label: t.howItWorks },
        { href: '/become-a-pro', label: t.becomeAPro },
        { href: '/support', label: t.support },
      ];

  const accountItems = isWorker
    ? [{ href: '/profile', label: t.profile, icon: User }]
    : [
        { href: '/requests', label: t.myRequests, icon: FileText },
        { href: '/quotes', label: 'Quotes', icon: Gavel },
        { href: '/favorites', label: t.favorites, icon: Heart },
        { href: '/profile', label: t.profile, icon: User },
      ];

  const closeMobileMenu = () => setMobileMenuOpen(false);

  useEffect(() => {
    if (!isAuthenticated) {
      setUnreadCount(0);
      return;
    }

    let cancelled = false;
    const load = async () => {
      try {
        const response = await api.get<{ count: number }>(
          '/api/v1/notifications/unread-count',
        );
        if (!cancelled) setUnreadCount(response.data?.count ?? 0);
      } catch {
        // Badge is non-critical.
      }
    };

    load();
    const timer = setInterval(load, 30000);

    // Real-time SSE listener for instant unread badge updates.
    const token = api.getAccessToken();
    const abortController = new AbortController();
    if (token && typeof window !== 'undefined') {
      fetch(`${API_BASE_URL}/api/v1/notifications/stream`, {
        headers: { Authorization: `Bearer ${token}` },
        signal: abortController.signal,
      })
        .then(async (res) => {
          if (!res.ok || !res.body) return;
          const reader = res.body.getReader();
          const decoder = new TextDecoder();
          while (!cancelled) {
            const { value, done } = await reader.read();
            if (done) break;
            const chunk = decoder.decode(value, { stream: true });
            if (
              chunk.includes('event: notification') ||
              chunk.includes('event: message')
            ) {
              void load();
            }
          }
        })
        .catch(() => {
          // Polling interval handles fallback cleanly.
        });
    }

    return () => {
      cancelled = true;
      clearInterval(timer);
      abortController.abort();
    };
  }, [isAuthenticated, pathname]);

  const isActive = (href: string) =>
    href === '/workers'
      ? pathname === '/workers' || pathname.startsWith('/worker/')
      : pathname === href;

  return (
    <>
      <header className="w-full border-b border-border bg-background">
        <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between px-4 sm:px-8">
          <Logo
            href={isAdmin ? '/admin' : isWorker ? '/worker/dashboard' : '/'}
          />

          {!isAdmin && (
            <nav
              aria-label="Main navigation"
              className="hidden items-center gap-7 lg:flex"
            >
              {navItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive(item.href) ? 'page' : undefined}
                  className={cn(
                    'text-sm font-medium transition-colors hover:text-primary',
                    isActive(item.href)
                      ? 'text-primary'
                      : 'text-muted-foreground',
                  )}
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          )}

          <div className="hidden items-center gap-5 lg:flex">
            {!isAdmin && (
              <div
                aria-label="Language"
                className="flex items-center rounded-md border border-border p-1"
              >
                <button
                  type="button"
                  aria-pressed={language === 'en'}
                  onClick={() => setLanguage('en')}
                  className={cn(
                    'rounded-sm px-2 py-1 text-xs font-medium transition-colors',
                    language === 'en'
                      ? 'bg-primary/10 text-primary'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  English
                </button>
                <button
                  type="button"
                  aria-pressed={language === 'hi'}
                  onClick={() => setLanguage('hi')}
                  className={cn(
                    'rounded-sm px-2 py-1 text-xs font-medium transition-colors',
                    language === 'hi'
                      ? 'bg-primary/10 text-primary'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  हिन्दी
                </button>
              </div>
            )}

            {isAuthenticated ? (
              <>
                {isAdmin && (
                  <Link
                    href="/admin"
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-primary"
                  >
                    <Shield className="h-4 w-4" />
                    Admin console
                  </Link>
                )}
                {!isAdmin && (
                  <Link
                    href="/messages"
                    aria-label="Messages"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    <MessageSquare className="h-4 w-4" />
                  </Link>
                )}
                <Link
                  href="/notifications"
                  aria-label="Notifications"
                  className="relative inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <Bell className="h-4 w-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-semibold text-white">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </Link>
                <Link
                  href={isAdmin ? '/admin' : '/profile'}
                  aria-label={isAdmin ? 'Open admin console' : undefined}
                  className="inline-flex items-center gap-2 text-sm font-medium text-foreground"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-primary/10 text-sm font-semibold text-primary">
                    {user?.avatarUrl ? (
                      <img
                        src={user.avatarUrl}
                        alt=""
                        className="size-full object-cover"
                      />
                    ) : (
                      user?.firstName?.[0]?.toUpperCase() || (
                        <User className="size-4" />
                      )
                    )}
                  </span>
                  <span className="hidden xl:inline">{user?.firstName}</span>
                </Link>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Log out"
                  onClick={() => logout()}
                >
                  <LogOut className="h-4 w-4" />
                </Button>
              </>
            ) : (
              <>
                <Link
                  href="/auth"
                  className="text-sm font-medium text-muted-foreground transition-colors hover:text-primary"
                >
                  {t.signIn}
                </Link>
                <Link
                  href="/auth?mode=signup"
                  className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/80"
                >
                  {t.getStarted}
                </Link>
              </>
            )}
          </div>

          <div className="flex items-center gap-1 lg:hidden">
            {isAuthenticated && (
              <Link
                href={isAdmin ? '/admin' : '/profile'}
                aria-label={
                  isAdmin ? 'Open admin console' : 'Open your profile'
                }
                title={isAdmin ? 'Admin console' : 'Profile'}
                className="inline-flex size-9 items-center justify-center overflow-hidden rounded-full border border-border bg-primary/10 text-sm font-semibold text-primary transition-colors hover:bg-primary/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {user?.avatarUrl ? (
                  <img
                    src={user.avatarUrl}
                    alt=""
                    className="size-full object-cover"
                  />
                ) : (
                  user?.firstName?.[0]?.toUpperCase() || (
                    <User className="size-4" />
                  )
                )}
              </Link>
            )}
            <Button
              variant="ghost"
              size="icon"
              aria-label="Toggle menu"
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((open) => !open)}
            >
              {mobileMenuOpen ? (
                <X className="h-5 w-5" />
              ) : (
                <Menu className="h-5 w-5" />
              )}
            </Button>
          </div>
        </div>
      </header>

      {mobileMenuOpen && (
        <div className="fixed inset-0 top-16 z-40 bg-background lg:hidden">
          <div className="flex h-full flex-col gap-6 overflow-y-auto px-6 py-6">
            <nav className="flex flex-col gap-1">
              {!isAdmin &&
                navItems.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={closeMobileMenu}
                    className={cn(
                      'rounded-lg px-3 py-2.5 text-base font-medium',
                      isActive(item.href)
                        ? 'bg-primary/10 text-primary'
                        : 'text-foreground hover:bg-muted',
                    )}
                  >
                    {item.label}
                  </Link>
                ))}
            </nav>

            {isAuthenticated ? (
              <div className="flex flex-col gap-1 border-t border-border pt-4">
                {isAdmin ? (
                  <>
                    <Link
                      href="/admin"
                      onClick={closeMobileMenu}
                      className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-base font-medium hover:bg-muted"
                    >
                      <Shield className="h-5 w-5" />
                      Admin dashboard
                    </Link>
                    <Link
                      href="/notifications"
                      onClick={closeMobileMenu}
                      className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-base font-medium hover:bg-muted"
                    >
                      <Bell className="h-5 w-5" />
                      Notifications
                    </Link>
                  </>
                ) : (
                  user?.role === 'WORKER' && (
                    <Link
                      href="/worker/dashboard"
                      onClick={closeMobileMenu}
                      className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-base font-medium hover:bg-muted"
                    >
                      <LayoutDashboard className="h-5 w-5" />
                      Worker dashboard
                    </Link>
                  )
                )}
                {!isAdmin && (
                  <Link
                    href="/messages"
                    onClick={closeMobileMenu}
                    className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-base font-medium hover:bg-muted"
                  >
                    <MessageSquare className="h-5 w-5" />
                    Messages
                  </Link>
                )}
                {!isAdmin &&
                  accountItems.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={closeMobileMenu}
                      className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-base font-medium hover:bg-muted"
                    >
                      <item.icon className="h-5 w-5" />
                      {item.label}
                    </Link>
                  ))}
                <Button
                  variant="ghost"
                  className="justify-start gap-2 px-3 text-destructive hover:bg-destructive/10 hover:text-destructive"
                  onClick={() => {
                    logout();
                    closeMobileMenu();
                  }}
                >
                  <LogOut className="h-5 w-5" />
                  Log out
                </Button>
              </div>
            ) : (
              <div className="flex flex-col gap-3 border-t border-border pt-4">
                <Link
                  href="/auth"
                  onClick={closeMobileMenu}
                  className="rounded-lg border border-border px-4 py-2.5 text-center text-base font-medium"
                >
                  Sign in
                </Link>
                <Link
                  href="/auth?mode=signup"
                  onClick={closeMobileMenu}
                  className="rounded-lg bg-primary px-4 py-2.5 text-center text-base font-medium text-primary-foreground"
                >
                  Get started
                </Link>
              </div>
            )}

            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Globe className="h-4 w-4" />
              <button
                type="button"
                onClick={() => setLanguage('en')}
                className={cn(
                  language === 'en' && 'font-semibold text-primary',
                )}
              >
                English
              </button>
              <span>·</span>
              <button
                type="button"
                onClick={() => setLanguage('hi')}
                className={cn(
                  language === 'hi' && 'font-semibold text-primary',
                )}
              >
                हिन्दी
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
