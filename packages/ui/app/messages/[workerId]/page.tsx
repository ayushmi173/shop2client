'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCheck,
  ChevronLeft,
  Loader2,
  Mic,
  Send,
  Square,
  X,
} from 'lucide-react';
import { VerifiedBadge } from '@/components/design/verified-badge';
import { Alert, Button, Input } from '@/components/design/ui';
import { api } from '@/lib/api';
import { withAccessToken } from '@/lib/media-url';
import { useAuthStore } from '@/stores/auth';
import { useLanguageStore } from '@/stores/language';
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

function parseVoiceMessage(body: string): {
  url: string;
  durationSec: number;
} | null {
  const match = body.match(/^\[voice:([^|\]]+)(?:\|(\d+))?\]$/);
  if (!match) return null;
  return {
    url: match[1],
    durationSec: Number(match[2] || 0),
  };
}

function formatDuration(sec: number): string {
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  return `${mins}:${rem.toString().padStart(2, '0')}`;
}

export default function MessageThreadPage() {
  const params = useParams<{ workerId: string }>();
  const workerId = params.workerId;
  const queryClient = useQueryClient();
  const { user, appMode, isAuthenticated, hydrated } = useAuthStore();
  const { language } = useLanguageStore();
  const isWorker = user?.role === 'WORKER' && appMode === 'WORKER';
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
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSec, setRecordingSec] = useState(0);
  const [uploadingVoice, setUploadingVoice] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const recordStartRef = useRef<number>(0);
  const endRef = useRef<HTMLDivElement | null>(null);

  const stopMediaTracks = () => {
    if (recordTimerRef.current) {
      clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
    mediaStreamRef.current = null;
  };

  useEffect(() => {
    return () => stopMediaTracks();
  }, []);

  const startRecording = async () => {
    if (!conversationId || isRecording || uploadingVoice) return;
    setError('');
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setError('Voice recording is not supported in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      audioChunksRef.current = [];
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) audioChunksRef.current.push(event.data);
      };
      recorder.start();
      recordStartRef.current = Date.now();
      setRecordingSec(0);
      setIsRecording(true);
      recordTimerRef.current = setInterval(() => {
        setRecordingSec(
          Math.floor((Date.now() - recordStartRef.current) / 1000),
        );
      }, 500);
    } catch {
      setError('Microphone permission is required to record a voice message.');
    }
  };

  const cancelRecording = () => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      recorder.onstop = null;
      recorder.stop();
    }
    stopMediaTracks();
    audioChunksRef.current = [];
    setIsRecording(false);
    setRecordingSec(0);
  };

  const sendVoiceRecording = () => {
    const recorder = mediaRecorderRef.current;
    if (!recorder || recorder.state === 'inactive') return;
    const duration = Math.max(
      1,
      Math.round((Date.now() - recordStartRef.current) / 1000),
    );
    setIsRecording(false);
    setUploadingVoice(true);

    recorder.onstop = async () => {
      stopMediaTracks();
      try {
        const mimeType = recorder.mimeType || 'audio/webm';
        const ext = mimeType.includes('mp4') ? 'm4a' : 'webm';
        const blob = new Blob(audioChunksRef.current, { type: mimeType });
        audioChunksRef.current = [];
        if (blob.size === 0) {
          setError('Recorded audio was empty. Please try again.');
          return;
        }
        const formData = new FormData();
        formData.append('file', blob, `voice-${Date.now()}.${ext}`);
        const uploadRes = await api.upload<{ url: string }>(
          '/api/v1/uploads/voice',
          formData,
        );
        if (!uploadRes.data?.url) {
          throw new Error('Voice upload failed');
        }
        sendMutation.mutate(`[voice:${uploadRes.data.url}|${duration}]`);
      } catch (err: any) {
        setError(
          err?.error?.message ||
            err?.message ||
            'Could not send voice message.',
        );
      } finally {
        setUploadingVoice(false);
        setRecordingSec(0);
      }
    };
    recorder.stop();
  };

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
    <main className="mx-auto flex w-full max-w-3xl flex-col px-3 py-4 sm:px-6 sm:py-6">
      <div className="flex h-[calc(100vh-8.5rem)] min-h-[520px] max-h-[780px] flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        {/* Unified Chat Header */}
        <header className="flex items-center justify-between gap-3 border-b border-border bg-background px-4 py-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href={backHref}
              aria-label="Back"
              className="inline-flex size-9 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <ChevronLeft className="size-5" />
            </Link>
            <div className="size-10 shrink-0 overflow-hidden rounded-full bg-muted">
              {participant?.avatarUrl || worker?.user.avatarUrl ? (
                <img
                  src={
                    (participant?.avatarUrl ?? worker?.user.avatarUrl) as string
                  }
                  alt={fullName}
                  className="size-full object-cover"
                />
              ) : (
                <div className="flex size-full items-center justify-center text-sm font-semibold text-muted-foreground">
                  {fullName.charAt(0)}
                </div>
              )}
            </div>
            <div className="flex min-w-0 flex-col">
              <div className="flex items-center gap-1.5">
                <h1 className="truncate text-sm font-semibold sm:text-base">
                  {fullName}
                </h1>
                {!isWorker && worker?.verificationStatus === 'VERIFIED' && (
                  <VerifiedBadge size={14} />
                )}
              </div>
              <span className="truncate text-xs text-muted-foreground">
                {isWorker
                  ? 'Customer conversation'
                  : `${primary?.name ?? 'Local professional'}${
                      worker?.location?.city ? ` · ${worker.location.city}` : ''
                    }`}
              </span>
            </div>
          </div>

          {!isWorker && (
            <div className="flex shrink-0 items-center gap-2">
              <Link href={`/worker/${workerProfileTargetId}`}>
                <Button
                  variant="outline"
                  size="sm"
                  className="hidden sm:inline-flex"
                >
                  View profile
                </Button>
              </Link>
              <Link href={`/requests/new?worker=${workerProfileTargetId}`}>
                <Button size="sm">Book</Button>
              </Link>
            </div>
          )}
        </header>

        {/* Scrollable Thread */}
        <div className="flex-1 overflow-y-auto bg-muted/20 px-4 py-4 sm:px-6">
          <p className="mx-auto mb-5 w-fit rounded-full border border-border bg-background/90 px-3.5 py-1 text-center text-xs text-muted-foreground">
            Keep communication and payments safe through MistriPe.
          </p>

          {needsSignIn && (
            <Alert className="mb-4">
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
            <div className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" /> Loading conversation…
            </div>
          )}

          {conversationQuery.isError && (
            <Alert variant="destructive" className="mb-4">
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
              className="mb-4 flex items-center justify-between gap-3"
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

          <div className="flex flex-col gap-5">
            {grouped.map((group) => (
              <div key={group.label} className="flex flex-col gap-3">
                <div className="flex items-center gap-3">
                  <span className="h-px flex-1 bg-border" />
                  <span className="text-[11px] font-medium text-muted-foreground">
                    {group.label}
                  </span>
                  <span className="h-px flex-1 bg-border" />
                </div>

                {group.items.map((message) => {
                  const voice = parseVoiceMessage(message.body);
                  const peerAvatar =
                    participant?.avatarUrl ?? worker?.user.avatarUrl;
                  const myAvatar = user?.avatarUrl;
                  const myInitial = user?.firstName?.[0]?.toUpperCase() || 'Y';

                  return (
                    <div
                      key={message.id}
                      className={`flex items-end gap-2 ${
                        message.mine ? 'justify-end' : 'justify-start'
                      }`}
                    >
                      {!message.mine && (
                        <div className="mb-4 size-7 shrink-0 overflow-hidden rounded-full border border-border bg-muted">
                          {peerAvatar ? (
                            <img
                              src={peerAvatar}
                              alt={fullName}
                              className="size-full object-cover"
                            />
                          ) : (
                            <div className="flex size-full items-center justify-center text-[11px] font-semibold text-muted-foreground">
                              {fullName.charAt(0)}
                            </div>
                          )}
                        </div>
                      )}

                      <div className="flex max-w-[78%] flex-col gap-1">
                        <div
                          className={`whitespace-pre-wrap break-words [overflow-wrap:anywhere] rounded-2xl px-4 py-2.5 text-sm leading-5 shadow-xs ${
                            message.mine
                              ? 'rounded-br-sm bg-primary text-primary-foreground'
                              : 'rounded-bl-sm border border-border bg-background text-foreground'
                          }`}
                        >
                          {voice ? (
                            <div className="flex flex-col gap-1.5">
                              <audio
                                controls
                                preload="metadata"
                                src={withAccessToken(voice.url)}
                                className="h-9 max-w-[230px]"
                              />
                              {voice.durationSec > 0 && (
                                <span
                                  className={`text-[11px] ${
                                    message.mine
                                      ? 'text-primary-foreground/80'
                                      : 'text-muted-foreground'
                                  }`}
                                >
                                  Voice message ·{' '}
                                  {formatDuration(voice.durationSec)}
                                </span>
                              )}
                            </div>
                          ) : (
                            message.body
                          )}
                        </div>
                        <div
                          className={`flex items-center gap-1 px-1 text-[11px] text-muted-foreground ${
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

                      {message.mine && (
                        <div className="mb-4 size-7 shrink-0 overflow-hidden rounded-full border border-border bg-primary/10">
                          {myAvatar ? (
                            <img
                              src={myAvatar}
                              alt={user?.firstName || 'You'}
                              className="size-full object-cover"
                            />
                          ) : (
                            <div className="flex size-full items-center justify-center text-[11px] font-semibold text-primary">
                              {myInitial}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ))}

            {!messagesQuery.isLoading &&
              !conversationQuery.isError &&
              messages.length === 0 && (
                <p className="py-12 text-center text-sm text-muted-foreground">
                  No messages yet. Send {firstName} a message to get started.
                </p>
              )}

            <div ref={endRef} />
          </div>
        </div>

        {/* Integrated Composer Footer */}
        <div className="border-t border-border bg-background px-4 py-3 sm:px-5">
          {error && (
            <Alert variant="destructive" className="mb-2.5">
              {error}
            </Alert>
          )}
          <div className="flex gap-1.5 overflow-x-auto pb-2.5">
            {(isWorker
              ? language === 'hi'
                ? [
                    'मैं रास्ते में हूँ',
                    'कृपया समस्या की फोटो भेजें',
                    'आज उपलब्ध हूँ',
                    'कृपया सही लोकेशन भेजें',
                  ]
                : [
                    'On my way',
                    'Please share a photo of the issue',
                    'Available today',
                    'Please share your exact location',
                  ]
              : language === 'hi'
              ? [
                  'आप कब तक आ सकते हैं?',
                  'अनुमानित शुल्क कितना होगा?',
                  'पहुँचने पर कॉल करें',
                ]
              : [
                  'When can you arrive?',
                  'What is the estimated charge?',
                  'Please call on arrival',
                ]
            ).map((chip) => (
              <button
                key={chip}
                type="button"
                disabled={
                  !conversationId || sendMutation.isPending || uploadingVoice
                }
                onClick={() => setDraft(chip)}
                className="shrink-0 rounded-full border border-border bg-muted/50 px-3 py-1 text-xs font-medium text-foreground transition-colors hover:bg-muted disabled:opacity-50"
              >
                {chip}
              </button>
            ))}
          </div>
          {isRecording ? (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/5 px-3 py-2">
              <div className="flex items-center gap-2 text-sm font-medium text-destructive">
                <span className="size-2.5 animate-pulse rounded-full bg-destructive" />
                <span>Recording voice · {formatDuration(recordingSec)}</span>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={cancelRecording}
                  aria-label="Cancel voice recording"
                >
                  <X className="size-4" />
                  <span className="ml-1">Cancel</span>
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={sendVoiceRecording}
                  aria-label="Send voice message"
                >
                  <Square className="mr-1.5 size-3.5 fill-current" />
                  Send
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="icon"
                variant="outline"
                aria-label="Record voice message"
                className="size-11 shrink-0 rounded-xl"
                onClick={() => void startRecording()}
                disabled={
                  !conversationId || uploadingVoice || sendMutation.isPending
                }
              >
                {uploadingVoice ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Mic className="size-4" />
                )}
              </Button>
              <Input
                lang={language === 'hi' ? 'hi' : 'en'}
                aria-label={`Message ${firstName}`}
                placeholder={
                  language === 'hi'
                    ? `${firstName} को संदेश लिखें…`
                    : `Message ${firstName}…`
                }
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
                className="size-11 shrink-0 rounded-xl"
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
          )}
        </div>
      </div>
    </main>
  );
}
