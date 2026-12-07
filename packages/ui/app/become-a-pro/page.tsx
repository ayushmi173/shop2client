'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Button,
  Card,
  CardContent,
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  Input,
  Select,
} from '@/components/design/ui';

const benefits = [
  {
    title: 'Set your own rates',
    body: 'Choose your hourly rate and minimum visit charge.',
  },
  {
    title: 'Build trust',
    body: 'Identity and skill checks help build trust.',
  },
  {
    title: 'Choose your schedule',
    body: 'Show people when you are available.',
  },
];

const services = [
  { value: 'Plumber', label: 'Plumber' },
  { value: 'Electrician', label: 'Electrician' },
  { value: 'Home cleaner', label: 'Home cleaner' },
  { value: 'Carpenter', label: 'Carpenter' },
];

export default function BecomeAProPage() {
  const router = useRouter();
  const [mobile, setMobile] = useState('');
  const [service, setService] = useState('Plumber');

  const handleRequest = () => {
    const params = new URLSearchParams();
    if (mobile.trim()) params.set('phone', mobile.trim());
    if (service) params.set('profession', service);
    router.push(`/worker/register${params.size ? `?${params.toString()}` : ''}`);
  };

  return (
    <main className="mx-auto grid w-full max-w-7xl grid-cols-1 items-start gap-10 px-4 py-10 sm:px-8 lg:grid-cols-2">
      <section className="flex flex-col gap-8">
        <div className="flex flex-col gap-4">
          <p className="text-sm font-semibold tracking-wide text-primary">
            FOR LOCAL PROFESSIONALS
          </p>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            Build your local business with MistriPe
          </h1>
          <p className="text-lg text-muted-foreground">
            Get discovered by people nearby and stay in control of your schedule.
          </p>
        </div>
        <div className="flex flex-col gap-6">
          {benefits.map((benefit) => (
            <div
              key={benefit.title}
              className="flex flex-col gap-1 border-l-2 border-border pl-4"
            >
              <h2 className="text-base font-semibold">{benefit.title}</h2>
              <p className="text-sm text-muted-foreground">{benefit.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-5">
        <Card className="overflow-hidden rounded-xl">
          <img
            alt="Indian electrician safely checking an electrical panel in a Bengaluru apartment"
            src="/assets/generated/2cb8e90d-569f-40d1-bb10-49b84641d14a.jpg"
            className="h-72 w-full object-cover"
          />
        </Card>
        <Card className="rounded-xl">
          <CardContent className="flex flex-col gap-5 p-6">
            <FieldGroup className="flex flex-col gap-5">
              <Field className="flex flex-col gap-2">
                <FieldLabel htmlFor="mobile">Mobile number</FieldLabel>
                <div className="flex h-9 w-full items-center rounded-lg border border-input bg-background shadow-xs focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/30">
                  <span className="flex h-full items-center border-r border-input px-3 text-sm text-muted-foreground">
                    +91
                  </span>
                  <input
                    id="mobile"
                    type="tel"
                    inputMode="numeric"
                    value={mobile}
                    onChange={(event) => setMobile(event.target.value)}
                    placeholder="10-digit mobile number"
                    className="h-full flex-1 bg-transparent px-3 text-sm outline-none placeholder:text-muted-foreground"
                  />
                </div>
              </Field>
              <Field className="flex flex-col gap-2">
                <FieldLabel htmlFor="service">Select service</FieldLabel>
                <Select
                  id="service"
                  value={service}
                  onChange={(event) => setService(event.target.value)}
                  options={services}
                  className="h-10"
                />
              </Field>
            </FieldGroup>
            <FieldDescription>
              This is a sample prototype. No message will be sent.
            </FieldDescription>
            <Button type="button" onClick={handleRequest}>
              Request onboarding link
            </Button>
          </CardContent>
        </Card>
      </section>
    </main>
  );
}
