'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Button, Card, CardContent } from '@/components/design/ui';
import { cn } from '@/lib/utils';

const customerSteps = [
  { title: 'Find a nearby professional', body: 'Compare verified professionals and their rates.' },
  { title: 'Connect or book', body: 'Message or call, or book a time that works for you.' },
  { title: 'Agree before work begins', body: 'Agree on the job and price with your professional before work starts.' },
];

const proSteps = [
  { title: 'Create your profile', body: 'Introduce your services to people nearby.' },
  { title: 'Complete your checks', body: 'Complete identity and skill checks to build trust.' },
  { title: 'Set your schedule and rates', body: 'Receive local requests that fit your availability. Work is not guaranteed.' },
];

export default function HowItWorksPage() {
  const [tab, setTab] = useState<'customer' | 'professional'>('customer');
  const steps = tab === 'customer' ? customerSteps : proSteps;

  return (
    <main className="mx-auto max-w-6xl px-4 py-12 sm:px-8">
      <section className="mx-auto flex max-w-5xl flex-col items-center text-center">
        <p className="text-sm font-semibold tracking-wider text-primary">
          A CLEARER WAY TO GET THINGS DONE
        </p>
        <h1 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">Good help, made simple.</h1>
        <p className="mt-4 max-w-2xl text-lg text-muted-foreground">
          A simple, transparent way to connect with trusted local help—from the first search to
          agreeing on the work.
        </p>

        <div className="mt-8 grid w-full max-w-md grid-cols-2 rounded-lg border border-border bg-muted p-1">
          {(['customer', 'professional'] as const).map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setTab(value)}
              className={cn(
                'rounded-md px-4 py-2 text-sm font-medium capitalize transition-colors',
                tab === value ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground',
              )}
            >
              {value}
            </button>
          ))}
        </div>

        <div className="mt-8 grid w-full gap-6 text-left md:grid-cols-3">
          {steps.map((step, index) => (
            <Card key={step.title} className="h-full border-border bg-card shadow-sm">
              <CardContent className="pt-6">
                <p className="inline-block rounded-md bg-primary/10 px-2 py-1 text-sm font-semibold text-primary">
                  {String(index + 1).padStart(2, '0')}
                </p>
                <h2 className="mt-4 text-xl font-semibold">{step.title}</h2>
                <p className="mt-3 text-muted-foreground">{step.body}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="mt-8 w-full max-w-2xl rounded-lg border border-border bg-muted px-6 py-4 text-sm text-muted-foreground">
          Direct calls don&apos;t require booking payment.
        </div>

        <Link href="/workers">
          <Button className="mt-6">Find a professional</Button>
        </Link>
      </section>
    </main>
  );
}
