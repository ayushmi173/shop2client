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
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { api } from '@/lib/api';
import { useAuthStore } from '@/stores/auth';
import { cn } from '@/lib/utils';

interface Notification {
  id: string;
  type: string;
  title: string;
  message: string;
  data?: { requestId?: string; reviewId?: string } | null;
  isRead: boolean;
  createdAt: string;
}

const typeIcon = (type: string) => {
  switch (type) {
    case 'REQUEST_ACCEPTED':
      return <CheckCircle className="w-5 h-5 text-green-600" />;
    case 'REQUEST_REJECTED':
      return <XCircle className="w-5 h-5 text-red-500" />;
    case 'REQUEST_COMPLETED':
      return <CheckCircle className="w-5 h-5 text-indigo-600" />;
    case 'NEW_REVIEW':
    case 'REVIEW_REMINDER':
      return <Star className="w-5 h-5 text-yellow-500" />;
    case 'VERIFICATION_UPDATE':
      return <ShieldCheck className="w-5 h-5 text-blue-600" />;
    default:
      return <Bell className="w-5 h-5 text-muted-foreground" />;
  }
};

export default function NotificationsPage() {
  const router = useRouter();
  const { isAuthenticated, isLoading: authLoading, hydrated } = useAuthStore();

  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isMarkingAll, setIsMarkingAll] = useState(false);
  const [meta, setMeta] = useState<{ page: number; totalPages: number; hasNextPage: boolean } | null>(null);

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
      const response = await api.get<Notification[]>(`/api/v1/notifications?page=${page}&limit=20`);
      if (response.success && response.data) {
        setNotifications((prev) => (page === 1 ? response.data! : [...prev, ...response.data!]));
        setUnreadCount((response as any).unreadCount ?? 0);
        setMeta((response as any).meta ?? null);
      }
    } catch (error) {
      console.error('Failed to fetch notifications:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const markRead = useCallback(async (notification: Notification) => {
    if (!notification.isRead) {
      try {
        await api.patch(`/api/v1/notifications/${notification.id}/read`);
        setNotifications((prev) =>
          prev.map((n) => (n.id === notification.id ? { ...n, isRead: true } : n)),
        );
        setUnreadCount((count) => Math.max(0, count - 1));
      } catch {
        // The list still works; the next load will resync.
      }
    }

    const requestId = notification.data?.requestId;
    if (requestId) {
      router.push('/requests');
    }
  }, [router]);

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

  if (authLoading || isLoading) {
    return (
      <div className="container py-8 flex justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="container py-8 max-w-3xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Bell className="w-6 h-6" />
            Notifications
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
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
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <>
              <CheckCheck className="w-4 h-4 mr-2" />
              Mark all read
            </>
          )}
        </Button>
      </div>

      {notifications.length === 0 ? (
        <Card>
          <CardContent className="p-10 text-center">
            <Inbox className="w-10 h-10 mx-auto text-muted-foreground mb-3" />
            <p className="text-muted-foreground">No notifications yet.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {notifications.map((notification) => (
            <button
              key={notification.id}
              type="button"
              onClick={() => markRead(notification)}
              className={cn(
                'w-full text-left p-4 rounded-xl border transition-colors flex gap-3',
                notification.isRead
                  ? 'bg-white hover:bg-gray-50'
                  : 'bg-primary/5 border-primary/20 hover:bg-primary/10',
              )}
            >
              <div className="mt-0.5">{typeIcon(notification.type)}</div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <p
                    className={cn(
                      'text-sm',
                      notification.isRead ? 'font-medium' : 'font-semibold',
                    )}
                  >
                    {notification.title}
                  </p>
                  <span className="text-xs text-muted-foreground whitespace-nowrap">
                    {new Date(notification.createdAt).toLocaleDateString()}
                  </span>
                </div>
                <p className="text-sm text-muted-foreground mt-1">{notification.message}</p>
              </div>
              {!notification.isRead && (
                <span className="w-2 h-2 rounded-full bg-primary mt-2 flex-shrink-0" />
              )}
            </button>
          ))}

          {meta?.hasNextPage && (
            <Button variant="outline" className="w-full" onClick={() => load(meta.page + 1)}>
              Load more
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
