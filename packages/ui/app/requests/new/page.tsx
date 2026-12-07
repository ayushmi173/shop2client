'use client';

import { useEffect, useMemo, useState, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';import {
  BadgeCheck,
  ChevronRight,
  Loader2,
  LockKeyhole,
  MapPin,
  Minus,
  Phone,
  Plus,
  Star,
} from 'lucide-react';
import {
  Badge,
  Button,
  Calendar,
  Card,
  CardContent,
  Field,
  FieldLabel,
  Separator,
  Textarea,
} from '@/components/design/ui';
import { api } from '@/lib/api';
import { useAuthStore } from '@/stores/auth';
import type { WorkerDetail } from '@/types';

function toIsoDate(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function NewRequestPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { isAuthenticated, isLoading: authLoading, hydrated, user } = useAuthStore();
  const workerParam = searchParams.get('worker');
  const slotParam = searchParams.get('slot');

  const [selectedDate, setSelectedDate] = useState<Date | undefined>(new Date());
  const [selectedTime, setSelectedTime] = useState('');
  const [duration, setDuration] = useState(2);
  const [address, setAddress] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { data: worker, isLoading } = useQuery({
    queryKey: ['worker-booking', workerParam],
    queryFn: async () => {
      const response = await api.get<WorkerDetail>(`/api/v1/workers/${workerParam}`);
      return response.data;
    },
    enabled: Boolean(workerParam),
  });

  const slots = useMemo(
    () => (worker?.availabilitySlots ?? []).filter((slot) => slot.isActive),
    [worker],
  );

  const timeOptions = useMemo(() => {
    if (slots.length === 0) return ['9:00 AM', '11:30 AM', '2:00 PM'];
    const unique = new Map<string, string>();
    for (const slot of slots) {
      const [hour, minute] = slot.startTime.split(':').map(Number);
      const date = new Date();
      date.setHours(hour, minute ?? 0, 0, 0);
      const label = date.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
      unique.set(label, `${slot.startTime}-${slot.endTime}`);
    }
    return Array.from(unique.keys());
  }, [slots]);

  useEffect(() => {
    if (timeOptions.length > 0 && !selectedTime) {
      setSelectedTime(timeOptions[0]);
    }
  }, [timeOptions, selectedTime]);

  useEffect(() => {
    if (slotParam && !selectedTime) {
      const raw = decodeURIComponent(slotParam);
      const time = raw.split('-').slice(1).join('-');
      if (time) {
        const [hour, minute] = time.split(':').map(Number);
        const date = new Date();
        date.setHours(hour, minute ?? 0, 0, 0);
        setSelectedTime(date.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }));
      }
    }
  }, [slotParam, selectedTime]);

  useEffect(() => {
    if (!hydrated || authLoading) return;
    if (!isAuthenticated) {
      const returnUrl = `/requests/new?worker=${workerParam ?? ''}`;
      router.push(`/auth?return=${encodeURIComponent(returnUrl)}`);
    }
  }, [hydrated, authLoading, isAuthenticated, router, workerParam]);

  const primary = worker?.professions.find((p) => p.isPrimary) ?? worker?.professions[0];
  const hourlyRate = worker?.hourlyRate ?? 0;
  const total = hourlyRate * duration;

  const handleSubmit = async () => {
    if (!worker) return;
    if (!selectedDate) {
      setError('Please choose a date.');
      return;
    }
    if (!address.trim()) {
      setError('Please add the service address.');
      return;
    }
    if (!description.trim()) {
      setError('Please describe what you need help with.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const response = await api.post('/api/v1/service-requests', {
        workerId: worker.userId,
        professionId: primary?.id,
        title: `Service request for ${primary?.name ?? 'service'}`,
        description: description.trim(),
        preferredDate: toIsoDate(selectedDate),
        preferredTimeSlot: selectedTime || undefined,
        urgency: 'NORMAL',
        serviceAddress: address.trim(),
      });
      if (response.success) {
        router.push('/requests');
      }
    } catch (err: any) {
      setError(err?.error?.message || 'Could not create the booking. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (isLoading || !hydrated) {
    return (
      <div className="mx-auto flex min-h-[50vh] w-full max-w-7xl items-center justify-center px-4 sm:px-8">
        <Loader2 className="h-7 w-7 animate-spin text-primary" />
      </div>
    );
  }

  if (!worker) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-16 text-center sm:px-8">
        <h1 className="text-2xl font-semibold">Professional not found</h1>
        <Link href="/workers">
          <Button className="mt-5">Browse professionals</Button>
        </Link>
      </div>
    );
  }

  const name = `${worker.user.firstName} ${worker.user.lastName ?? ''}`.trim();

  return (
    <main className="mx-auto w-full max-w-7xl p-4 sm:p-8">
      <nav aria-label="Breadcrumb" className="mb-6 flex flex-wrap items-center gap-1 text-sm">
        <Link href="/workers" className="text-muted-foreground hover:text-foreground">
          Discover
        </Link>
        <ChevronRight className="h-4 w-4 text-muted-foreground" />
        <Link href={`/worker/${worker.id}`} className="text-muted-foreground hover:text-foreground">
          {name}
        </Link>
        <ChevronRight className="h-4 w-4 text-muted-foreground" />
        <span className="font-medium">Book service</span>
      </nav>

      <div className="mb-8">
        <h1 className="text-3xl font-semibold tracking-tight">Book your service</h1>
        <p className="mt-2 text-muted-foreground">Choose a time that works for you.</p>
      </div>

      <div className="grid items-start gap-8 lg:grid-cols-12">
        <div className="flex flex-col gap-6 lg:col-span-7">
          <Card className="rounded-xl border-border shadow-none">
            <CardContent className="flex items-center gap-4 p-5">
              {worker.user.avatarUrl ? (
                <img src={worker.user.avatarUrl} alt={name} className="h-16 w-16 rounded-lg object-cover" />
              ) : (
                <div className="flex h-16 w-16 items-center justify-center rounded-lg bg-primary/10 text-xl font-semibold text-primary">
                  {name.charAt(0)}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-semibold">{name}</h2>
                  {worker.verificationStatus === 'VERIFIED' && (
                    <Badge variant="secondary" className="gap-1">
                      <BadgeCheck className="h-3.5 w-3.5" />
                      Verified
                    </Badge>
                  )}
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-1 text-sm text-muted-foreground">
                  <Star className="h-4 w-4 fill-chart-3 text-chart-3" />
                  <span className="font-medium text-foreground">
                    {worker.averageRating ? worker.averageRating.toFixed(1) : 'New'}
                  </span>
                  <span>({worker.totalReviews})</span>
                  <span className="px-1">·</span>
                  <span>{worker.hourlyRate != null ? `₹${Math.round(worker.hourlyRate)}/hr` : 'Rate on request'}</span>
                </div>
              </div>
            </CardContent>
          </Card>

          <section aria-labelledby="choose-date" className="flex flex-col gap-3">
            <h2 id="choose-date" className="text-lg font-semibold">
              Choose a date
            </h2>
            <Card className="rounded-xl border-border shadow-none">
              <CardContent className="flex justify-center p-5">
                <Calendar selected={selectedDate} onSelect={setSelectedDate} className="max-w-sm" />
              </CardContent>
            </Card>
          </section>

          <section aria-labelledby="pick-time" className="flex flex-col gap-3">
            <h2 id="pick-time" className="text-lg font-semibold">
              Pick a start time
            </h2>
            <div className="flex flex-wrap gap-3">
              {timeOptions.map((time) => (
                <Button
                  key={time}
                  variant={selectedTime === time ? 'default' : 'outline'}
                  className="h-11 flex-1"
                  onClick={() => setSelectedTime(time)}
                >
                  {time}
                </Button>
              ))}
            </div>
            {slots.length > 0 && (
              <p className="text-xs text-muted-foreground">
                Based on {worker.user.firstName}&apos;s availability.
              </p>
            )}
          </section>

          <section aria-label="Service duration" className="flex items-center justify-between gap-4">
            <h2 className="text-lg font-semibold">Service duration</h2>
            <div className="flex items-center gap-4">
              <Button
                variant="outline"
                size="icon"
                aria-label="Decrease duration"
                className="h-11 w-11"
                onClick={() => setDuration((value) => Math.max(1, value - 1))}
              >
                <Minus className="h-4 w-4" />
              </Button>
              <span className="min-w-16 text-center text-sm font-medium">
                {duration} {duration === 1 ? 'hour' : 'hours'}
              </span>
              <Button
                variant="outline"
                size="icon"
                aria-label="Increase duration"
                className="h-11 w-11"
                onClick={() => setDuration((value) => Math.min(8, value + 1))}
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>
          </section>

          <Card className="rounded-xl border-border shadow-none">
            <CardContent className="flex flex-col gap-3 p-5">
              <div className="flex items-start gap-3">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                <Field className="flex-1">
                  <FieldLabel htmlFor="service-address">Service address</FieldLabel>
                  <input
                    id="service-address"
                    value={address}
                    onChange={(event) => setAddress(event.target.value)}
                    placeholder="Flat, street, area, city"
                    className="mt-1.5 h-10 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
                  />
                </Field>
              </div>
              <Separator />
              <Field>
                <FieldLabel htmlFor="service-description">What do you need help with?</FieldLabel>
                <Textarea
                  id="service-description"
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  placeholder={`e.g. ${primary?.name ?? 'Service'} visit for a repair`}
                  className="mt-1.5"
                />
              </Field>
            </CardContent>
          </Card>
        </div>

        <aside className="flex flex-col gap-4 lg:col-span-5">
          <Card className="sticky top-6 rounded-xl border-border shadow-sm">
            <CardContent className="flex flex-col gap-5 p-6">
              <h2 className="text-xl font-semibold">Price estimate</h2>
              <div className="flex items-center justify-between gap-4 text-sm text-muted-foreground">
                <span>Labour</span>
                <span>
                  ₹{Math.round(hourlyRate)} × {duration} {duration === 1 ? 'hour' : 'hours'} = ₹
                  {Math.round(total)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-4 text-sm text-muted-foreground">
                <span>Platform fee</span>
                <span>₹0</span>
              </div>
              <Separator />
              <div className="flex items-center justify-between gap-4">
                <span className="text-sm font-medium">Amount held securely</span>
                <span className="text-xl font-semibold">₹{Math.round(total)}</span>
              </div>
              <p className="text-sm text-muted-foreground">
                No payment is released until the job is complete.
              </p>

              {error && (
                <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>
              )}

              <Button
                className="h-12 w-full text-base font-semibold"
                onClick={handleSubmit}
                disabled={submitting || !isAuthenticated}
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <>Confirm booking · ₹{Math.round(total)}</>
                )}
              </Button>
              {!isAuthenticated && (
                <p className="text-center text-xs text-muted-foreground">
                  Sign in to confirm this booking.
                </p>
              )}
              <a
                href={`tel:${worker.user.phone}`}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-lg border border-border text-base font-semibold text-foreground"
              >
                <Phone className="h-4 w-4 text-muted-foreground" />
                Call {worker.user.firstName} · {worker.user.phone}
              </a>
              <p className="text-center text-xs text-muted-foreground">
                Speak directly — no booking payment needed
              </p>
            </CardContent>
          </Card>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <LockKeyhole className="h-4 w-4 shrink-0" />
            <span>Secure payment</span>
          </div>
          <p className="text-sm text-muted-foreground">
            Need help?{' '}
            <Link href="/support" className="font-medium text-primary">
              Contact support
            </Link>
          </p>
          {user && (
            <p className="text-xs text-muted-foreground">
              Booking as {user.firstName} · {user.phone}
            </p>
          )}
        </aside>
      </div>
    </main>
  );
}

export default function Page() {
  return (
    <div className="bg-background text-foreground">
      <Suspense fallback={<div className="mx-auto flex min-h-[50vh] w-full max-w-7xl items-center justify-center px-4 sm:px-8"><Loader2 className="h-7 w-7 animate-spin text-primary" /></div>}>
        <NewRequestPage />
      </Suspense>
    </div>
  );
}
