'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Lightbulb,
  Loader2,
  Mic,
  Pause,
  Play,
  ShieldAlert,
  Sparkles,
  Square,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import { api } from '@/lib/api';
import { compressImageFile } from '@/lib/image-compress';
import { useLanguageStore } from '@/stores/language';
import { AiLanguageToggle } from '@/components/ai/ai-language-toggle';
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/design/ui';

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
    sampleSize: number;
    basis: string;
  } | null;
  jobSpec?: {
    title: string;
    description: string;
    urgency: 'NORMAL' | 'URGENT' | 'EMERGENCY';
    checklist: string[];
  } | null;
  troubleshooting?: {
    id: string;
    professionSlug: string;
    caution: string | null;
    steps: Array<{ title: string; detail: string }>;
    followUp: string;
  } | null;
  troubleshootingNote?: string | null;
  safetyMessage: string | null;
  provider: 'rules' | 'ollama';
  usedFallback: boolean;
  transcript?: string | null;
  photoSummary?: string | null;
  photo?: string | null;
}

const MAX_AUDIO_SECONDS = 60;

const WAVEFORM_BARS = [
  35, 65, 45, 85, 55, 95, 70, 40, 80, 60, 90, 50, 75, 45, 85, 65, 50, 75, 40,
  60, 80, 55, 70, 45,
];

const formatDuration = (seconds: number) => {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
};

const EXAMPLES = [
  'Bathroom ka tap leak ho raha hai',
  'कमरे का पंखा नहीं चल रहा',
  'My AC is not cooling',
];

export default function AiIntakePage() {
  const language = useLanguageStore((state) => state.language);
  const isHindi = language === 'hi';
  const [text, setText] = useState('');
  const [result, setResult] = useState<IntakeResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [photo, setPhoto] = useState<string | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [audio, setAudio] = useState<{
    base64: string;
    mime: string;
    duration: number;
  } | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playTime, setPlayTime] = useState(0);
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const recordSecondsRef = useRef(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const stopStream = () => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  };

  useEffect(() => () => stopStream(), []);

  useEffect(() => {
    if (!recording) return;
    const timer = setInterval(() => {
      setRecordSeconds((seconds) => {
        const next = seconds + 1;
        recordSecondsRef.current = next;
        if (next >= MAX_AUDIO_SECONDS) {
          recorderRef.current?.stop();
          return MAX_AUDIO_SECONDS;
        }
        return next;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [recording]);

  const pickPhoto = async (file: File | undefined) => {
    if (!file || photoBusy) return;
    setError('');
    setPhotoBusy(true);
    try {
      setPhoto(await compressImageFile(file, 'site'));
    } catch {
      setError('Could not read that photo. Try another one.');
    } finally {
      setPhotoBusy(false);
    }
  };

  const startRecording = async () => {
    setError('');
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setError('This browser cannot record audio. Type the problem instead.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mime = MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : 'audio/mp4';
      const recorder = new MediaRecorder(stream, { mimeType: mime });
      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: mime });
        stopStream();
        setRecording(false);
        if (blob.size === 0) return;
        const duration = Math.max(1, recordSecondsRef.current);
        const reader = new FileReader();
        reader.onload = () => {
          const dataUrl = String(reader.result || '');
          const base64 = dataUrl.split(',')[1] ?? '';
          if (base64) {
            setIsPlaying(false);
            setPlayTime(0);
            setAudio({ base64, mime, duration });
          }
        };
        reader.readAsDataURL(blob);
      };
      recorderRef.current = recorder;
      recordSecondsRef.current = 0;
      setRecordSeconds(0);
      setRecording(true);
      recorder.start();
    } catch {
      stopStream();
      setRecording(false);
      setError('The microphone is blocked. Allow it or type the problem.');
    }
  };

  const stopRecording = () => {
    recorderRef.current?.stop();
  };

  const canSubmit = text.trim().length >= 3 || Boolean(photo) || Boolean(audio);

  const interpret = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canSubmit || loading) return;
    setLoading(true);
    setError('');
    setResult(null);
    try {
      const endpoint =
        photo || audio ? '/api/v1/ai/intake/media' : '/api/v1/ai/intake';
      const response = await api.post<IntakeResult>(endpoint, {
        ...(text.trim() ? { text: text.trim() } : {}),
        ...(photo ? { photo } : {}),
        ...(audio ? { audio: audio.base64, audioMime: audio.mime } : {}),
        language,
      });
      if (!response.data) throw new Error('No suggestion was returned.');
      setResult(response.data);
    } catch (requestError: any) {
      setError(
        requestError?.error?.message ||
          'Could not understand that yet. Try browsing services.',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="mx-auto min-h-[70vh] w-full max-w-3xl px-4 py-8 sm:px-8 sm:py-12">
      <Link
        href="/"
        className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-primary"
      >
        <ArrowLeft className="size-4" />
        Back home
      </Link>

      <div className="mt-8 flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
        <Sparkles className="size-6" />
      </div>
      <p className="mt-5 text-xs font-semibold uppercase tracking-[0.16em] text-primary">
        MistriPe AI
      </p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
        {isHindi ? 'क्या ठीक करवाना है?' : 'What needs fixing?'}
      </h1>
      <p className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground sm:text-base">
        {isHindi
          ? 'अपने शब्दों में समस्या बताइए। हिंदी, Hinglish और English सभी चलेंगे — जवाब आपकी चुनी भाषा में मिलेगा।'
          : 'Describe the problem in your own words. Hindi, Hinglish, and English are welcome.'}
      </p>

      {/* Pick the reply language before asking anything */}
      <AiLanguageToggle className="mt-5" />

      <form onSubmit={interpret} className="mt-7">
        <label htmlFor="problem-description" className="sr-only">
          Describe the service problem
        </label>
        <textarea
          id="problem-description"
          value={text}
          onChange={(event) => setText(event.target.value.slice(0, 600))}
          maxLength={600}
          rows={5}
          placeholder={
            isHindi
              ? 'उदाहरण: बाथरूम का नल लीक हो रहा है…'
              : 'For example: bathroom ka tap leak ho raha hai…'
          }
          className="w-full resize-y rounded-2xl border border-border bg-card p-4 text-base leading-6 outline-none transition focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
        />
        <div className="mt-1 text-right text-xs text-muted-foreground">
          {text.length}/600
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {EXAMPLES.map((example) => (
            <button
              key={example}
              type="button"
              onClick={() => setText(example)}
              className="rounded-full border border-border bg-card px-3 py-2 text-xs text-muted-foreground transition hover:border-primary/40 hover:text-foreground"
            >
              {example}
            </button>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <label
            className={`inline-flex cursor-pointer items-center gap-2 rounded-full border px-3 py-2 text-xs font-medium transition ${
              photoBusy
                ? 'border-border text-muted-foreground'
                : 'border-border bg-card hover:border-primary/40'
            }`}
          >
            <Camera className="size-4" />
            {photoBusy
              ? 'Adding photo…'
              : photo
              ? 'Change photo'
              : 'Add a photo'}
            <input
              type="file"
              accept="image/*"
              capture="environment"
              disabled={loading || photoBusy}
              className="sr-only"
              onChange={(event) => void pickPhoto(event.target.files?.[0])}
            />
          </label>

          {recording ? (
            <button
              type="button"
              onClick={stopRecording}
              className="inline-flex items-center gap-2 rounded-full border border-destructive/40 bg-destructive/10 px-3.5 py-2 text-xs font-medium text-destructive transition hover:bg-destructive/15"
            >
              <span className="size-2 animate-pulse rounded-full bg-destructive" />
              <Square className="size-3.5 fill-current" />
              <span>Stop · {formatDuration(recordSeconds)}</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={loading}
              onClick={() => void startRecording()}
              className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-2 text-xs font-medium transition hover:border-primary/40 disabled:opacity-50"
            >
              <Mic className="size-4" />
              {audio ? 'Record again' : 'Speak instead'}
            </button>
          )}
        </div>

        {audio && !recording && (
          <div className="mt-3 rounded-xl border border-primary/25 bg-gradient-to-r from-primary/5 via-card to-card p-3.5 shadow-sm">
            <audio
              ref={audioRef}
              src={`data:${audio.mime};base64,${audio.base64}`}
              onTimeUpdate={(e) => setPlayTime(e.currentTarget.currentTime)}
              onEnded={() => {
                setIsPlaying(false);
                setPlayTime(0);
              }}
              className="hidden"
            />
            <div className="flex items-center gap-3">
              <button
                type="button"
                aria-label={isPlaying ? 'Pause voice note' : 'Play voice note'}
                onClick={() => {
                  const el = audioRef.current;
                  if (!el) return;
                  if (isPlaying) {
                    el.pause();
                    setIsPlaying(false);
                  } else {
                    void el.play();
                    setIsPlaying(true);
                  }
                }}
                className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm transition hover:bg-primary/90 active:scale-95"
              >
                {isPlaying ? (
                  <Pause className="size-4 fill-current" />
                ) : (
                  <Play className="ml-0.5 size-4 fill-current" />
                )}
              </button>

              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-foreground">
                      Voice note
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-medium text-primary">
                      <span className="size-1.5 rounded-full bg-primary" />
                      Ready
                    </span>
                  </div>
                  <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                    {isPlaying || playTime > 0
                      ? `${formatDuration(playTime)} / ${formatDuration(
                          audio.duration,
                        )}`
                      : formatDuration(audio.duration)}
                  </span>
                </div>

                <div
                  className="mt-2 flex h-5 items-center gap-1"
                  aria-hidden="true"
                >
                  {WAVEFORM_BARS.map((height, idx) => {
                    const progress =
                      audio.duration > 0 ? playTime / audio.duration : 0;
                    const barRatio = idx / WAVEFORM_BARS.length;
                    const active = isPlaying
                      ? barRatio <= progress
                      : playTime > 0 && barRatio <= progress;
                    return (
                      <span
                        key={idx}
                        style={{ height: `${height}%` }}
                        className={`flex-1 rounded-full transition-colors duration-150 ${
                          active ? 'bg-primary' : 'bg-primary/25'
                        }`}
                      />
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                aria-label="Remove the voice note"
                onClick={() => {
                  audioRef.current?.pause();
                  setIsPlaying(false);
                  setPlayTime(0);
                  setAudio(null);
                }}
                className="flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive"
              >
                <Trash2 className="size-4" />
              </button>
            </div>
          </div>
        )}

        {photo && (
          <div className="mt-3 flex items-start gap-3 rounded-xl border border-border/60 bg-card p-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={photo}
              alt="The problem you reported"
              className="size-20 rounded-lg object-cover"
            />
            <div className="min-w-0 text-xs text-muted-foreground">
              <p className="font-medium text-foreground">Photo added</p>
              <p className="mt-1">
                It goes with the booking so the professional knows what to
                expect.
              </p>
              <button
                type="button"
                onClick={() => setPhoto(null)}
                className="mt-1 font-medium text-primary hover:underline"
              >
                Remove photo
              </button>
            </div>
          </div>
        )}

        <Button
          type="submit"
          disabled={!canSubmit || loading}
          className="mt-5 w-full sm:w-auto"
        >
          {loading ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Sparkles className="size-4" />
          )}
          {loading ? 'Understanding…' : 'Help me find the right pro'}
        </Button>
        <p className="mt-3 text-center text-xs text-muted-foreground sm:text-left">
          Your description is used to suggest a service; it isn’t saved as an AI
          chat.
        </p>
      </form>

      {error && (
        <p
          role="alert"
          className="mt-5 rounded-xl border border-destructive/20 bg-destructive/5 p-4 text-sm text-destructive"
        >
          {error}
        </p>
      )}

      {result && (
        <Card className="mt-8">
          <CardHeader>
            <div className="flex items-center justify-between gap-3">
              <CardTitle className="text-base">Suggested match</CardTitle>
              <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
                {result.provider === 'ollama' ? 'Local AI' : 'Smart match'}
              </span>
            </div>
            <CardDescription>{result.summary}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-lg bg-muted/60 p-3">
              <p className="text-xs font-medium text-muted-foreground">
                You described
              </p>
              <p className="mt-1 text-sm">
                {result.transcript || text || 'The photo below'}
              </p>
              {result.transcript && (
                <p className="mt-1 text-xs text-muted-foreground">
                  From your voice note
                </p>
              )}
              {result.photoSummary && (
                <p className="mt-2 text-xs text-muted-foreground">
                  Photo: {result.photoSummary}
                </p>
              )}
            </div>
            {result.profession ? (
              <div className="flex items-center gap-2 text-lg font-semibold">
                <Wrench className="size-5 text-primary" />
                {result.profession.name}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                I’m not sure which service fits yet. Add a little detail or
                browse services.
              </p>
            )}
            {result.urgency !== 'NORMAL' && (
              <div
                className={`flex gap-3 rounded-xl p-4 text-sm ${
                  result.urgency === 'EMERGENCY'
                    ? 'bg-destructive/10 text-destructive'
                    : 'bg-amber-50 text-amber-900'
                }`}
              >
                {result.urgency === 'EMERGENCY' && (
                  <ShieldAlert className="mt-0.5 size-5 shrink-0" />
                )}
                <p>
                  {result.safetyMessage ||
                    'This may need prompt attention. Confirm availability and timing directly with the professional.'}
                </p>
                {result.urgency === 'EMERGENCY' && (
                  <a
                    href="tel:112"
                    className="shrink-0 font-semibold underline"
                  >
                    Call 112
                  </a>
                )}
              </div>
            )}
            {result.priceBand && (
              <div className="rounded-xl border border-primary/20 bg-primary/[0.04] p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-primary">
                  Estimated local price range
                </p>
                <p className="mt-1 text-xl font-bold tracking-tight">
                  ₹{result.priceBand.min} – ₹{result.priceBand.max}{' '}
                  <span className="text-sm font-normal text-muted-foreground">
                    / {result.priceBand.unit}
                  </span>
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Median ₹{result.priceBand.median} · {result.priceBand.basis}
                </p>
              </div>
            )}
            {result.troubleshooting && (
              <section
                aria-labelledby="troubleshooting-heading"
                className="rounded-xl border border-emerald-200/70 bg-emerald-50/50 p-4"
              >
                <div className="flex items-center gap-2 text-sm font-semibold text-emerald-900">
                  <Lightbulb className="size-4 shrink-0" />
                  <h2 id="troubleshooting-heading">
                    Try these safe steps first
                  </h2>
                </div>
                <p className="mt-1 text-xs leading-5 text-emerald-900/75">
                  General AI suggestions, not a diagnosis. Stop if anything
                  feels unsafe.
                </p>
                {result.troubleshooting.caution && (
                  <p className="mt-3 flex gap-2 rounded-lg bg-amber-50 p-3 text-xs leading-5 text-amber-900">
                    <ShieldAlert className="mt-0.5 size-4 shrink-0" />
                    {result.troubleshooting.caution}
                  </p>
                )}
                <ol className="mt-4 space-y-3">
                  {result.troubleshooting.steps.map((step, index) => (
                    <li key={step.title} className="flex gap-3">
                      <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-emerald-600/10 text-xs font-semibold text-emerald-800">
                        {index + 1}
                      </span>
                      <span className="min-w-0">
                        <span className="block text-sm font-medium text-foreground">
                          {step.title}
                        </span>
                        <span className="mt-0.5 block text-xs leading-5 text-muted-foreground">
                          {step.detail}
                        </span>
                      </span>
                    </li>
                  ))}
                </ol>
                <p className="mt-4 rounded-lg bg-emerald-600/10 p-3 text-xs font-medium leading-5 text-emerald-900">
                  {result.troubleshooting.followUp}
                </p>
              </section>
            )}
            {!result.troubleshooting && result.troubleshootingNote && (
              <p className="rounded-xl border border-border bg-muted/40 p-4 text-xs leading-5 text-muted-foreground">
                {result.troubleshootingNote}
              </p>
            )}
            {result.questions.map((question) => (
              <p key={question} className="text-sm text-muted-foreground">
                {question}
              </p>
            ))}
            <div className="flex flex-col flex-wrap gap-3 pt-1 sm:flex-row">
              <Button asChild className="flex-1">
                <Link
                  href={
                    result.profession
                      ? `/workers?profession=${encodeURIComponent(
                          result.profession.slug,
                        )}`
                      : '/workers'
                  }
                  onClick={() => {
                    try {
                      sessionStorage.setItem(
                        'mistripe:ai-job-draft',
                        result.summary,
                      );
                      if (result.jobSpec) {
                        sessionStorage.setItem(
                          'mistripe:ai-job-spec',
                          JSON.stringify(result.jobSpec),
                        );
                      }
                      if (photo) {
                        sessionStorage.setItem('mistripe:ai-site-photo', photo);
                      }
                    } catch {
                      // Search and booking still work if browser storage is unavailable.
                    }
                  }}
                >
                  {result.profession
                    ? `See ${result.profession.name}s`
                    : 'Browse all services'}
                  <ArrowRight className="size-4" />
                </Link>
              </Button>
              {result.profession && (
                <Button asChild variant="secondary" className="flex-1">
                  <Link
                    href={`/requests/new?profession=${encodeURIComponent(
                      result.profession.id,
                    )}&professionName=${encodeURIComponent(
                      result.profession.name,
                    )}`}
                    onClick={() => {
                      try {
                        sessionStorage.setItem(
                          'mistripe:ai-job-draft',
                          result.summary,
                        );
                        if (result.jobSpec) {
                          sessionStorage.setItem(
                            'mistripe:ai-job-spec',
                            JSON.stringify(result.jobSpec),
                          );
                        }
                        if (photo) {
                          sessionStorage.setItem(
                            'mistripe:ai-site-photo',
                            photo,
                          );
                        }
                      } catch {
                        // Ignore storage failures.
                      }
                    }}
                  >
                    Broadcast to nearby pros
                  </Link>
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                onClick={() => setResult(null)}
              >
                Edit description
              </Button>
              {result.profession && (
                <Button asChild variant="outline">
                  <Link
                    href="/workers"
                    onClick={() => {
                      try {
                        sessionStorage.setItem(
                          'mistripe:ai-job-draft',
                          result.summary,
                        );
                        if (result.jobSpec) {
                          sessionStorage.setItem(
                            'mistripe:ai-job-spec',
                            JSON.stringify(result.jobSpec),
                          );
                        }
                      } catch {
                        // Browse is still available without session storage.
                      }
                    }}
                  >
                    Choose another service
                  </Link>
                </Button>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              This is a suggestion, not a diagnosis. Review the professional’s
              details and confirm the job scope together.
            </p>
          </CardContent>
        </Card>
      )}
    </main>
  );
}
