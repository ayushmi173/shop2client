'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ChevronLeft } from 'lucide-react';
import { Button, Card, CardContent } from '@/components/design/ui';
import { cn } from '@/lib/utils';

const customerSteps = [
  {
    title: 'Find a nearby professional',
    body: 'Compare verified professionals and their rates.',
  },
  {
    title: 'Connect or book',
    body: 'Message or call, or book a time that works for you.',
  },
  {
    title: 'Agree before work begins',
    body: 'Agree on the job and price with your professional before work starts.',
  },
];

const proSteps = [
  {
    title: 'Create your profile',
    body: 'Introduce your services to people nearby.',
  },
  {
    title: 'Complete your checks',
    body: 'Complete identity and skill checks to build trust.',
  },
  {
    title: 'Set your schedule and rates',
    body: 'Receive local requests that fit your availability. Work is not guaranteed.',
  },
];

export default function HowItWorksPage() {
  const [tab, setTab] = useState<'customer' | 'professional'>('customer');
  const steps = tab === 'customer' ? customerSteps : proSteps;

  return (
    <main className="mx-auto max-w-6xl px-4 pb-10 pt-3 sm:px-8 sm:py-12">
      <header className="relative mb-5 flex h-12 items-center justify-between border-b border-border lg:hidden">
        <Link href="/" className="flex h-11 items-center gap-1 text-primary">
          <ChevronLeft className="size-5" />
          <span className="text-sm">Home</span>
        </Link>
        <h1 className="absolute left-1/2 -translate-x-1/2 text-base font-semibold">
          How it works
        </h1>
        <span aria-hidden="true" className="w-16" />
      </header>

      <section className="mx-auto flex max-w-5xl flex-col items-start text-left sm:items-center sm:text-center">
        <p className="text-sm font-semibold tracking-wider text-primary">
          A CLEARER WAY TO GET THINGS DONE
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:mt-4 sm:text-4xl">
          Good help, made simple.
        </h1>
        <p className="mt-2 max-w-2xl text-base text-muted-foreground sm:mt-4 sm:text-lg">
          A simple, transparent way to connect with trusted local help—from the
          first search to agreeing on the work.
        </p>

        <div className="mt-8 grid w-full max-w-md grid-cols-2 rounded-lg border border-border bg-muted p-1">
          {(['customer', 'professional'] as const).map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setTab(value)}
              className={cn(
                'rounded-md px-4 py-2 text-sm font-medium capitalize transition-colors',
                tab === value
                  ? 'bg-background text-foreground shadow-sm'
                  : 'text-muted-foreground',
              )}
            >
              {value}
            </button>
          ))}
        </div>

        <div className="mt-7 grid w-full gap-3 text-left sm:gap-6 md:grid-cols-3">
          {steps.map((step, index) => (
            <Card
              key={step.title}
              className="h-full border-border bg-card shadow-sm"
            >
              <CardContent className="flex gap-4 pt-6">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-semibold text-accent-foreground">
                  {index + 1}
                </span>
                <div className="flex min-w-0 flex-col gap-1">
                  <h2 className="text-base font-semibold sm:text-lg">
                    {step.title}
                  </h2>
                  <p className="text-sm text-muted-foreground sm:text-base">
                    {step.body}
                  </p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="mt-8 w-full max-w-2xl rounded-lg border border-border bg-muted px-6 py-4 text-sm text-muted-foreground">
          Direct calls don&apos;t require booking payment.
        </div>

        <Link href="/workers" className="w-full sm:w-auto">
          <Button className="mt-6 h-11 w-full sm:w-auto">
            Find a professional
          </Button>
        </Link>
      </section>
    </main>
  );
}
