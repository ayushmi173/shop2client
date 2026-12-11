'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  Bell,
  CheckCheck,
  CheckCircle,
  Star,
  ShieldCheck,
  XCircle,
  Loader2,
  Inbox,
} from 'lucide-react';
import { Button, Card, CardContent } from '@/components/design/ui';
import { api } from '@/lib/api';
import { useAuthStore } from '@/stores/auth';
import { cn } from '@/lib/utils';

interface Notification {
  id: string;
  type: string;
  title: string;
  message: string;
  data?: {
    requestId?: string;
    reviewId?: string;
    conversationId?: string;
    action?: string;
  } | null;
  isRead: boolean;
  createdAt: string;
}

const typeIcon = (type: string) => {
  switch (type) {
    case 'REQUEST_ACCEPTED':
      return <CheckCircle className="size-4 text-chart-5" />;
    case 'REQUEST_REJECTED':
      return <XCircle className="size-4 text-destructive" />;
    case 'REQUEST_COMPLETED':
      return <CheckCircle className="size-4 text-primary" />;
    case 'NEW_REVIEW':
    case 'REVIEW_REMINDER':
      return <Star className="size-4 fill-chart-3 text-chart-3" />;
    case 'VERIFICATION_UPDATE':
      return <ShieldCheck className="size-4 text-primary" />;
    default:
      return <Bell className="size-4 text-muted-foreground" />;
  }
};

export default function NotificationsPage() {
  const router = useRouter();
  const {
    user,
    isAuthenticated,
    isLoading: authLoading,
    hydrated,
  } = useAuthStore();

  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isMarkingAll, setIsMarkingAll] = useState(false);
  const [meta, setMeta] = useState<{
    page: number;
    totalPages: number;
    hasNextPage: boolean;
  } | null>(null);

  useEffect(() => {
    if (!hydrated) return;

    if (!authLoading && !isAuthenticated) {
      router.push('/auth?return=/notifications');
      return;
    }

    if (isAuthenticated) load(1);
  }, [isAuthenticated, authLoading, hydrated, router]);

  const load = async (page: number) => {
    try {
      const response = await api.get<Notification[]>(
        `/api/v1/notifications?page=${page}&limit=20`,
      );
      if (response.success && response.data) {
        setNotifications((prev) =>
          page === 1 ? response.data! : [...prev, ...response.data!],
        );
        setUnreadCount((response as any).unreadCount ?? 0);
        setMeta((response as any).meta ?? null);
      }
    } catch (error) {
      console.error('Failed to fetch notifications:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const markRead = useCallback(
    async (notification: Notification) => {
      if (!notification.isRead) {
        try {
          await api.patch(`/api/v1/notifications/${notification.id}/read`);
          setNotifications((prev) =>
            prev.map((n) =>
              n.id === notification.id ? { ...n, isRead: true } : n,
            ),
          );
          setUnreadCount((count) => Math.max(0, count - 1));
        } catch {
          // The list still works; the next load will resync.
        }
      }

      if (notification.data?.conversationId) {
        router.push('/messages');
      } else if (notification.data?.requestId) {
        if (
          notification.data?.action === 'live-tracking' &&
          user?.role !== 'WORKER'
        ) {
          router.push(`/track/${notification.data.requestId}`);
          return;
        }
        const destination =
          user?.role === 'WORKER'
            ? '/worker/dashboard'
            : user?.role === 'ADMIN'
            ? '/admin'
            : '/requests';
        router.push(destination);
      }
    },
    [router, user?.role],
  );

  const markAllRead = async () => {
    setIsMarkingAll(true);
    try {
      await api.post('/api/v1/notifications/read-all');
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch (error) {
      console.error('Failed to mark all read:', error);
    } finally {
      setIsMarkingAll(false);
    }
  };

  if (authLoading || isLoading || !hydrated) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="size-6 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <main className="mx-auto w-full max-w-3xl px-4 pb-10 pt-4 sm:px-8 sm:py-10">
      <header className="flex flex-wrap items-end justify-between gap-3 sm:gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
            Notifications
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {unreadCount > 0 ? `${unreadCount} unread` : 'All caught up'}
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={markAllRead}
          disabled={isMarkingAll || unreadCount === 0}
        >
          {isMarkingAll ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <>
              <CheckCheck className="size-4" />
              Mark all read
            </>
          )}
        </Button>
      </header>

      {notifications.length === 0 ? (
        <Card className="mt-8">
          <CardContent className="flex flex-col items-center py-14 text-center">
            <span className="flex size-12 items-center justify-center rounded-full bg-muted">
              <Inbox className="size-5 text-muted-foreground" />
            </span>
            <h2 className="mt-4 text-lg font-semibold">No notifications yet</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Updates about your bookings will show up here.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="mt-8 flex flex-col gap-2">
          {notifications.map((notification) => (
            <button
              key={notification.id}
              type="button"
              onClick={() => markRead(notification)}
              className={cn(
                'flex w-full gap-3 rounded-xl p-4 text-left ring-1 transition-colors',
                notification.isRead
                  ? 'bg-card ring-foreground/10 hover:bg-muted/50'
                  : 'bg-accent/40 ring-accent hover:bg-accent/60',
              )}
            >
              <div className="mt-0.5">{typeIcon(notification.type)}</div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p
                    className={cn(
                      'min-w-0 flex-1 break-words text-sm [overflow-wrap:anywhere]',
                      notification.isRead ? 'font-medium' : 'font-semibold',
                    )}
                  >
                    {notification.title}
                  </p>
                  <span className="whitespace-nowrap text-xs text-muted-foreground">
                    {new Date(notification.createdAt).toLocaleDateString()}
                  </span>
                </div>
                <p className="mt-1 whitespace-pre-wrap break-words text-sm text-muted-foreground [overflow-wrap:anywhere]">
                  {notification.message}
                </p>
                {notification.data?.conversationId ? (
                  <span className="mt-2 inline-flex text-xs font-medium text-primary">
                    Open conversation
                  </span>
                ) : notification.data?.action === 'live-tracking' ? (
                  <span className="mt-2 inline-flex text-xs font-medium text-primary">
                    View live tracking
                  </span>
                ) : notification.data?.action === 'review-estimate' ? (
                  <span className="mt-2 inline-flex text-xs font-medium text-primary">
                    Review digital estimate
                  </span>
                ) : null}
              </div>
              {!notification.isRead && (
                <span className="mt-2 size-2 shrink-0 rounded-full bg-primary" />
              )}
            </button>
          ))}

          {meta?.hasNextPage && (
            <Button
              variant="outline"
              className="mt-2 w-full"
              onClick={() => load(meta.page + 1)}
            >
              Load more
            </Button>
          )}
        </div>
      )}
    </main>
  );
}
