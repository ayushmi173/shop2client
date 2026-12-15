'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ChevronLeft,
  ShieldCheck,
  WalletCards,
  CalendarDays,
} from 'lucide-react';
import { api } from '@/lib/api';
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
import { useAuthStore } from '@/stores/auth';
import {
  CountryCodeSelect,
  CountryFlag,
  DEFAULT_COUNTRY,
  formatE164,
  splitPhoneWithCountry,
  type CountryOption,
} from '@/components/ui/country-code-select';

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

const fallbackServices = [
  { value: 'Plumber', label: 'Plumber' },
  { value: 'Electrician', label: 'Electrician' },
  { value: 'Home cleaner', label: 'Home cleaner' },
  { value: 'Carpenter', label: 'Carpenter' },
];

export default function BecomeAProPage() {
  const router = useRouter();
  const { user, isAuthenticated, hydrated } = useAuthStore();
  const [mobile, setMobile] = useState('');
  const [country, setCountry] = useState<CountryOption>(DEFAULT_COUNTRY);
  const [service, setService] = useState('Plumber');
  const [services, setServices] = useState(fallbackServices);

  useEffect(() => {
    api
      .get<Array<{ name: string }>>('/api/v1/professions')
      .then((res) => {
        if (Array.isArray(res.data) && res.data.length > 0) {
          setServices(res.data.map((p) => ({ value: p.name, label: p.name })));
        }
      })
      .catch(() => {
        // Keep fallback services if offline.
      });
  }, []);

  // Use the phone on the signed-in account instead of asking again.
  const accountSplit =
    hydrated && isAuthenticated
      ? splitPhoneWithCountry(user?.phone ?? null)
      : null;
  const accountPhone = accountSplit?.digits ?? '';
  const effectiveCountry = accountPhone
    ? (accountSplit?.country ?? country)
    : country;
  const maxDigits = effectiveCountry.code === 'IN' ? 10 : 15;
  const digits =
    accountPhone || mobile.replace(/\D/g, '').slice(0, maxDigits);
  const mobileIsValid =
    effectiveCountry.code === 'IN'
      ? digits.length === 10
      : digits.length >= 7 && digits.length <= 15;

  const handleRequest = () => {
    if (!mobileIsValid) return;
    const params = new URLSearchParams();
    params.set('phone', formatE164(effectiveCountry.dial, digits));
    if (service) params.set('profession', service);
    router.push(`/worker/register?${params.toString()}`);
  };

  return (
    <main className="mx-auto grid w-full max-w-7xl grid-cols-1 items-start gap-6 px-4 pb-10 pt-3 sm:gap-10 sm:px-8 sm:py-10 lg:grid-cols-2">
      <section className="flex flex-col gap-6 sm:gap-8">
        <header className="relative flex h-12 items-center justify-between border-b border-border lg:hidden">
          <Link href="/" className="flex h-11 items-center gap-1 text-primary">
            <ChevronLeft className="size-5" />
            <span className="text-sm">Home</span>
          </Link>
          <h1 className="absolute left-1/2 -translate-x-1/2 text-base font-semibold">
            Become a pro
          </h1>
          <span aria-hidden="true" className="w-16" />
        </header>

        <img
          alt="Indian electrician safely checking an electrical panel in a Bengaluru apartment"
          src="/assets/generated/2cb8e90d-569f-40d1-bb10-49b84641d14a.jpg"
          className="h-48 w-full rounded-xl object-cover lg:hidden"
        />

        <div className="flex flex-col gap-3 sm:gap-4">
          <p className="text-sm font-semibold tracking-wide text-primary">
            FOR LOCAL PROFESSIONALS
          </p>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-4xl">
            Build your local business with MistriPe
          </h1>
          <p className="text-sm text-muted-foreground sm:text-lg">
            Get discovered by people nearby and stay in control of your
            schedule.
          </p>
        </div>
        <div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4 sm:gap-6 sm:border-0 sm:bg-transparent sm:p-0">
          {benefits.map((benefit, index) => (
            <div key={benefit.title} className="flex items-start gap-3">
              {
                [
                  <WalletCards
                    key="rates"
                    className="mt-0.5 size-5 shrink-0 text-primary"
                  />,
                  <ShieldCheck
                    key="trust"
                    className="mt-0.5 size-5 shrink-0 text-primary"
                  />,
                  <CalendarDays
                    key="schedule"
                    className="mt-0.5 size-5 shrink-0 text-primary"
                  />,
                ][index]
              }
              <div className="flex flex-col gap-1">
                <h2 className="text-sm font-semibold sm:text-base">
                  {benefit.title}
                </h2>
                <p className="text-sm text-muted-foreground">{benefit.body}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-5">
        <Card className="hidden overflow-hidden rounded-xl lg:block">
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
                {accountPhone ? (
                  <div className="flex h-11 w-full items-center rounded-lg border border-input bg-muted/40">
                    <span className="flex h-full items-center gap-1.5 border-r border-input px-3 text-sm text-muted-foreground">
                      <CountryFlag
                        code={effectiveCountry.code}
                        flag={effectiveCountry.flag}
                      />
                      {effectiveCountry.dial}
                    </span>
                    <span className="px-3 text-sm font-medium">
                      {accountPhone}
                    </span>
                  </div>
                ) : (
                  <div className="flex w-full items-center gap-2">
                    <CountryCodeSelect
                      value={country}
                      onChange={setCountry}
                    />
                    <input
                      id="mobile"
                      type="tel"
                      inputMode="numeric"
                      value={digits}
                      onChange={(event) =>
                        setMobile(
                          event.target.value
                            .replace(/\D/g, '')
                            .slice(0, country.code === 'IN' ? 10 : 15),
                        )
                      }
                      maxLength={country.code === 'IN' ? 10 : 15}
                      placeholder="10-digit mobile number"
                      className="h-11 min-w-0 flex-1 rounded-md border border-input bg-background px-3 text-sm shadow-xs outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
                    />
                  </div>
                )}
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
              {accountPhone
                ? 'We use the mobile number on your account. You can change it later in your profile.'
                : 'We’ll open the registration form with your number and service already filled in.'}
            </FieldDescription>
            <Button
              type="button"
              onClick={handleRequest}
              disabled={!mobileIsValid}
            >
              Continue to registration
            </Button>
            {!mobileIsValid && digits.length > 0 && (
              <p className="text-xs text-muted-foreground">
                Enter a valid mobile number.
              </p>
            )}
          </CardContent>
        </Card>
      </section>
    </main>
  );
}
