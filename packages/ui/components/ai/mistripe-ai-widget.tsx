'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  ArrowRight,
  Camera,
  Loader2,
  Mic,
  Send,
  Sparkles,
  Square,
  Wrench,
  X,
} from 'lucide-react';
import { api } from '@/lib/api';
import { compressImageFile } from '@/lib/image-compress';
import { useLanguageStore } from '@/stores/language';
import { AiLanguageToggle } from './ai-language-toggle';
import { Button } from '@/components/design/ui';

interface IntakeResult {
  professionSlug: string | null;
  confidenceBand: 'LOW' | 'MEDIUM' | 'HIGH';
  summary: string;
  urgency: 'NORMAL' | 'URGENT' | 'EMERGENCY';
  questions: string[];
  profession: { id: string; name: string; slug: string } | null;
  priceBand?: {
    min: number;
    max: number;
    median: number;
    unit: 'visit' | 'hour';
  } | null;
  troubleshooting?: {
    id: string;
    professionSlug: string;
    caution: string | null;
    steps: Array<{ title: string; detail: string }>;
    followUp: string;
  } | null;
  troubleshootingNote?: string | null;
}

interface ChatEntry {
  id: string;
  role: 'user' | 'assistant';
  text?: string;
  result?: IntakeResult;
  error?: string;
}

const QUICK_PROMPTS = [
  'Bathroom ka tap leak ho raha hai',
  'कमरे का पंखा नहीं चल रहा',
  'My AC is not cooling',
];

export function MistripeAiWidget() {
  const pathname = usePathname();
  const language = useLanguageStore((state) => state.language);
  const isHindi = language === 'hi';
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [recording, setRecording] = useState(false);
  const [photoBase64, setPhotoBase64] = useState<string | null>(null);
  const [entries, setEntries] = useState<ChatEntry[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: isHindi
        ? 'नमस्ते! बताइए क्या ठीक करवाना है (हिंदी, English, या Hinglish) या फ़ोटो/वॉइस नोट भेजिए — मैं सही प्रो से मिलाऊँगा।'
        : 'Hi! Tell me what needs fixing (English, Hindi, or Hinglish) or send a photo/voice note — I’ll match you with the right pro.',
    },
  ]);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  // On a phone the panel covers the screen like a bottom sheet, so stop the
  // page behind it from scrolling while it is open.
  useEffect(() => {
    if (!open) return;
    if (!window.matchMedia('(max-width: 639px)').matches) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  // Keep the greeting in the currently chosen reply language.
  useEffect(() => {
    setEntries((prev) =>
      prev.map((entry) =>
        entry.id === 'welcome'
          ? {
              ...entry,
              text: isHindi
                ? 'नमस्ते! बताइए क्या ठीक करवाना है (हिंदी, English, या Hinglish) या फ़ोटो/वॉइस नोट भेजिए — मैं सही प्रो से मिलाऊँगा।'
                : 'Hi! Tell me what needs fixing (English, Hindi, or Hinglish) or send a photo/voice note — I’ll match you with the right pro.',
            }
          : entry,
      ),
    );
  }, [isHindi]);

  if (pathname === '/ai' || pathname?.startsWith('/admin')) {
    return null;
  }

  const submitQuery = async (
    overrideText?: string,
    audio?: { base64: string; mime: string },
  ) => {
    const text = (overrideText ?? input).trim();
    if (!text && !photoBase64 && !audio) return;
    if (loading) return;

    const userLabel = text || (audio ? '🎤 Voice note' : '📷 Photo uploaded');
    setEntries((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, role: 'user', text: userLabel },
    ]);
    setInput('');
    const currentPhoto = photoBase64;
    setPhotoBase64(null);
    setLoading(true);

    try {
      const endpoint =
        currentPhoto || audio ? '/api/v1/ai/intake/media' : '/api/v1/ai/intake';
      const payload =
        currentPhoto || audio
          ? {
              text: text || undefined,
              photo: currentPhoto || undefined,
              audio: audio?.base64,
              audioMime: audio?.mime,
              language,
            }
          : { text, language };

      const res = await api.post<IntakeResult>(endpoint, payload);
      if (res.success && res.data) {
        setEntries((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            result: res.data,
          },
        ]);
      }
    } catch (err: any) {
      setEntries((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          error:
            err?.error?.message ||
            'Could not process that right now. Please try again.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handlePhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFile(file, 'document');
      setPhotoBase64(dataUrl);
    } catch {
      // Ignore invalid image
    }
  };

  const toggleVoice = async () => {
    if (recording) {
      const rec = recorderRef.current;
      if (rec && rec.state !== 'inactive') {
        rec.stop();
      }
      setRecording(false);
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      const recorder = new MediaRecorder(stream);
      recorderRef.current = recorder;
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        streamRef.current?.getTracks().forEach((t) => t.stop());
        const mime = recorder.mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: mime });
        const reader = new FileReader();
        reader.onloadend = () => {
          const result = String(reader.result || '');
          const base64 = result.includes(',') ? result.split(',')[1] : result;
          if (base64) {
            void submitQuery(undefined, { base64, mime: mime.split(';')[0] });
          }
        };
        reader.readAsDataURL(blob);
      };
      recorder.start();
      setRecording(true);
    } catch {
      // Mic permission denied
    }
  };

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(4.75rem+max(0.75rem,env(safe-area-inset-bottom)))] z-40 flex flex-col items-end gap-3 px-3 sm:inset-x-auto sm:bottom-5 sm:right-5 sm:block sm:p-0">
      {open && (
        <div className="pointer-events-auto mb-0 flex h-[min(78dvh,600px)] w-full flex-col overflow-hidden rounded-2xl border border-border bg-background shadow-2xl sm:mb-3 sm:h-[480px] sm:w-[350px]">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-border bg-primary px-4 py-3 text-primary-foreground">
            <div className="flex items-center gap-2.5">
              <div className="flex size-8 items-center justify-center rounded-full bg-white/15">
                <Sparkles className="size-4" />
              </div>
              <div>
                <p className="text-sm font-semibold leading-tight">
                  MistriPe AI
                </p>
                <p className="text-[11px] text-primary-foreground/80">
                  Smart service assistant
                </p>
              </div>
            </div>
            <button
              type="button"
              aria-label="Close AI assistant"
              onClick={() => setOpen(false)}
              className="rounded-full p-1 text-primary-foreground/80 hover:bg-white/15 hover:text-white"
            >
              <X className="size-4" />
            </button>
          </div>

          {/* Reply-language picker — chosen before the first question */}
          <div className="border-b border-border bg-muted/40 px-3.5 py-2">
            <AiLanguageToggle />
          </div>

          {/* Messages */}
          <div className="flex-1 space-y-3 overflow-y-auto overscroll-contain bg-muted/20 p-3.5">
            {entries.map((entry) => (
              <div
                key={entry.id}
                className={`flex ${
                  entry.role === 'user' ? 'justify-end' : 'justify-start'
                }`}
              >
                {entry.role === 'user' ? (
                  <div className="max-w-[82%] rounded-2xl rounded-br-sm bg-primary px-3.5 py-2 text-xs leading-5 text-primary-foreground">
                    {entry.text}
                  </div>
                ) : entry.error ? (
                  <div className="max-w-[88%] rounded-2xl rounded-bl-sm border border-destructive/30 bg-destructive/10 px-3.5 py-2 text-xs text-destructive">
                    {entry.error}
                  </div>
                ) : entry.result ? (
                  <div className="w-full max-w-[92%] space-y-2 rounded-2xl rounded-bl-sm border border-border bg-background p-3 shadow-xs">
                    <p className="text-xs leading-5 text-foreground">
                      {entry.result.summary}
                    </p>
                    {!entry.result.troubleshooting &&
                      entry.result.troubleshootingNote && (
                        <p className="rounded-lg bg-muted/60 px-2.5 py-1.5 text-[11px] leading-4 text-muted-foreground">
                          {entry.result.troubleshootingNote}
                        </p>
                      )}
                    {entry.result.troubleshooting && (
                      <div className="rounded-xl border border-emerald-200/70 bg-emerald-50/60 p-2.5">
                        <p className="text-[11px] font-semibold text-emerald-900">
                          Try these safe steps first
                        </p>
                        {entry.result.troubleshooting.caution && (
                          <p className="mt-1.5 rounded-md bg-amber-50 px-2 py-1.5 text-[10px] leading-4 text-amber-900">
                            {entry.result.troubleshooting.caution}
                          </p>
                        )}
                        <ol className="mt-2 space-y-1.5">
                          {entry.result.troubleshooting.steps.map(
                            (step, index) => (
                              <li
                                key={step.title}
                                className="flex gap-1.5 text-[11px] leading-4"
                              >
                                <span className="flex size-4 shrink-0 items-center justify-center rounded-full bg-emerald-600/10 text-[9px] font-semibold text-emerald-800">
                                  {index + 1}
                                </span>
                                <span className="min-w-0">
                                  <span className="block font-medium">
                                    {step.title}
                                  </span>
                                  <span className="mt-0.5 block text-[10px] leading-4 text-muted-foreground">
                                    {step.detail}
                                  </span>
                                </span>
                              </li>
                            ),
                          )}
                        </ol>
                        <p className="mt-2 text-[10px] leading-4 text-emerald-900/75">
                          {entry.result.troubleshooting.followUp}
                        </p>
                      </div>
                    )}
                    {entry.result.profession ? (
                      <div className="rounded-xl border border-primary/20 bg-primary/5 p-2.5">
                        <div className="flex items-center gap-2 text-xs font-semibold text-primary">
                          <Wrench className="size-3.5" />
                          <span>{entry.result.profession.name}</span>
                        </div>
                        {entry.result.priceBand && (
                          <p className="mt-1 text-[11px] text-muted-foreground">
                            Typical: ₹{entry.result.priceBand.min}–₹
                            {entry.result.priceBand.max} /{' '}
                            {entry.result.priceBand.unit}
                          </p>
                        )}
                        <Link
                          href={`/workers?profession=${entry.result.profession.slug}`}
                          onClick={() => setOpen(false)}
                          className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                        >
                          Find matching pros <ArrowRight className="size-3" />
                        </Link>
                      </div>
                    ) : (
                      <Link
                        href="/workers"
                        onClick={() => setOpen(false)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                      >
                        Browse all services <ArrowRight className="size-3" />
                      </Link>
                    )}
                  </div>
                ) : (
                  <div className="max-w-[88%] rounded-2xl rounded-bl-sm border border-border bg-background px-3.5 py-2.5 text-xs leading-5 text-foreground shadow-xs">
                    {entry.text}
                  </div>
                )}
              </div>
            ))}

            {loading && (
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Loader2 className="size-3.5 animate-spin" />
                <span>Finding the right pro…</span>
              </div>
            )}
          </div>

          {/* Quick prompts */}
          {entries.length <= 1 && (
            <div className="flex gap-1.5 overflow-x-auto border-t border-border bg-background px-3 py-2">
              {QUICK_PROMPTS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => void submitQuery(q)}
                  className="shrink-0 rounded-full border border-border bg-muted/50 px-2.5 py-1 text-[11px] font-medium text-foreground hover:bg-muted"
                >
                  {q}
                </button>
              ))}
            </div>
          )}

          {/* Composer */}
          <div className="border-t border-border bg-background p-2.5">
            {photoBase64 && (
              <div className="mb-1.5 flex items-center justify-between rounded-lg bg-muted/60 px-2.5 py-1 text-[11px]">
                <span>Photo attached</span>
                <button
                  type="button"
                  onClick={() => setPhotoBase64(null)}
                  className="text-muted-foreground hover:text-foreground"
                >
                  <X className="size-3.5" />
                </button>
              </div>
            )}
            <div className="flex items-center gap-1.5">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handlePhoto}
              />
              <Button
                type="button"
                size="icon"
                variant="ghost"
                aria-label="Attach photo"
                className="size-10 shrink-0 sm:size-9"
                disabled={loading}
                onClick={() => fileInputRef.current?.click()}
              >
                <Camera className="size-4" />
              </Button>
              <Button
                type="button"
                size="icon"
                variant={recording ? 'destructive' : 'ghost'}
                aria-label={recording ? 'Stop recording' : 'Record voice note'}
                className="size-10 shrink-0 sm:size-9"
                disabled={loading}
                onClick={() => void toggleVoice()}
              >
                {recording ? (
                  <Square className="size-3.5 fill-current" />
                ) : (
                  <Mic className="size-4" />
                )}
              </Button>
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void submitQuery();
                  }
                }}
                placeholder={isHindi ? 'समस्या बताइए' : 'Describe the problem'}
                className="h-11 min-w-0 flex-1 rounded-lg border border-input bg-background px-2.5 text-base outline-none focus:ring-1 focus:ring-ring sm:h-9 sm:text-xs"
              />
              <Button
                type="button"
                size="icon"
                aria-label="Send"
                className="size-10 shrink-0 sm:size-9"
                disabled={loading || (!input.trim() && !photoBase64)}
                onClick={() => void submitQuery()}
              >
                <Send className="size-3.5" />
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Chatbot Trigger */}
      <button
        type="button"
        aria-label={open ? 'Minimize MistriPe AI' : 'Open MistriPe AI'}
        onClick={() => setOpen((prev) => !prev)}
        className={`group pointer-events-auto relative h-14 w-14 items-center justify-center gap-2.5 rounded-full border border-white/15 bg-gradient-to-r from-primary to-primary/90 text-sm font-semibold text-primary-foreground shadow-xl shadow-primary/25 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-2xl hover:shadow-primary/35 active:scale-95 sm:flex sm:h-12 sm:w-auto sm:justify-start sm:pl-2.5 sm:pr-4 ${
          open ? 'hidden' : 'flex'
        }`}
      >
        <span className="flex size-7 items-center justify-center rounded-full bg-white/15 backdrop-blur-sm transition-transform duration-200 group-hover:scale-105">
          {open ? <X className="size-4" /> : <Sparkles className="size-4" />}
        </span>
        <span className="hidden tracking-tight sm:inline">Ask MistriPe AI</span>
      </button>
    </div>
  );
}
