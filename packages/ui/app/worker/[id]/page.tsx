'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock3,
  ShieldCheck,
  MapPin,
  MessageSquare,
  Phone,
  Share2,
  Star,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Calendar,
  Input,
  Select,
  Separator,
} from '@/components/design/ui';
import { VerifiedBadge } from '@/components/design/verified-badge';
import { WorkerProfileSkeleton } from '@/components/ui/skeletons';
import { FavoriteButton } from '@/components/workers/discover-remix';
import { api } from '@/lib/api';
import { useAuthStore } from '@/stores/auth';
import type { WorkerDetail } from '@/types';

const dayLabels: Record<string, string> = {
  MONDAY: 'Mon',
  TUESDAY: 'Tue',
  WEDNESDAY: 'Wed',
  THURSDAY: 'Thu',
  FRIDAY: 'Fri',
  SATURDAY: 'Sat',
  SUNDAY: 'Sun',
};

function formatTime(value: string) {
  const [hour, minute] = value.split(':').map(Number);
  if (Number.isNaN(hour)) return value;
  const date = new Date();
  date.setHours(hour, minute ?? 0, 0, 0);
  return date.toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
  });
}

export default function WorkerDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { isAuthenticated } = useAuthStore();
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(
    new Date(),
  );
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);
  const [customTime, setCustomTime] = useState('');
  const [copiedShare, setCopiedShare] = useState(false);

  const shareProfile = async (workerName: string, professionName?: string) => {
    const url = typeof window !== 'undefined' ? window.location.href : '';
    if (!url) return;
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: `${workerName} on MistriPe`,
          text: professionName
            ? `Check out ${workerName} (${professionName}) on MistriPe`
            : `Check out ${workerName} on MistriPe`,
          url,
        });
        return;
      } catch {
        // User cancelled or native share unsupported; fall back to clipboard.
      }
    }
    try {
      await navigator.clipboard?.writeText(url);
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 2500);
    } catch {
      // Ignore clipboard failures
    }
  };

  const {
    data: worker,
    isLoading,
    error,
  } = useQuery({
    queryKey: ['worker', id],
    queryFn: async () => {
      const response = await api.get<WorkerDetail>(`/api/v1/workers/${id}`);
      return response.data;
    },
    enabled: Boolean(id),
  });

  const { data: contact } = useQuery({
    queryKey: ['worker-contact', id, isAuthenticated],
    queryFn: async () => {
      const response = await api.get<{ phone?: string }>(
        `/api/v1/workers/${id}/contact`,
      );
      return response.data;
    },
    enabled: Boolean(id) && isAuthenticated,
    retry: false,
  });

  const { data: digest } = useQuery({
    queryKey: ['worker-review-digest', id],
    queryFn: async () => {
      const response = await api.get<{
        totalReviews: number;
        averageRating: number;
        highlights: string[];
        summary: string;
      }>(`/api/v1/reviews/worker/${id}/digest`);
      return response.data;
    },
    enabled: Boolean(id),
  });

  if (isLoading) {
    return <WorkerProfileSkeleton />;
  }

  if (error || !worker) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-16 text-center sm:px-8">
        <h1 className="text-2xl font-semibold">Worker profile not found</h1>
        <p className="mt-2 text-muted-foreground">
          This profile may have been removed or is no longer available.
        </p>
        <Link href="/workers">
          <Button className="mt-5">Browse professionals</Button>
        </Link>
      </div>
    );
  }

  const name = `${worker.user.firstName} ${worker.user.lastName ?? ''}`.trim();
  const primary =
    worker.professions.find((p) => p.isPrimary) ?? worker.professions[0];
  const slots = worker.availabilitySlots.filter((slot) => slot.isActive);
  const selectedDay = selectedDate
    ? [
        'SUNDAY',
        'MONDAY',
        'TUESDAY',
        'WEDNESDAY',
        'THURSDAY',
        'FRIDAY',
        'SATURDAY',
      ][selectedDate.getDay()]
    : undefined;
  const selectedDaySlots = slots.filter(
    (slot) => slot.dayOfWeek === selectedDay,
  );
  const location = worker.location;
  const isoSelectedDate = selectedDate
    ? [
        selectedDate.getFullYear(),
        String(selectedDate.getMonth() + 1).padStart(2, '0'),
        String(selectedDate.getDate()).padStart(2, '0'),
      ].join('-')
    : '';
  // A custom time is sent as "custom-HH:MM" so the booking page can tell it
  // apart from a published slot.
  const bookingSlot =
    selectedSlot === 'custom'
      ? customTime
        ? `custom-${customTime}`
        : ''
      : selectedSlot;
  const queryParts = [
    `worker=${worker.id}`,
    isoSelectedDate ? `date=${encodeURIComponent(isoSelectedDate)}` : '',
    bookingSlot ? `slot=${encodeURIComponent(bookingSlot)}` : '',
  ].filter(Boolean);
  const bookHref = `/requests/new?${queryParts.join('&')}`;
  const workerPhone = contact?.phone || worker.user.phone;

  return (
    <main className="mx-auto w-full max-w-7xl px-4 pb-28 pt-3 sm:px-8 sm:py-10 lg:pb-10">
      {/* Phone header, as in the mobile worker profile */}
      <header className="relative mb-4 flex h-12 items-center justify-between border-b border-border lg:hidden">
        <Link
          href="/workers"
          className="flex h-11 items-center gap-1 text-primary"
        >
          <ChevronLeft className="size-5" />
          <span className="text-sm">Search</span>
        </Link>
        <h1 className="absolute left-1/2 -translate-x-1/2 text-base font-semibold">
          Worker profile
        </h1>
        <span aria-hidden="true" className="w-12" />
      </header>

      <nav
        aria-label="Breadcrumb"
        className="hidden flex-wrap items-center gap-1 text-sm text-muted-foreground sm:flex"
      >
        <Link href="/workers" className="hover:text-foreground">
          Discover
        </Link>
        <ChevronRight className="h-4 w-4" />
        <Link
          href={`/workers?profession=${primary?.slug ?? ''}`}
          className="hover:text-foreground"
        >
          {primary?.name ?? 'Professionals'}
        </Link>
        <ChevronRight className="h-4 w-4" />
        <span className="font-medium text-foreground">{name}</span>
      </nav>

      <h1 className="mt-6 hidden text-2xl font-semibold sm:block">
        Worker profile
      </h1>

      <div className="mt-4 grid items-start gap-6 sm:mt-6 lg:grid-cols-5">
        <div className="flex flex-col gap-6 lg:col-span-3">
          <Card className="overflow-hidden rounded-2xl border-border/70 p-0 shadow-sm">
            <div className="relative h-28 overflow-hidden bg-gradient-to-br from-primary/15 via-accent to-muted sm:h-36">
              <div className="absolute -right-8 -top-20 size-64 rounded-full border border-primary/10 bg-white/20" />
              <div className="absolute bottom-4 left-5 inline-flex items-center gap-2 rounded-full border border-white/70 bg-white/85 px-3 py-1.5 text-xs font-medium text-foreground shadow-sm backdrop-blur">
                <ShieldCheck className="size-4 text-emerald-600" />
                Trusted local professional
              </div>
            </div>
            <CardContent className="flex flex-col gap-5 p-5 sm:gap-6 sm:p-6">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-5">
                {worker.user.avatarUrl ? (
                  <img
                    src={worker.user.avatarUrl}
                    alt={name}
                    className="-mt-12 size-24 shrink-0 rounded-full border-4 border-card object-cover shadow-md sm:-mt-14 sm:size-28"
                  />
                ) : (
                  <div className="-mt-12 flex size-24 shrink-0 items-center justify-center rounded-full border-4 border-card bg-primary/10 text-3xl font-semibold text-primary shadow-md sm:-mt-14 sm:size-28">
                    {name.charAt(0)}
                  </div>
                )}
                <div className="flex min-w-0 flex-1 flex-col gap-2 sm:gap-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1">
                      <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">
                        {name}
                      </h2>
                      {worker.verificationStatus === 'VERIFIED' ? (
                        <VerifiedBadge size={16} className="self-center" />
                      ) : (
                        <Badge variant="outline">Verification pending</Badge>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        aria-label={`Share ${name}'s profile`}
                        onClick={() => void shareProfile(name, primary?.name)}
                      >
                        <Share2 className="h-4 w-4" />
                        <span className="ml-1 text-xs">
                          {copiedShare ? 'Copied!' : 'Share'}
                        </span>
                      </Button>
                      <FavoriteButton workerId={worker.userId} name={name} />
                    </div>
                  </div>
                  <p className="text-muted-foreground">
                    {primary?.name ?? 'Local professional'}
                    {worker.experience
                      ? ` · ${worker.experience} years experience`
                      : ''}
                    {location?.city ? ` · ${location.city}` : ''}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {worker.completedJobs >= 5 && (
                      <Badge variant="success">Repeat-hired</Badge>
                    )}
                    {worker.averageRating >= 4.5 &&
                      worker.totalReviews >= 3 && (
                        <Badge variant="secondary">Top rated</Badge>
                      )}
                    {worker.tags.slice(0, 3).map((tag) => (
                      <Badge key={tag} variant="secondary">
                        {tag}
                      </Badge>
                    ))}
                    {worker.emergencyAvailable && (
                      <Badge variant="warning">Emergency ready</Badge>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 border-t border-border pt-5 sm:gap-4 sm:pt-6">
                <div className="flex flex-col items-center gap-1 rounded-xl bg-muted/50 px-1 py-3 text-center sm:py-4">
                  <span className="flex items-center gap-1 text-lg font-semibold sm:text-xl">
                    {worker.averageRating ? (
                      <Star className="size-4 fill-chart-3 text-chart-3" />
                    ) : null}
                    {worker.averageRating
                      ? worker.averageRating.toFixed(1)
                      : 'New'}
                  </span>
                  <span className="text-xs leading-tight text-muted-foreground sm:text-sm">
                    {worker.totalReviews} reviews
                  </span>
                </div>
                <div className="flex flex-col items-center gap-1 rounded-xl bg-muted/50 px-1 py-3 text-center sm:py-4">
                  <span className="text-lg font-semibold sm:text-xl">
                    {worker.completedJobs}
                  </span>
                  <span className="text-xs leading-tight text-muted-foreground sm:text-sm">
                    Jobs
                  </span>
                </div>
                <div className="flex flex-col items-center gap-1 rounded-xl bg-muted/50 px-1 py-3 text-center sm:py-4">
                  <span className="text-lg font-semibold sm:text-xl">
                    {worker.hourlyRate != null
                      ? `₹${Math.round(worker.hourlyRate)}`
                      : '—'}
                  </span>
                  <span className="text-xs leading-tight text-muted-foreground sm:text-sm">
                    per hour
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/70 shadow-sm">
            <CardHeader>
              <CardTitle>About {worker.user.firstName}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="leading-6 text-muted-foreground">
                {worker.bio ||
                  'This professional has not added a description yet.'}
              </p>
            </CardContent>
          </Card>

          <Card className="border-border/70 shadow-sm">
            <CardHeader>
              <CardTitle>Documents verified</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-4 border-t border-border pt-4">
                <span className="text-sm font-medium">Identity</span>
                <span className="text-sm text-primary">
                  {worker.verificationStatus === 'VERIFIED'
                    ? 'Verified'
                    : 'Pending review'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-4 border-t border-border pt-4">
                <span className="text-sm font-medium">Skill certificate</span>
                <span className="text-sm text-primary">
                  {worker.verificationStatus === 'VERIFIED'
                    ? 'Verified'
                    : 'Pending review'}
                </span>
              </div>
            </CardContent>
          </Card>

          {digest && digest.totalReviews > 0 && (
            <Card className="border-primary/20 bg-primary/[0.03] shadow-sm">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">
                  What {digest.totalReviews} customers say
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-3">
                <p className="text-sm text-muted-foreground">
                  {digest.summary}
                </p>
                {digest.highlights.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {digest.highlights.map((tag) => (
                      <Badge key={tag} variant="secondary">
                        {tag}
                      </Badge>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {worker.recentReviews.length > 0 && (
            <Card className="border-border/70 shadow-sm">
              <CardHeader className="flex flex-row items-center justify-between gap-3">
                <CardTitle>Recent reviews</CardTitle>
                <Link
                  href={`/worker/${worker.id}/reviews`}
                  className="text-sm font-medium text-primary hover:underline"
                >
                  See all {worker.totalReviews}
                </Link>
              </CardHeader>
              <CardContent className="flex flex-col gap-5">
                {worker.recentReviews.map((review) => (
                  <div
                    key={review.id}
                    className="border-t border-border pt-4 first:border-t-0 first:pt-0"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-medium">
                        {review.authorName}
                      </span>
                      <span className="flex items-center gap-1 text-sm">
                        <Star className="h-3.5 w-3.5 fill-chart-3 text-chart-3" />
                        {review.rating.toFixed(1)}
                      </span>
                    </div>
                    {review.comment && (
                      <p className="mt-1.5 text-sm text-muted-foreground">
                        {review.comment}
                      </p>
                    )}
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </div>

        <Card className="rounded-2xl border-border/70 shadow-sm lg:sticky lg:top-24 lg:col-span-2">
          <CardContent className="flex flex-col gap-6 p-6">
            <div className="rounded-xl bg-primary/[0.06] p-4">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Starting rate
              </p>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-2xl font-semibold">
                  {worker.hourlyRate != null
                    ? `₹${Math.round(worker.hourlyRate)}`
                    : 'Rate on request'}
                </span>
                {worker.hourlyRate != null && (
                  <span className="text-muted-foreground">/ hour</span>
                )}
              </div>
            </div>
            <div className="flex flex-col gap-2 text-sm">
              {worker.minimumCharge != null && (
                <p className="text-muted-foreground">
                  Minimum charge ₹{Math.round(worker.minimumCharge)}
                </p>
              )}
              <p>
                <span className="font-semibold">{worker.completedJobs}</span>{' '}
                <span className="text-muted-foreground">jobs completed</span>
              </p>
              {location?.city && (
                <p className="flex items-center gap-1.5 text-muted-foreground">
                  <MapPin className="h-3.5 w-3.5" />
                  {location.city}
                  {location.state ? `, ${location.state}` : ''}
                  {worker.serviceRadius
                    ? ` · Serves within ${worker.serviceRadius} km`
                    : ''}
                </p>
              )}
              {!location?.city && worker.serviceRadius ? (
                <p className="flex items-center gap-1.5 text-muted-foreground">
                  <MapPin className="h-3.5 w-3.5" />
                  Serves within {worker.serviceRadius} km
                </p>
              ) : null}
            </div>

            {!worker.isAvailable && (
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-sm">
                <p className="font-medium text-amber-800 dark:text-amber-300">
                  {worker.user.firstName} is currently marked unavailable
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  You can still send a request, or find an available pro right
                  away:
                </p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  <Link
                    href={
                      primary?.slug
                        ? `/workers?profession=${encodeURIComponent(
                            primary.slug,
                          )}`
                        : '/workers'
                    }
                    className="inline-flex h-8 items-center rounded-lg border border-border bg-background px-2.5 text-xs font-medium hover:bg-muted"
                  >
                    Browse similar pros
                  </Link>
                  <Link
                    href={
                      primary?.id
                        ? `/requests/new?profession=${encodeURIComponent(
                            primary.id,
                          )}`
                        : '/requests/new'
                    }
                    className="inline-flex h-8 items-center rounded-lg bg-primary px-2.5 text-xs font-medium text-primary-foreground hover:bg-primary/90"
                  >
                    Post open request
                  </Link>
                </div>
              </div>
            )}

            <Separator />

            <div className="flex flex-col gap-4">
              <h2 className="flex items-center gap-2 font-semibold">
                <Clock3 className="size-4 text-primary" /> Check availability
              </h2>
              <Calendar
                selected={selectedDate}
                minDate={new Date()}
                onSelect={(date) => {
                  setSelectedDate(date);
                  if (selectedSlot && selectedSlot !== 'custom') {
                    setSelectedSlot(null);
                  }
                }}
              />
              <div>
                <label
                  htmlFor="worker-time-slot"
                  className="mb-1.5 block text-xs font-medium text-muted-foreground"
                >
                  Choose a preferred time
                </label>
                <Select
                  id="worker-time-slot"
                  value={selectedSlot ?? ''}
                  onChange={(event) =>
                    setSelectedSlot(event.target.value || null)
                  }
                  placeholder={
                    selectedDaySlots.length > 0
                      ? 'Select an available time'
                      : 'Select a time'
                  }
                  className="h-11 rounded-xl px-3.5 pr-9"
                  options={[
                    ...selectedDaySlots.map((slot) => ({
                      value: `${slot.dayOfWeek}-${slot.startTime}`,
                      label: `${formatTime(slot.startTime)} – ${formatTime(
                        slot.endTime,
                      )}`,
                    })),
                    { value: 'custom', label: 'Custom time…' },
                  ]}
                />
              </div>
              {selectedSlot === 'custom' && (
                <div>
                  <label
                    htmlFor="worker-custom-time"
                    className="mb-1.5 block text-xs font-medium text-muted-foreground"
                  >
                    Your preferred time
                  </label>
                  <Select
                    id="worker-custom-time"
                    value={customTime}
                    onChange={(event) => setCustomTime(event.target.value)}
                    placeholder="Select a time"
                    className="h-11 rounded-xl px-3.5"
                    options={Array.from({ length: 48 }, (_, i) => {
                      const hour = Math.floor(i / 2);
                      const minute = i % 2 === 0 ? 0 : 30;
                      const value = `${String(hour).padStart(2, '0')}:${String(
                        minute,
                      ).padStart(2, '0')}`;
                      return { value, label: formatTime(value) };
                    })}
                  />
                  <p className="mt-1.5 text-xs text-muted-foreground">
                    The pro will confirm this time with you.
                  </p>
                </div>
              )}
              {selectedDaySlots.length === 0 && selectedSlot !== 'custom' && (
                <p className="text-sm text-muted-foreground">
                  {slots.length > 0
                    ? 'No published times for this day. Choose a custom time or another date.'
                    : 'No published times yet. Choose a custom time and the pro will confirm.'}
                </p>
              )}
            </div>

            <div className="hidden flex-col gap-3 lg:flex">
              <Link href={bookHref}>
                <Button size="lg" className="h-11 w-full">
                  <CalendarIcon className="h-4 w-4" />
                  Book {worker.user.firstName}
                </Button>
              </Link>
              <Link href={`/messages/${worker.id}`}>
                <Button variant="outline" size="lg" className="h-11 w-full">
                  <MessageSquare className="h-4 w-4" />
                  Message {worker.user.firstName}
                </Button>
              </Link>
              {workerPhone ? (
                <a href={`tel:${workerPhone}`}>
                  <Button variant="secondary" size="lg" className="h-11 w-full">
                    <Phone className="h-4 w-4" />
                    Call {workerPhone}
                  </Button>
                </a>
              ) : (
                <Link href={`/auth?return=/worker/${worker.id}`}>
                  <Button variant="secondary" size="lg" className="h-11 w-full">
                    <Phone className="h-4 w-4" />
                    Sign in to call
                  </Button>
                </Link>
              )}
            </div>
            <p className="hidden text-center text-xs text-muted-foreground lg:block">
              Direct calls don&apos;t require booking payment.
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Phone: sticky booking bar, as in the mobile worker profile */}
      <div className="fixed inset-x-0 bottom-0 z-40 flex items-center gap-2 border-t border-border bg-background/95 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur lg:hidden">
        <Link href={bookHref} className="flex-1">
          <Button size="lg" className="h-11 w-full font-semibold">
            Book {worker.user.firstName}
          </Button>
        </Link>
        <Link href={`/messages/${worker.id}`} aria-label={`Message ${name}`}>
          <Button variant="secondary" size="icon" className="size-11">
            <MessageSquare className="size-5" />
          </Button>
        </Link>
        {workerPhone ? (
          <a href={`tel:${workerPhone}`} aria-label={`Call ${name}`}>
            <Button variant="secondary" size="icon" className="size-11">
              <Phone className="size-5" />
            </Button>
          </a>
        ) : (
          <Link
            href={`/auth?return=/worker/${worker.id}`}
            aria-label="Sign in to call"
          >
            <Button variant="secondary" size="icon" className="size-11">
              <Phone className="size-5" />
            </Button>
          </Link>
        )}
      </div>
    </main>
  );
}
