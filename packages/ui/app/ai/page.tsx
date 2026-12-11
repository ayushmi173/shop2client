'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  Loader2,
  ShieldAlert,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { api } from '@/lib/api';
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
  safetyMessage: string | null;
  provider: 'rules' | 'ollama';
  usedFallback: boolean;
}

const EXAMPLES = [
  'Bathroom ka tap leak ho raha hai',
  'कमरे का पंखा नहीं चल रहा',
  'My AC is not cooling',
];

export default function AiIntakePage() {
  const [text, setText] = useState('');
  const [result, setResult] = useState<IntakeResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const interpret = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (text.trim().length < 3 || loading) return;
    setLoading(true);
    setError('');
    setResult(null);
    try {
      const response = await api.post<IntakeResult>('/api/v1/ai/intake', {
        text: text.trim(),
        language: 'auto',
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
        What needs fixing?
      </h1>
      <p className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground sm:text-base">
        Describe the problem in your own words. Hindi, Hinglish, and English are
        welcome.
      </p>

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
          placeholder="For example: bathroom ka tap leak ho raha hai…"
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
        <Button
          type="submit"
          disabled={text.trim().length < 3 || loading}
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
              <p className="mt-1 text-sm">{text}</p>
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
