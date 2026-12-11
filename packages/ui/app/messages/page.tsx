'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, Loader2, MessageSquare } from 'lucide-react';
import { Button, Card, CardContent } from '@/components/design/ui';
import { api } from '@/lib/api';
import { useAuthStore } from '@/stores/auth';

interface ConversationSummary {
  id: string;
  participant: {
    id: string;
    firstName: string;
    lastName: string | null;
    avatarUrl: string | null;
  };
  lastMessage: { body: string; senderId: string; createdAt: string } | null;
  unreadCount: number;
  lastMessageAt: string;
}

const relativeFormat = new Intl.RelativeTimeFormat('en-IN', {
  numeric: 'auto',
});

function relativeTime(value: string) {
  const diffMinutes = Math.round(
    (new Date(value).getTime() - Date.now()) / 60000,
  );
  if (Math.abs(diffMinutes) < 60)
    return relativeFormat.format(diffMinutes, 'minute');
  const hours = Math.round(diffMinutes / 60);
  if (Math.abs(hours) < 24) return relativeFormat.format(hours, 'hour');
  const days = Math.round(hours / 24);
  if (Math.abs(days) < 7) return relativeFormat.format(days, 'day');
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
  }).format(new Date(value));
}

export default function MessagesPage() {
  const router = useRouter();
  const { isAuthenticated, hydrated, isLoading: authLoading } = useAuthStore();

  useEffect(() => {
    if (!hydrated) return;
    if (!authLoading && !isAuthenticated) {
      router.push('/auth?return=/messages');
    }
  }, [isAuthenticated, authLoading, hydrated, router]);

  const conversationsQuery = useQuery({
    queryKey: ['conversations'],
    enabled: hydrated && isAuthenticated,
    refetchInterval: 15000,
    queryFn: async () => {
      const response = await api.get<ConversationSummary[]>(
        '/api/v1/messages/conversations',
      );
      return response.data ?? [];
    },
  });

  const conversations = conversationsQuery.data ?? [];

  if (
    authLoading ||
    !hydrated ||
    (isAuthenticated && conversationsQuery.isLoading)
  ) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="size-6 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <main className="mx-auto w-full max-w-3xl px-4 pb-24 pt-3 sm:px-8 sm:py-10">
      <header className="relative mb-4 flex h-12 items-center justify-between border-b border-border lg:mb-6 lg:h-auto lg:border-0">
        <Link
          href="/workers"
          className="flex h-11 items-center gap-1 text-primary lg:hidden"
        >
          <ChevronLeft className="size-5" />
          <span className="text-sm">Discover</span>
        </Link>
        <h1 className="absolute left-1/2 -translate-x-1/2 text-base font-semibold lg:static lg:translate-x-0 lg:text-2xl lg:tracking-tight">
          Messages
        </h1>
        <span aria-hidden="true" className="w-16 lg:hidden" />
      </header>

      {conversations.length === 0 ? (
        <Card className="mt-2">
          <CardContent className="flex flex-col items-center py-14 text-center">
            <span className="flex size-12 items-center justify-center rounded-full bg-muted">
              {conversationsQuery.isError ? (
                <Loader2 className="size-5 text-muted-foreground" />
              ) : (
                <MessageSquare className="size-5 text-muted-foreground" />
              )}
            </span>
            {conversationsQuery.isError ? (
              <>
                <h2 className="mt-4 text-lg font-semibold">
                  Messages couldn’t load
                </h2>
                <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                  Check your connection and try again. Your conversations
                  haven’t been deleted.
                </p>
                <Button
                  className="mt-5"
                  onClick={() => conversationsQuery.refetch()}
                >
                  Try again
                </Button>
              </>
            ) : (
              <>
                <h2 className="mt-4 text-lg font-semibold">
                  No conversations yet
                </h2>
                <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                  Message a professional from their profile and the conversation
                  will show up here.
                </p>
                <Button
                  className="mt-5"
                  onClick={() => router.push('/workers')}
                >
                  Find a professional
                </Button>
              </>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="flex flex-col gap-2">
          {conversations.map((conversation) => {
            const name = `${conversation.participant.firstName} ${
              conversation.participant.lastName ?? ''
            }`.trim();
            return (
              <Link
                key={conversation.id}
                href={`/messages/${conversation.participant.id}`}
                className="flex items-center gap-3 rounded-xl bg-card p-4 ring-1 ring-foreground/10 transition-colors hover:bg-muted/50"
              >
                <div className="size-11 shrink-0 overflow-hidden rounded-full bg-muted">
                  {conversation.participant.avatarUrl ? (
                    <img
                      src={conversation.participant.avatarUrl}
                      alt={name}
                      className="size-full object-cover"
                    />
                  ) : (
                    <div className="flex size-full items-center justify-center font-semibold text-muted-foreground">
                      {name.charAt(0)}
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-medium">{name}</span>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {relativeTime(conversation.lastMessageAt)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-sm text-muted-foreground">
                      {conversation.lastMessage?.body ?? 'No messages yet'}
                    </p>
                    {conversation.unreadCount > 0 && (
                      <span className="flex min-w-5 shrink-0 items-center justify-center rounded-full bg-primary px-1.5 py-0.5 text-xs font-semibold text-primary-foreground">
                        {conversation.unreadCount}
                      </span>
                    )}
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </main>
  );
}
