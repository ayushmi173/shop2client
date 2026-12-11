'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCheck, ChevronLeft, Loader2, Send } from 'lucide-react';
import { VerifiedBadge } from '@/components/design/verified-badge';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardContent,
  Input,
} from '@/components/design/ui';
import { api } from '@/lib/api';
import { useAuthStore } from '@/stores/auth';
import type { WorkerDetail } from '@/types';

interface Participant {
  id: string;
  firstName: string;
  lastName: string | null;
  avatarUrl: string | null;
  phone: string;
}

interface Conversation {
  id: string;
  participant: Participant;
  unreadCount: number;
}

interface ChatMessage {
  id: string;
  body: string;
  senderId: string;
  createdAt: string;
  readAt: string | null;
  mine: boolean;
}

const EMPTY_MESSAGES: ChatMessage[] = [];

const timeFormat = new Intl.DateTimeFormat('en-IN', {
  hour: 'numeric',
  minute: '2-digit',
});
const dayFormat = new Intl.DateTimeFormat('en-IN', {
  weekday: 'long',
  day: 'numeric',
  month: 'short',
});

function dayLabel(value: string) {
  const date = new Date(value);
  const today = new Date();
  const same =
    date.getDate() === today.getDate() &&
    date.getMonth() === today.getMonth() &&
    date.getFullYear() === today.getFullYear();
  return same ? 'Today' : dayFormat.format(date);
}

export default function MessageThreadPage() {
  const params = useParams<{ workerId: string }>();
  const workerId = params.workerId;
  const queryClient = useQueryClient();
  const { user, isAuthenticated, hydrated } = useAuthStore();
  const isWorker = user?.role === 'WORKER';
  const conversationQuery = useQuery({
    queryKey: ['conversation', workerId, isWorker],
    enabled: hydrated && isAuthenticated,
    queryFn: async () => {
      const payload = isWorker ? { customerId: workerId } : { workerId };
      const response = await api.post<Conversation>(
        '/api/v1/messages/start',
        payload,
      );
      return response.data ?? null;
    },
    retry: false,
  });

  const conversationId = conversationQuery.data?.id;
  const participant = conversationQuery.data?.participant;
  const workerProfileTargetId =
    (
      participant as
        | (Participant & { workerProfileId?: string | null })
        | undefined
    )?.workerProfileId ?? workerId;
  const backHref = isWorker ? '/messages' : `/worker/${workerProfileTargetId}`;

  const messagesQuery = useQuery({
    queryKey: ['conversation-messages', conversationId],
    enabled: Boolean(conversationId),
    refetchInterval: 6000,
    queryFn: async () => {
      const response = await api.get<ChatMessage[]>(
        `/api/v1/messages/conversations/${conversationId}?limit=100`,
      );
      return response.data ?? [];
    },
  });

  const workerQuery = useQuery({
    queryKey: ['worker', workerProfileTargetId],
    enabled:
      hydrated &&
      isAuthenticated &&
      !isWorker &&
      Boolean(workerProfileTargetId),
    retry: false,
    queryFn: async () => {
      const response = await api.get<WorkerDetail>(
        `/api/v1/workers/${workerProfileTargetId}`,
      );
      return response.data ?? null;
    },
  });

  const messages = messagesQuery.data ?? EMPTY_MESSAGES;
  const worker = workerQuery.data;
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const endRef = useRef<HTMLDivElement | null>(null);

  const primary =
    worker?.professions?.find((profession) => profession.isPrimary) ??
    worker?.professions?.[0];
  const firstName =
    participant?.firstName ?? worker?.user.firstName ?? 'worker';
  const fullName = participant
    ? `${participant.firstName} ${participant.lastName ?? ''}`.trim()
    : `${firstName}`;

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [messages.length]);

  // Mark the other side's messages read once the thread is open.
  useEffect(() => {
    if (!conversationId || !conversationQuery.data?.unreadCount) return;
    api
      .post(`/api/v1/messages/conversations/${conversationId}/read`, {})
      .catch(() => {});
  }, [conversationId, conversationQuery.data?.unreadCount]);

  const sendMutation = useMutation({
    mutationFn: async (body: string) => {
      await api.post(`/api/v1/messages/conversations/${conversationId}`, {
        body,
      });
    },
    onSuccess: () => {
      setError('');
      queryClient.invalidateQueries({
        queryKey: ['conversation-messages', conversationId],
      });
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
    },
    onError: (err: any) => {
      setError(
        err?.error?.message || 'Could not send the message. Please try again.',
      );
    },
  });

  const grouped = useMemo(() => {
    const groups: { label: string; items: ChatMessage[] }[] = [];
    messages.forEach((message) => {
      const label = dayLabel(message.createdAt);
      const last = groups[groups.length - 1];
      if (last && last.label === label) last.items.push(message);
      else groups.push({ label, items: [message] });
    });
    return groups;
  }, [messages]);

  const submit = () => {
    const body = draft.trim();
    if (!body || !conversationId || sendMutation.isPending) return;
    setDraft('');
    sendMutation.mutate(body);
  };

  const needsSignIn = hydrated && !isAuthenticated;

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col px-4 pb-28 pt-3 sm:px-8 sm:pb-32 sm:pt-6">
      <header className="relative mb-4 flex h-12 items-center justify-between border-b border-border">
        <Link
          href={backHref}
          className="flex h-11 items-center gap-1 text-primary"
        >
          <ChevronLeft className="size-5" />
          <span className="text-sm">{firstName}</span>
        </Link>
        <h1 className="absolute left-1/2 -translate-x-1/2 text-base font-semibold">
          Message {firstName}
        </h1>
        <span aria-hidden="true" className="w-16" />
      </header>

      <Card className="rounded-xl">
        <CardContent className="flex items-center gap-3 p-4">
          <div className="size-12 shrink-0 overflow-hidden rounded-full bg-muted">
            {participant?.avatarUrl || worker?.user.avatarUrl ? (
              <img
                src={
                  (participant?.avatarUrl ?? worker?.user.avatarUrl) as string
                }
                alt={fullName}
                className="size-full object-cover"
              />
            ) : (
              <div className="flex size-full items-center justify-center font-semibold text-muted-foreground">
                {fullName.charAt(0)}
              </div>
            )}
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <div className="flex items-center gap-2">
              <span className="truncate font-semibold">{fullName}</span>
              {!isWorker && worker?.verificationStatus === 'VERIFIED' && (
                <VerifiedBadge size={14} />
              )}
            </div>
            <span className="truncate text-sm text-muted-foreground">
              {isWorker
                ? 'Customer conversation'
                : `${primary?.name ?? 'Local professional'}${
                    worker?.location?.city ? ` · ${worker.location.city}` : ''
                  }`}
            </span>
            {!isWorker && (
              <span className="text-xs text-muted-foreground">
                Usually replies in a few minutes
              </span>
            )}
          </div>
        </CardContent>
      </Card>

      {needsSignIn && (
        <Alert className="mt-4">
          <span className="flex flex-wrap items-center gap-2">
            <span>Sign in to message {firstName}.</span>
            <Link
              href={`/auth?return=/messages/${workerId}`}
              className="font-medium text-primary hover:underline"
            >
              Sign in
            </Link>
          </span>
        </Alert>
      )}

      {(conversationQuery.isLoading || messagesQuery.isLoading) && (
        <div className="flex items-center gap-2 py-8 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" /> Loading conversation…
        </div>
      )}

      {conversationQuery.isError && (
        <Alert variant="destructive" className="mt-4">
          {needsSignIn
            ? `Sign in to start a conversation with ${firstName}.`
            : 'Could not open this conversation. Return to your inbox and try again.'}
          {!needsSignIn && (
            <Link href="/messages" className="ml-1 font-medium underline">
              Back to messages
            </Link>
          )}
        </Alert>
      )}

      {messagesQuery.isError && (
        <Alert
          variant="destructive"
          className="mt-4 flex items-center justify-between gap-3"
        >
          <span>Messages couldn’t load.</span>
          <Button
            size="sm"
            variant="outline"
            onClick={() => messagesQuery.refetch()}
          >
            Try again
          </Button>
        </Alert>
      )}

      <div className="mt-5 flex flex-col gap-5">
        {grouped.map((group) => (
          <div key={group.label} className="flex flex-col gap-4">
            <div className="flex items-center gap-3">
              <span className="h-px flex-1 bg-border" />
              <span className="text-xs font-medium text-muted-foreground">
                {group.label}
              </span>
              <span className="h-px flex-1 bg-border" />
            </div>

            {group.items.map((message) => (
              <div
                key={message.id}
                className={`flex ${
                  message.mine ? 'justify-end' : 'justify-start'
                }`}
              >
                <div className="flex max-w-[85%] flex-col gap-1">
                  <div
                    className={`whitespace-pre-wrap break-words [overflow-wrap:anywhere] rounded-2xl px-4 py-3 text-sm leading-5 ${
                      message.mine
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-muted text-foreground'
                    }`}
                  >
                    {message.body}
                  </div>
                  <div
                    className={`flex items-center gap-1 px-1 text-xs text-muted-foreground ${
                      message.mine ? 'justify-end' : 'justify-start'
                    }`}
                  >
                    <span>
                      {timeFormat.format(new Date(message.createdAt))}
                    </span>
                    {message.mine && (
                      <CheckCheck
                        className={
                          message.readAt
                            ? 'size-3.5 text-primary'
                            : 'size-3.5 text-muted-foreground/60'
                        }
                      />
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        ))}

        {!messagesQuery.isLoading &&
          !conversationQuery.isError &&
          messages.length === 0 && (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No messages yet. Send {firstName} a message to get started.
            </p>
          )}

        <div ref={endRef} />
      </div>

      <p className="mx-auto my-5 max-w-xs rounded-xl border border-border bg-muted px-4 py-3 text-center text-sm font-medium leading-5 text-muted-foreground">
        Keep communication and payments safe through MistriPe.
      </p>

      {!isWorker && (
        <div className="flex gap-3">
          <Link href={`/worker/${workerProfileTargetId}`} className="flex-1">
            <Button variant="secondary" className="h-11 w-full">
              View profile
            </Button>
          </Link>
          <Link
            href={`/requests/new?worker=${workerProfileTargetId}`}
            className="flex-1"
          >
            <Button className="h-11 w-full">Book a visit</Button>
          </Link>
        </div>
      )}

      {error && (
        <Alert variant="destructive" className="mt-3">
          {error}
        </Alert>
      )}

      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 backdrop-blur">
        <div className="mx-auto flex w-full max-w-2xl items-center gap-2 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 sm:px-8">
          <Input
            aria-label={`Message ${firstName}`}
            placeholder={`Message ${firstName}…`}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault();
                submit();
              }
            }}
            disabled={!conversationId}
            className="h-11 flex-1 rounded-xl"
          />
          <Button
            size="icon"
            aria-label="Send message"
            className="size-11 shrink-0"
            onClick={submit}
            disabled={
              !conversationId || !draft.trim() || sendMutation.isPending
            }
          >
            {sendMutation.isPending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Send className="size-4" />
            )}
          </Button>
        </div>
      </div>
    </main>
  );
}
