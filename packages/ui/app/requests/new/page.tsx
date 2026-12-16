'use client';

import { useEffect, useMemo, useRef, useState, Suspense } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  CheckCircle,
  CreditCard,
  Check,
  Loader2,
  Clock3,
  Info,
  LockKeyhole,
  MapPin,
  Minus,
  Navigation,
  Phone,
  Plus,
  Star,
  Wallet,
  X,
} from 'lucide-react';
import {
  Badge,
  Button,
  Calendar,
  Card,
  CardContent,
  Field,
  FieldLabel,
  Input,
  Select,
  Separator,
  Textarea,
} from '@/components/design/ui';
import { VerifiedBadge } from '@/components/design/verified-badge';
import { AddressAutocompleteInput } from '@/components/shared/address-autocomplete-input';
import { api } from '@/lib/api';
import { compressImageFile } from '@/lib/image-compress';
import { reverseGeocode } from '@/lib/location-suggestions';
import { openRazorpayCheckout } from '@/lib/razorpay';
import { useAuthStore } from '@/stores/auth';
import type { WorkerDetail } from '@/types';

type PaymentOrder = {
  requestId: string;
  orderId: string;
  amount: number;
  currency: string;
  keyId: string;
  description: string;
};

const WEEKDAYS = [
  'SUNDAY',
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
  'SATURDAY',
] as const;

function toIsoDate(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function InfoTooltipButton({ text, label }: { text: string; label: string }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const btnRef = useRef<HTMLButtonElement>(null);

  const updatePos = () => {
    const rect = btnRef.current?.getBoundingClientRect();
    if (!rect) return;
    setPos({
      top: rect.top - 8,
      left: Math.max(
        120,
        Math.min(rect.left + rect.width / 2, window.innerWidth - 120),
      ),
    });
  };

  useEffect(() => {
    if (!open) return;
    updatePos();
    const close = () => setOpen(false);
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [open]);

  return (
    <span
      className="relative inline-flex items-center"
      onMouseEnter={() => {
        updatePos();
        setOpen(true);
      }}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        ref={btnRef}
        type="button"
        aria-label={label}
        aria-expanded={open}
        onClick={(e) => {
          e.stopPropagation();
          updatePos();
          setOpen((prev) => !prev);
        }}
        onBlur={() => setOpen(false)}
        className="inline-flex size-5 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
      >
        <Info className="size-3.5" />
      </button>
      {open &&
        pos &&
        typeof document !== 'undefined' &&
        createPortal(
          <span
            role="tooltip"
            style={{ top: pos.top, left: pos.left }}
            className="pointer-events-none fixed z-50 w-56 -translate-x-1/2 -translate-y-full rounded-lg bg-foreground px-2.5 py-1.5 text-[11px] font-normal leading-4 text-background shadow-lg"
          >
            {text}
          </span>,
          document.body,
        )}
    </span>
  );
}

function NewRequestPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const {
    isAuthenticated,
    isLoading: authLoading,
    hydrated,
    user,
  } = useAuthStore();
  const workerParam = searchParams.get('worker');
  const slotParam = searchParams.get('slot');
  const dateParam = searchParams.get('date');
  const professionParam = searchParams.get('profession');

  const [selectedDate, setSelectedDate] = useState<Date | undefined>(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (dateParam) {
      const parsed = new Date(`${dateParam}T00:00:00`);
      if (!Number.isNaN(parsed.getTime()) && parsed >= today) return parsed;
    }
    return new Date();
  });
  const [selectedTime, setSelectedTime] = useState('');
  const [customTime, setCustomTime] = useState('');
  const [duration, setDuration] = useState(2);
  const [address, setAddress] = useState('');
  const [coords, setCoords] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);
  const [locating, setLocating] = useState(false);
  const [title, setTitle] = useState('');
  const [urgency, setUrgency] = useState<'NORMAL' | 'URGENT' | 'EMERGENCY'>(
    'NORMAL',
  );
  const [selectedProfessionId, setSelectedProfessionId] = useState(
    professionParam || '',
  );
  const [description, setDescription] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'ONLINE' | 'LATER'>(
    'LATER',
  );
  const [verificationMode, setVerificationMode] = useState<
    'VERIFIED' | 'QUICK'
  >('VERIFIED');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (description) return;
    try {
      const rawSpec = sessionStorage.getItem('mistripe:ai-job-spec');
      if (rawSpec) {
        const spec = JSON.parse(rawSpec) as {
          title?: string;
          description?: string;
          urgency?: 'NORMAL' | 'URGENT' | 'EMERGENCY';
        };
        if (spec.title) setTitle(spec.title);
        if (spec.description) setDescription(spec.description);
        if (spec.urgency) setUrgency(spec.urgency);
        sessionStorage.removeItem('mistripe:ai-job-spec');
        sessionStorage.removeItem('mistripe:ai-job-draft');
        return;
      }
      const draft = sessionStorage.getItem('mistripe:ai-job-draft');
      if (draft) {
        setDescription(draft);
        sessionStorage.removeItem('mistripe:ai-job-draft');
      }
    } catch {
      // Booking remains usable if browser session storage is disabled.
    }
  }, [description]);

  const [sitePhotos, setSitePhotos] = useState<string[]>([]);
  const [photoUploading, setPhotoUploading] = useState(false);

  // A photo from the AI intake page goes straight into this booking.
  useEffect(() => {
    try {
      const aiPhoto = sessionStorage.getItem('mistripe:ai-site-photo');
      if (aiPhoto) {
        setSitePhotos((prev) => (prev.length > 0 ? prev : [aiPhoto]));
        sessionStorage.removeItem('mistripe:ai-site-photo');
      }
    } catch {
      // Booking remains usable without the photo.
    }
  }, []);

  const handleSitePhotos = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const remaining = Math.max(0, 4 - sitePhotos.length);
    const selected = Array.from(files).slice(0, remaining);
    if (selected.length === 0) return;

    setPhotoUploading(true);
    try {
      const compressed = await Promise.all(
        selected
          .filter((file) => file.type.startsWith('image/'))
          .map((file) => compressImageFile(file, 'site')),
      );
      setSitePhotos((prev) => [...prev, ...compressed].slice(0, 4));
    } catch {
      setError('Could not process one of the selected photos.');
    } finally {
      setPhotoUploading(false);
    }
  };

  const { data: savedAddresses = [] } = useQuery({
    queryKey: ['saved-addresses'],
    queryFn: async () => {
      const res = await api.get<
        Array<{
          id: string;
          label: string;
          address: string;
          latitude?: number | null;
          longitude?: number | null;
        }>
      >('/api/v1/auth/addresses');
      return Array.isArray(res.data) ? res.data : [];
    },
    enabled: isAuthenticated,
  });

  const { data: professions = [] } = useQuery({
    queryKey: ['professions-list'],
    queryFn: async () => {
      const response = await api.get<
        Array<{ id: string; name: string; slug: string }>
      >('/api/v1/professions');
      return response.data ?? [];
    },
    enabled: !workerParam,
  });

  useEffect(() => {
    if (!workerParam && !selectedProfessionId && professions.length > 0) {
      setSelectedProfessionId(professions[0].id);
    }
  }, [workerParam, selectedProfessionId, professions]);

  const { data: worker, isLoading } = useQuery({
    queryKey: ['worker-booking', workerParam],
    queryFn: async () => {
      const response = await api.get<WorkerDetail>(
        `/api/v1/workers/${workerParam}`,
      );
      return response.data;
    },
    enabled: Boolean(workerParam),
  });

  const slots = useMemo(
    () => (worker?.availabilitySlots ?? []).filter((slot) => slot.isActive),
    [worker],
  );

  const timeOptions = useMemo(() => {
    if (slots.length === 0) {
      return [
        { label: '9:00 AM', value: '09:00-10:00' },
        { label: '11:30 AM', value: '11:30-12:30' },
        { label: '2:00 PM', value: '14:00-15:00' },
      ];
    }
    if (!selectedDate) return [];
    const day = WEEKDAYS[selectedDate.getDay()];
    const unique = new Map<string, { label: string; value: string }>();
    for (const slot of slots.filter((item) => item.dayOfWeek === day)) {
      const [hour, minute] = slot.startTime.split(':').map(Number);
      const date = new Date();
      date.setHours(hour, minute ?? 0, 0, 0);
      const label = date.toLocaleTimeString('en-IN', {
        hour: 'numeric',
        minute: '2-digit',
      });
      unique.set(label, { label, value: `${slot.startTime}-${slot.endTime}` });
    }
    return Array.from(unique.values());
  }, [slots, selectedDate]);

  useEffect(() => {
    // A custom time is not in the published list, so keep it as it is.
    if (selectedTime === 'custom') return;
    if (
      timeOptions.length > 0 &&
      !timeOptions.some((option) => option.value === selectedTime)
    ) {
      setSelectedTime(timeOptions[0].value);
    } else if (timeOptions.length === 0) {
      setSelectedTime('');
    }
  }, [timeOptions, selectedTime]);

  useEffect(() => {
    if (!slotParam || selectedTime) return;
    const raw = decodeURIComponent(slotParam);
    if (raw.startsWith('custom-')) {
      const time = raw.slice('custom-'.length);
      if (/^\d{2}:\d{2}$/.test(time)) {
        setCustomTime(time);
        setSelectedTime('custom');
      }
      return;
    }
    const time = raw.split('-').slice(1).join('-');
    if (time) {
      const matching = timeOptions.find((option) =>
        option.value.startsWith(time),
      );
      setSelectedTime(matching?.value ?? '');
    }
  }, [slotParam, selectedTime, timeOptions]);

  useEffect(() => {
    try {
      const rawBooking = sessionStorage.getItem('mistripe:booking-draft');
      if (rawBooking) {
        const draft = JSON.parse(rawBooking) as {
          address?: string;
          title?: string;
          description?: string;
          duration?: number;
          urgency?: 'NORMAL' | 'URGENT' | 'EMERGENCY';
          paymentMethod?: 'ONLINE' | 'LATER';
        };
        if (draft.address) setAddress(draft.address);
        if (draft.title) setTitle(draft.title);
        if (draft.description) setDescription(draft.description);
        if (draft.duration) setDuration(draft.duration);
        if (draft.urgency) setUrgency(draft.urgency);
        if (draft.paymentMethod) setPaymentMethod(draft.paymentMethod);
        sessionStorage.removeItem('mistripe:booking-draft');
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const primary =
    worker?.professions.find((p) => p.isPrimary) ?? worker?.professions[0];

  useEffect(() => {
    if (!worker?.professions.length) return;
    const matched = professionParam
      ? worker.professions.find(
          (p) => p.id === professionParam || p.slug === professionParam,
        )
      : undefined;
    setSelectedProfessionId((prev) => {
      if (prev && worker.professions.some((p) => p.id === prev)) return prev;
      return matched?.id ?? primary?.id ?? worker.professions[0].id;
    });
  }, [worker, professionParam, primary?.id]);

  const hourlyRate = worker?.hourlyRate ?? 0;
  const total = hourlyRate * duration;
  const minimumCharge = worker?.minimumCharge ?? 0;
  const estimatedTotal =
    worker && hourlyRate > 0 ? Math.max(total, minimumCharge) : total;

  const handleUseCurrentLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setError('Location is not supported by your browser.');
      return;
    }
    setLocating(true);
    setError('');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        setCoords({ latitude, longitude });
        const place = await reverseGeocode(latitude, longitude);
        setAddress(
          place?.displayName ||
            `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`,
        );
        setLocating(false);
      },
      (geoError) => {
        if (geoError.code === geoError.PERMISSION_DENIED) {
          setError(
            'Location permission was denied (or requires HTTPS/localhost). Allow location in your browser or enter your address manually.',
          );
        } else {
          setError(
            'Could not determine your location automatically. Please enter your address manually.',
          );
        }
        setLocating(false);
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 },
    );
  };

  const handleSubmit = async () => {
    if (!isAuthenticated) {
      try {
        sessionStorage.setItem(
          'mistripe:booking-draft',
          JSON.stringify({
            address,
            title,
            description,
            duration,
            urgency,
            paymentMethod,
          }),
        );
      } catch {
        // Ignore storage errors
      }
      const qs = searchParams.toString();
      const returnUrl = qs ? `/requests/new?${qs}` : '/requests/new';
      router.push(`/auth?return=${encodeURIComponent(returnUrl)}`);
      return;
    }
    if (!worker && workerParam) return;
    const targetProfessionId = worker
      ? selectedProfessionId || primary?.id
      : selectedProfessionId;
    if (!targetProfessionId) {
      setError('Please select a service category.');
      return;
    }
    if (!selectedDate) {
      setError('Please choose a date.');
      return;
    }
    if (selectedTime === 'custom' && !customTime) {
      setError('Please choose your preferred time.');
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
    let bookingId: string | undefined;
    try {
      const professionName =
        worker?.professions.find((p) => p.id === targetProfessionId)?.name ??
        primary?.name ??
        professions.find((p) => p.id === targetProfessionId)?.name ??
        'service';
      const durationNote = `Estimated duration: ${duration} ${
        duration === 1 ? 'hour' : 'hours'
      }.`;
      const response = await api.post<{ id: string }>(
        '/api/v1/service-requests',
        {
          ...(worker ? { workerId: worker.userId } : {}),
          professionId: targetProfessionId,
          title: title.trim() || `Service request for ${professionName}`,
          description: `${description.trim()}\n\n${durationNote}`,
          preferredDate: toIsoDate(selectedDate),
          preferredTimeSlot:
            selectedTime === 'custom'
              ? customTime || undefined
              : selectedTime || undefined,
          urgency,
          verificationMode,
          serviceAddress: address.trim(),
          ...(coords
            ? {
                serviceLatitude: coords.latitude,
                serviceLongitude: coords.longitude,
              }
            : {}),
          ...(sitePhotos.length > 0 ? { sitePhotos } : {}),
          paymentMethod: worker ? paymentMethod : 'LATER',
        },
      );

      bookingId = response.data?.id;
      if (!response.success || !bookingId) {
        throw {
          error: { message: 'Could not create the booking. Please try again.' },
        };
      }

      if (paymentMethod !== 'ONLINE') {
        router.push('/requests');
        return;
      }

      // The API calculates the amount and opens the Razorpay order.
      const orderResponse = await api.post<PaymentOrder>(
        `/api/v1/service-requests/${bookingId}/payment/order`,
        { durationHours: duration },
      );
      const order = orderResponse.data;

      if (!order?.orderId) {
        throw { error: { message: 'Could not start the online payment.' } };
      }

      const payment = await openRazorpayCheckout({
        keyId: order.keyId,
        orderId: order.orderId,
        amount: order.amount,
        currency: order.currency,
        name: 'MistriPe',
        description: order.description,
        prefill: {
          name: user
            ? `${user.firstName} ${user.lastName ?? ''}`.trim()
            : undefined,
          contact: user?.phone ?? undefined,
        },
      });

      // Paying is optional: the booking already exists when the customer
      // closes the payment window.
      if (!payment) {
        router.push('/requests');
        return;
      }

      await api.post(`/api/v1/service-requests/${bookingId}/payment/verify`, {
        orderId: payment.razorpay_order_id,
        razorpayPaymentId: payment.razorpay_payment_id,
        razorpaySignature: payment.razorpay_signature,
      });

      router.push('/requests');
    } catch (err: any) {
      const message =
        err?.error?.message ||
        err?.message ||
        'Could not create the booking. Please try again.';
      setError(
        bookingId
          ? `${message} Your booking is saved, so you can pay from the request later.`
          : message,
      );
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

  if (!worker && workerParam) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-16 text-center sm:px-8">
        <h1 className="text-2xl font-semibold">Professional not found</h1>
        <Link href="/workers">
          <Button className="mt-5">Browse professionals</Button>
        </Link>
      </div>
    );
  }

  const isBroadcast = !worker;
  const name = worker
    ? `${worker.user.firstName} ${worker.user.lastName ?? ''}`.trim()
    : 'Nearby verified pros';

  return (
    <main className="mx-auto w-full max-w-7xl px-4 pb-32 pt-3 sm:p-8 lg:pb-8">
      {/* Phone header, as in the mobile booking screen */}
      <header className="relative mb-4 flex h-12 items-center justify-between border-b border-border lg:hidden">
        <Link
          href={worker ? `/worker/${worker.id}` : '/workers'}
          className="flex h-11 items-center gap-1 text-primary"
        >
          <ChevronLeft className="size-5" />
          <span className="w-[calc(100vw-9rem)] truncate text-sm">
            {worker ? `${worker.user.firstName}'s profile` : 'Discover'}
          </span>
        </Link>
        <h1 className="absolute left-1/2 -translate-x-1/2 text-base font-semibold">
          {isBroadcast ? 'Broadcast lead' : 'Book service'}
        </h1>
      </header>

      <nav
        aria-label="Breadcrumb"
        className="mb-6 hidden flex-wrap items-center gap-1 text-sm sm:flex"
      >
        <Link
          href="/workers"
          className="text-muted-foreground hover:text-foreground"
        >
          Discover
        </Link>
        <ChevronRight className="h-4 w-4 text-muted-foreground" />
        {worker ? (
          <>
            <Link
              href={`/worker/${worker.id}`}
              className="text-muted-foreground hover:text-foreground"
            >
              {name}
            </Link>
            <ChevronRight className="h-4 w-4 text-muted-foreground" />
          </>
        ) : null}
        <span className="font-medium">
          {isBroadcast ? 'Broadcast lead' : 'Book service'}
        </span>
      </nav>

      <div className="mb-6 sm:mb-8">
        <h1 className="hidden text-3xl font-semibold tracking-tight sm:block">
          {isBroadcast
            ? 'Post an open job to nearby pros'
            : 'Book your service'}
        </h1>
        <p className="text-sm text-muted-foreground sm:mt-2 sm:text-base">
          {isBroadcast
            ? 'Nearby verified professionals in your trade will receive your request and send a quote.'
            : 'Choose a time that works for you.'}
        </p>
      </div>

      <div className="grid items-start gap-8 lg:grid-cols-12">
        <div className="flex flex-col gap-6 lg:col-span-7">
          {worker ? (
            <Card className="rounded-xl border-border shadow-none">
              <CardContent className="flex flex-col gap-4 p-5">
                <div className="flex items-center gap-4">
                  {worker.user.avatarUrl ? (
                    <img
                      src={worker.user.avatarUrl}
                      alt={name}
                      className="h-16 w-16 rounded-lg object-cover"
                    />
                  ) : (
                    <div className="flex h-16 w-16 items-center justify-center rounded-lg bg-primary/10 text-xl font-semibold text-primary">
                      {name.charAt(0)}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-semibold">{name}</h2>
                      {worker.verificationStatus === 'VERIFIED' && (
                        <VerifiedBadge size={16} />
                      )}
                      {!worker.isAvailable && (
                        <Badge
                          variant="outline"
                          className="border-amber-500/40 text-amber-700 dark:text-amber-300"
                        >
                          Currently unavailable
                        </Badge>
                      )}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1 text-sm text-muted-foreground">
                      <Star className="h-4 w-4 fill-chart-3 text-chart-3" />
                      <span className="font-medium text-foreground">
                        {worker.averageRating
                          ? worker.averageRating.toFixed(1)
                          : 'New'}
                      </span>
                      <span>({worker.totalReviews})</span>
                      <span className="px-1">·</span>
                      <span>
                        {worker.hourlyRate != null
                          ? `₹${Math.round(worker.hourlyRate)}/hr`
                          : 'Rate on request'}
                      </span>
                    </div>
                  </div>
                </div>
                {worker.professions.length > 1 && (
                  <Field>
                    <FieldLabel htmlFor="worker-profession">
                      Service needed
                    </FieldLabel>
                    <Select
                      id="worker-profession"
                      value={selectedProfessionId}
                      onChange={(e) => setSelectedProfessionId(e.target.value)}
                      className="mt-1.5 h-10 rounded-xl"
                      options={worker.professions.map((p) => ({
                        value: p.id,
                        label: p.name,
                      }))}
                    />
                  </Field>
                )}
                <Field>
                  <FieldLabel>Urgency</FieldLabel>
                  <div className="mt-1.5 flex flex-wrap gap-2">
                    {(['NORMAL', 'URGENT', 'EMERGENCY'] as const).map(
                      (level) => (
                        <Button
                          key={level}
                          type="button"
                          size="sm"
                          variant={urgency === level ? 'default' : 'outline'}
                          onClick={() => setUrgency(level)}
                        >
                          {level}
                        </Button>
                      ),
                    )}
                  </div>
                </Field>
              </CardContent>
            </Card>
          ) : (
            <Card className="rounded-xl border-border shadow-none">
              <CardContent className="flex flex-col gap-4 p-5">
                <Field>
                  <FieldLabel htmlFor="broadcast-profession">
                    Service category
                  </FieldLabel>
                  <Select
                    id="broadcast-profession"
                    value={selectedProfessionId}
                    onChange={(e) => setSelectedProfessionId(e.target.value)}
                    className="mt-1.5 h-10 rounded-xl"
                    options={professions.map((p) => ({
                      value: p.id,
                      label: p.name,
                    }))}
                  />
                </Field>
                <Field>
                  <FieldLabel>Urgency</FieldLabel>
                  <div className="mt-1.5 flex gap-2">
                    {(['NORMAL', 'URGENT', 'EMERGENCY'] as const).map(
                      (level) => (
                        <Button
                          key={level}
                          type="button"
                          size="sm"
                          variant={urgency === level ? 'default' : 'outline'}
                          onClick={() => setUrgency(level)}
                        >
                          {level}
                        </Button>
                      ),
                    )}
                  </div>
                </Field>
              </CardContent>
            </Card>
          )}

          <section
            aria-labelledby="choose-date"
            className="flex flex-col gap-3"
          >
            <div className="flex items-center justify-between gap-3">
              <h2 id="choose-date" className="text-lg font-semibold">
                Choose a date
              </h2>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant={
                    selectedDate &&
                    toIsoDate(selectedDate) === toIsoDate(new Date())
                      ? 'default'
                      : 'outline'
                  }
                  onClick={() => setSelectedDate(new Date())}
                >
                  Today
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={(() => {
                    const tmr = new Date();
                    tmr.setDate(tmr.getDate() + 1);
                    return selectedDate &&
                      toIsoDate(selectedDate) === toIsoDate(tmr)
                      ? 'default'
                      : 'outline';
                  })()}
                  onClick={() => {
                    const tmr = new Date();
                    tmr.setDate(tmr.getDate() + 1);
                    setSelectedDate(tmr);
                  }}
                >
                  Tomorrow
                </Button>
              </div>
            </div>
            <Card className="rounded-xl border-border shadow-none">
              <CardContent className="flex justify-center p-5">
                <Calendar
                  selected={selectedDate}
                  minDate={new Date()}
                  onSelect={setSelectedDate}
                  className="max-w-sm"
                />
              </CardContent>
            </Card>
          </section>

          <section aria-labelledby="pick-time" className="flex flex-col gap-3">
            <h2 id="pick-time" className="text-lg font-semibold">
              Pick a start time
            </h2>
            {timeOptions.length > 0 ? (
              <div className="flex flex-wrap gap-3">
                {timeOptions.map((time) => (
                  <Button
                    key={time.value}
                    variant={
                      selectedTime === time.value ? 'default' : 'outline'
                    }
                    className="h-11 flex-1"
                    onClick={() => setSelectedTime(time.value)}
                  >
                    {time.label}
                  </Button>
                ))}
                <Button
                  variant={selectedTime === 'custom' ? 'default' : 'outline'}
                  className="h-11 flex-1"
                  onClick={() => setSelectedTime('custom')}
                >
                  Custom time
                </Button>
              </div>
            ) : (
              <p className="rounded-lg bg-muted px-3 py-3 text-sm text-muted-foreground">
                {slots.length === 0
                  ? `${
                      worker?.user.firstName ?? 'This professional'
                    } hasn't published availability yet. You can still pick a custom time.`
                  : 'No published times on this date. You can still pick a custom time.'}
              </p>
            )}
            {selectedTime === 'custom' && (
              <div className="rounded-xl border border-border bg-card p-4">
                <label
                  htmlFor="custom-start-time"
                  className="text-sm font-medium"
                >
                  Your preferred start time
                </label>
                <Input
                  id="custom-start-time"
                  type="time"
                  value={customTime}
                  onChange={(event) => setCustomTime(event.target.value)}
                  className="mt-2 h-11 rounded-xl px-3.5"
                />
                <p className="mt-1.5 text-xs text-muted-foreground">
                  The professional will confirm this time with you.
                </p>
              </div>
            )}
            {slots.length > 0 && worker && timeOptions.length > 0 && (
              <p className="text-xs text-muted-foreground">
                Based on {worker.user.firstName}&apos;s availability.
              </p>
            )}
          </section>

          <section
            aria-label="Service duration"
            className="flex items-center justify-between gap-4 rounded-xl border border-border bg-card p-4"
          >
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Clock3 className="size-5" />
              </span>
              <div className="min-w-0">
                <h2 className="text-sm font-semibold">Service duration</h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Used to calculate the initial estimate
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2 rounded-lg bg-muted/60 p-1">
              <Button
                variant="outline"
                size="icon"
                aria-label="Decrease duration"
                className="h-9 w-9 border-transparent bg-background shadow-sm"
                onClick={() => setDuration((value) => Math.max(1, value - 1))}
                disabled={duration === 1}
              >
                <Minus className="h-4 w-4" />
              </Button>
              <span className="min-w-20 text-center text-sm font-semibold">
                {duration} {duration === 1 ? 'hour' : 'hours'}
              </span>
              <Button
                variant="outline"
                size="icon"
                aria-label="Increase duration"
                className="h-9 w-9 border-transparent bg-background shadow-sm"
                onClick={() => setDuration((value) => Math.min(8, value + 1))}
                disabled={duration === 8}
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>
          </section>

          <Card className="rounded-2xl border-border/70 shadow-sm">
            <CardContent className="flex flex-col gap-5 p-5 sm:p-6">
              <Field>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <FieldLabel
                    htmlFor="service-address"
                    className="flex items-center gap-2 text-sm font-semibold"
                  >
                    <span className="flex size-7 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <MapPin className="size-3.5" />
                    </span>
                    Service address
                  </FieldLabel>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleUseCurrentLocation}
                    disabled={locating}
                    className="h-8 gap-1.5 text-xs"
                  >
                    {locating ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <Navigation className="size-3.5" />
                    )}
                    {locating ? 'Locating…' : 'Use current location'}
                  </Button>
                </div>
                {savedAddresses.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {savedAddresses.map((saved) => (
                      <Button
                        key={saved.id}
                        type="button"
                        size="sm"
                        variant={
                          address === saved.address ? 'default' : 'outline'
                        }
                        className="h-7 rounded-full px-3 text-xs"
                        onClick={() => {
                          setAddress(saved.address);
                          if (
                            typeof saved.latitude === 'number' &&
                            typeof saved.longitude === 'number'
                          ) {
                            setCoords({
                              latitude: saved.latitude,
                              longitude: saved.longitude,
                            });
                          } else {
                            setCoords(null);
                          }
                        }}
                      >
                        <MapPin className="mr-1 size-3" />
                        {saved.label}
                      </Button>
                    ))}
                  </div>
                )}
                <AddressAutocompleteInput
                  id="service-address"
                  value={address}
                  onChange={(value) => {
                    setAddress(value);
                    if (coords) setCoords(null);
                  }}
                  onSelect={(suggestion) => {
                    if (
                      typeof suggestion.latitude === 'number' &&
                      typeof suggestion.longitude === 'number'
                    ) {
                      setCoords({
                        latitude: suggestion.latitude,
                        longitude: suggestion.longitude,
                      });
                    }
                  }}
                  placeholder="Flat, street, area, city"
                  className="mt-2 h-11 rounded-xl px-3.5"
                />
                <p className="mt-1.5 text-xs text-muted-foreground">
                  Where should the professional arrive?
                </p>
              </Field>
              <Field>
                <FieldLabel
                  htmlFor="service-description"
                  className="text-sm font-semibold"
                >
                  What do you need help with?
                </FieldLabel>
                <Textarea
                  id="service-description"
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  placeholder={`e.g. ${
                    primary?.name ?? 'Service'
                  } visit for a repair`}
                  className="mt-2 min-h-28 rounded-xl"
                />
                <p className="mt-1.5 text-xs text-muted-foreground">
                  Add details so the professional can arrive prepared.
                </p>
              </Field>

              <Field>
                <div className="flex items-center justify-between">
                  <FieldLabel className="text-sm font-semibold">
                    Site / problem photos (optional)
                  </FieldLabel>
                  <span className="text-xs text-muted-foreground">
                    {sitePhotos.length}/4 · Auto-compressed
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap gap-3">
                  {sitePhotos.map((src, idx) => (
                    <div
                      key={`${idx}-${src.slice(0, 24)}`}
                      className="relative size-20 overflow-hidden rounded-xl border border-border bg-muted"
                    >
                      <img
                        src={src}
                        alt={`Site photo ${idx + 1}`}
                        className="size-full object-cover"
                      />
                      <button
                        type="button"
                        aria-label={`Remove site photo ${idx + 1}`}
                        onClick={() =>
                          setSitePhotos((prev) =>
                            prev.filter((_, i) => i !== idx),
                          )
                        }
                        className="absolute right-1 top-1 inline-flex size-5 items-center justify-center rounded-full bg-black/70 text-white hover:bg-black"
                      >
                        <X className="size-3" />
                      </button>
                    </div>
                  ))}
                  {sitePhotos.length < 4 && (
                    <label className="flex size-20 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-border bg-muted/30 text-xs text-muted-foreground transition-colors hover:border-primary hover:bg-primary/5 hover:text-primary">
                      {photoUploading ? (
                        <Loader2 className="size-5 animate-spin" />
                      ) : (
                        <Camera className="size-5" />
                      )}
                      <span>{photoUploading ? 'Adding…' : 'Add photo'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        disabled={photoUploading}
                        className="sr-only"
                        onChange={(e) => {
                          void handleSitePhotos(e.target.files);
                          e.target.value = '';
                        }}
                      />
                    </label>
                  )}
                </div>
                <p className="mt-1.5 text-xs text-muted-foreground">
                  Upload up to 4 photos of the issue so pros can give accurate
                  quotes.
                </p>
              </Field>
            </CardContent>
          </Card>
        </div>

        <aside className="flex flex-col gap-4 lg:col-span-5">
          <Card className="sticky top-6 rounded-xl border-border shadow-sm">
            <CardContent className="flex flex-col gap-5 p-6">
              <h2 className="text-xl font-semibold">Price estimate</h2>
              <div className="flex items-center justify-between gap-4 text-sm text-muted-foreground">
                <span>Estimated labour</span>
                <span>
                  ₹{Math.round(hourlyRate)} × {duration}{' '}
                  {duration === 1 ? 'hour' : 'hours'} = ₹{Math.round(total)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-4 text-sm text-muted-foreground">
                <span>Platform fee</span>
                <span>₹0</span>
              </div>
              {worker?.minimumCharge != null && (
                <div className="flex items-center justify-between gap-4 text-sm text-muted-foreground">
                  <span>Minimum visit charge</span>
                  <span>₹{Math.round(worker.minimumCharge)}</span>
                </div>
              )}
              <Separator />
              <div className="flex items-center justify-between gap-4">
                <span className="text-sm font-medium">
                  Estimated service amount
                </span>
                <span className="text-xl font-semibold">
                  ₹{Math.round(estimatedTotal)}
                </span>
              </div>
              <p className="text-sm text-muted-foreground">
                The final amount is confirmed with the professional before work
                begins.
              </p>

              <div className="flex items-end justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold">Payment preference</h3>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Choose how you want to settle this booking.
                  </p>
                </div>
                <Wallet className="size-5 text-muted-foreground" />
              </div>
              <div className="grid grid-cols-1 gap-3">
                {[
                  {
                    id: 'ONLINE' as const,
                    icon: CreditCard,
                    title: 'Pay online now',
                    description: 'UPI, cards or netbanking via Razorpay',
                    disabled: Math.round(total) < 1,
                  },
                  {
                    id: 'LATER' as const,
                    icon: Wallet,
                    title: 'Pay after the service',
                    description: 'Pay the professional by cash or UPI',
                    disabled: false,
                  },
                ].map((option) => {
                  const selected = paymentMethod === option.id;
                  const Icon = option.icon;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      aria-pressed={selected}
                      disabled={option.disabled}
                      onClick={() => setPaymentMethod(option.id)}
                      className={`flex min-h-[68px] items-center gap-3 rounded-xl border px-3.5 py-3 text-left transition-colors ${
                        selected
                          ? 'border-primary bg-primary/5 ring-1 ring-primary/20'
                          : 'border-border bg-background hover:border-primary/40 hover:bg-muted/30'
                      } ${
                        option.disabled ? 'cursor-not-allowed opacity-50' : ''
                      }`}
                    >
                      <span
                        className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${
                          selected
                            ? 'bg-primary text-primary-foreground'
                            : 'bg-muted text-muted-foreground'
                        }`}
                      >
                        <Icon className="size-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium">
                          {option.title}
                        </span>
                        <span className="mt-0.5 block text-xs text-muted-foreground">
                          {option.description}
                        </span>
                      </span>
                      <span
                        className={`flex size-5 shrink-0 items-center justify-center rounded-full border ${
                          selected
                            ? 'border-primary bg-primary text-primary-foreground'
                            : 'border-border'
                        }`}
                      >
                        {selected && <Check className="size-3.5" />}
                      </span>
                    </button>
                  );
                })}
              </div>
              {paymentMethod === 'ONLINE' && Math.round(total) < 1 && (
                <p className="text-xs text-muted-foreground">
                  Online payment needs an hourly rate. Ask the professional to
                  quote a price first.
                </p>
              )}

              <Separator />
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold">Service safety</h3>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Choose how job start and finish are verified.
                    </p>
                  </div>
                  <CheckCircle className="size-5 shrink-0 text-primary" />
                </div>
                <div className="mt-3 grid grid-cols-1 gap-2.5">
                  {[
                    {
                      id: 'VERIFIED' as const,
                      title: 'Verified mode',
                      subtitle: 'OTPs on start & finish',
                      tooltip:
                        'Check-in and check-out OTPs are required when the worker arrives and finishes.',
                    },
                    {
                      id: 'QUICK' as const,
                      title: 'Quick mode',
                      subtitle: 'No OTPs · start & finish times saved',
                      tooltip:
                        'Skips OTP codes; arrival and completion times are still recorded.',
                    },
                  ].map((option) => {
                    const selected = verificationMode === option.id;
                    return (
                      <div
                        key={option.id}
                        role="button"
                        tabIndex={0}
                        aria-pressed={selected}
                        onClick={() => setVerificationMode(option.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setVerificationMode(option.id);
                          }
                        }}
                        className={`flex min-h-[56px] cursor-pointer items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
                          selected
                            ? 'border-primary bg-primary/5 ring-1 ring-primary/20'
                            : 'border-border bg-background hover:border-primary/40 hover:bg-muted/30'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="text-sm font-medium">
                              {option.title}
                            </span>
                            <InfoTooltipButton
                              label={`About ${option.title}`}
                              text={option.tooltip}
                            />
                          </div>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {option.subtitle}
                          </p>
                        </div>
                        <span
                          className={`flex size-5 shrink-0 items-center justify-center rounded-full border ${
                            selected
                              ? 'border-primary bg-primary text-primary-foreground'
                              : 'border-border'
                          }`}
                        >
                          {selected && <Check className="size-3.5" />}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {error && (
                <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
                  {error}
                </p>
              )}

              <Button
                className="hidden h-12 w-full text-base font-semibold lg:flex"
                onClick={handleSubmit}
                disabled={submitting}
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <>
                    {paymentMethod === 'ONLINE'
                      ? `Confirm booking & pay · ₹${Math.round(estimatedTotal)}`
                      : `Book without payment · Pay later`}
                  </>
                )}
              </Button>
              {!isAuthenticated && (
                <p className="text-center text-xs text-muted-foreground">
                  Sign in to confirm this booking.
                </p>
              )}
              {worker?.user?.phone && (
                <a
                  href={`tel:${worker.user.phone}`}
                  className="flex h-12 w-full items-center justify-center gap-2 rounded-lg border border-border text-base font-semibold text-foreground"
                >
                  <Phone className="h-4 w-4 text-muted-foreground" />
                  Call {worker.user.firstName} · {worker.user.phone}
                </a>
              )}
              <p className="text-center text-xs text-muted-foreground">
                Speak directly — no booking payment needed
              </p>

              <Separator />

              <div className="space-y-2 rounded-xl bg-muted/40 p-3 text-xs text-muted-foreground">
                <div className="flex items-start gap-2">
                  <LockKeyhole className="mt-0.5 h-3.5 w-3.5 shrink-0 text-foreground/70" />
                  <span>
                    {paymentMethod === 'ONLINE'
                      ? 'Secure payment by Razorpay. Your booking is saved even if you close the payment window.'
                      : 'Payment is arranged directly with the professional.'}
                  </span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-2">
                  {user ? (
                    <span>
                      Booking as{' '}
                      <strong className="font-medium text-foreground">
                        {user.firstName}
                      </strong>
                      {user.phone ? ` · ${user.phone}` : ''}
                    </span>
                  ) : (
                    <span />
                  )}
                  <Link
                    href="/support"
                    className="font-medium text-primary hover:underline"
                  >
                    Need help?
                  </Link>
                </div>
              </div>
            </CardContent>
          </Card>
        </aside>
      </div>

      {/* Phone: sticky confirm bar with the running total */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur lg:hidden">
        {error && (
          <p className="mb-2 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        )}
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs text-muted-foreground">Estimated amount</p>
            <p className="text-lg font-semibold">
              ₹{Math.round(estimatedTotal)}
            </p>
          </div>
          <Button
            className="h-11 flex-1 font-semibold"
            onClick={handleSubmit}
            disabled={submitting}
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <>
                {paymentMethod === 'ONLINE'
                  ? `Pay ₹${Math.round(estimatedTotal)} & book`
                  : 'Book without payment'}
              </>
            )}
          </Button>
        </div>
      </div>
    </main>
  );
}

export default function Page() {
  return (
    <div className="bg-background text-foreground">
      <Suspense
        fallback={
          <div className="mx-auto flex min-h-[50vh] w-full max-w-7xl items-center justify-center px-4 sm:px-8">
            <Loader2 className="h-7 w-7 animate-spin text-primary" />
          </div>
        }
      >
        <NewRequestPage />
      </Suspense>
    </div>
  );
}
