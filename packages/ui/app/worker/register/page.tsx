'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm, type FieldErrors } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Briefcase,
  MapPin,
  DollarSign,
  Clock,
  CheckCircle,
  Loader2,
  ArrowRight,
  ArrowLeft,
  Shield,
  Camera,
  FileText,
  User,
} from 'lucide-react';
import { Alert, Button } from '@/components/design/ui';
import { Input } from '@/components/design/ui';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/design/ui';
import { Badge } from '@/components/design/ui';
import { CameraCapture } from '@/components/ui/camera-capture';
import { AadhaarUpload } from '@/components/ui/aadhaar-upload';
import { AddressAutocompleteInput } from '@/components/shared/address-autocomplete-input';
import { api } from '@/lib/api';
import {
  CountryFlag,
  splitPhoneWithCountry,
} from '@/components/ui/country-code-select';
import { useAuthStore } from '@/stores/auth';
import type { AuthResponse } from '@/types';

interface Profession {
  id: string;
  name: string;
  slug: string;
  categoryGroup: string;
}

const workerSchema = z.object({
  bio: z.string().min(20, 'Bio must be at least 20 characters').max(500),
  experience: z.number().min(0).max(50),
  serviceRadius: z
    .number()
    .min(1)
    .max(50, 'Service radius must be at most 50 km'),
  hourlyRate: z.number().min(0),
  city: z.string().min(2, 'City is required'),
  state: z.string().min(2, 'State is required'),
  address: z.string().min(5, 'Address is required'),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
  emergencyAvailable: z.boolean().default(false),
});

type WorkerFormData = z.infer<typeof workerSchema>;

const TOTAL_STEPS = 4;

const stepInfo = [
  {
    number: 1,
    title: 'Services',
    icon: Briefcase,
    description: 'Select professions',
  },
  { number: 2, title: 'Profile', icon: User, description: 'Your details' },
  { number: 3, title: 'Location', icon: MapPin, description: 'Service area' },
  { number: 4, title: 'Verify', icon: Shield, description: 'Identity proof' },
];

function WorkerRegisterPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  // Onboarding links carry the number and the service, e.g.
  // /worker/register?phone=7860414242&profession=Plumber
  const requestedPhone = searchParams.get('phone')?.trim() ?? '';
  const requestedPhoneSplit = splitPhoneWithCountry(requestedPhone || null);
  const requestedProfession = searchParams.get('profession')?.trim() ?? '';
  const {
    user,
    isAuthenticated,
    isLoading: authLoading,
    hydrated,
  } = useAuthStore();
  const [step, setStep] = useState(1);
  const [matchedProfession, setMatchedProfession] = useState<string | null>(
    null,
  );
  const [professions, setProfessions] = useState<Profession[]>([]);
  const [selectedProfessions, setSelectedProfessions] = useState<string[]>([]);
  const [primaryProfession, setPrimaryProfession] = useState<string>('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  // Verification data
  const [selfieImage, setSelfieImage] = useState<string | null>(null);
  const [aadhaarData, setAadhaarData] = useState<{
    frontImage: string;
    backImage?: string;
    aadhaarNumber?: string;
  } | null>(null);

  const form = useForm<WorkerFormData>({
    resolver: zodResolver(workerSchema),
    defaultValues: {
      bio: '',
      experience: undefined,
      serviceRadius: undefined,
      hourlyRate: undefined,
      city: '',
      state: '',
      address: '',
      emergencyAvailable: false,
    },
  });

  // Preselect the profession from the onboarding link so the worker does not
  // have to search for the service they were invited for.
  const applyRequestedProfession = useCallback(
    (list: Profession[]) => {
    if (!requestedProfession || list.length === 0) return;

    const wanted = requestedProfession.toLowerCase();
    const match =
      list.find((item) => item.slug.toLowerCase() === wanted) ??
      list.find((item) => item.name.toLowerCase() === wanted) ??
      list.find(
        (item) =>
          item.name.toLowerCase().includes(wanted) ||
          wanted.includes(item.name.toLowerCase()),
      );

    if (!match) return;

    setSelectedProfessions((prev) =>
      prev.includes(match.id) ? prev : [...prev, match.id],
    );
    setPrimaryProfession(match.id);
    setMatchedProfession(match.id);
    // The service is already chosen, so start on the profile step.
    setStep((current) => (current === 1 ? 2 : current));
    },
    [requestedProfession],
  );

  const fetchProfessions = useCallback(async () => {
    try {
      const response = await api.get<Profession[]>('/api/v1/professions');
      if (response.success && response.data) {
        setProfessions(response.data);
        applyRequestedProfession(response.data);
      }
    } catch (error) {
      console.error('Failed to fetch professions:', error);
    }
  }, [applyRequestedProfession]);

  useEffect(() => {
    if (!hydrated) return;

    if (!authLoading && !isAuthenticated) {
      // Keep the onboarding context across sign-in: the return URL carries the
      // same query string and the auth screen prefills the phone number.
      const registerParams = new URLSearchParams();
      if (requestedPhone) registerParams.set('phone', requestedPhone);
      if (requestedProfession)
        registerParams.set('profession', requestedProfession);
      const returnUrl = `/worker/register${
        registerParams.size ? `?${registerParams.toString()}` : ''
      }`;
      const authParams = new URLSearchParams({ return: returnUrl });
      if (requestedPhone) authParams.set('phone', requestedPhone);
      router.push(`/auth?${authParams.toString()}`);
      return;
    }

    let cancelled = false;

    const init = async () => {
      if (isAuthenticated && user?.role === 'WORKER') {
        // A WORKER role without a worker profile means an earlier registration
        // never finished (e.g. the submit failed). Let them complete it here
        // instead of bouncing to a dashboard that has no profile to show.
        const hasProfile = await api
          .get('/api/v1/workers/me/profile')
          .then((response) => Boolean(response.success))
          .catch(() => false);

        if (cancelled) return;

        if (hasProfile) {
          router.push('/worker/dashboard');
          return;
        }
      }

      fetchProfessions();
    };

    init();

    return () => {
      cancelled = true;
    };
  }, [
    isAuthenticated,
    authLoading,
    hydrated,
    user,
    router,
    requestedPhone,
    requestedProfession,
    fetchProfessions,
  ]);

  const toggleProfession = (id: string) => {
    setSelectedProfessions((prev) => {
      if (prev.includes(id)) {
        if (primaryProfession === id) {
          setPrimaryProfession('');
        }
        return prev.filter((p) => p !== id);
      }
      if (prev.length === 0) {
        setPrimaryProfession(id);
      }
      return [...prev, id];
    });
  };

  const handleSubmit = async (data: WorkerFormData) => {
    if (selectedProfessions.length === 0) {
      setError('Please select at least one profession');
      return;
    }

    if (!primaryProfession) {
      setError('Please select a primary profession');
      return;
    }

    if (!selfieImage) {
      setError('Please capture your selfie for verification');
      setStep(4);
      return;
    }

    if (!aadhaarData?.frontImage) {
      setError('Please upload your Aadhaar card for verification');
      setStep(4);
      return;
    }

    setIsLoading(true);
    setError('');

    try {
      const orderedProfessions = primaryProfession
        ? [
            primaryProfession,
            ...selectedProfessions.filter((id) => id !== primaryProfession),
          ]
        : selectedProfessions;
      const payload = {
        ...data,
        firstName: user?.firstName || 'Worker',
        lastName: user?.lastName,
        role: 'WORKER' as const,
        professionIds: orderedProfessions,
        latitude: data.latitude ?? 28.6139,
        longitude: data.longitude ?? 77.209,
        verification: {
          selfieImage,
          aadhaarFrontImage: aadhaarData.frontImage,
          aadhaarBackImage: aadhaarData.backImage,
          aadhaarNumber: aadhaarData.aadhaarNumber,
        },
      };
      const response = await api.post<AuthResponse>(
        '/api/v1/auth/register/worker',
        payload,
      );

      if (response.success && response.data) {
        // The registration promotes the account from USER to WORKER and issues
        // fresh tokens. Persist both so the worker dashboard/profile (including
        // a PENDING verification profile) is immediately accessible.
        useAuthStore
          .getState()
          .setAuth(response.data.user, response.data.tokens);
        router.push('/worker/dashboard?registered=true');
      }
    } catch (err: any) {
      setError(err.error?.message || 'Failed to register as worker');
    } finally {
      setIsLoading(false);
    }
  };

  // Which wizard step each form field lives on, so validation errors can be
  // surfaced on the step that actually renders that input.
  const fieldSteps: Record<string, number> = {
    bio: 2,
    experience: 2,
    serviceRadius: 2,
    hourlyRate: 2,
    latitude: 2,
    longitude: 2,
    emergencyAvailable: 2,
    city: 3,
    state: 3,
    address: 3,
  };

  const handleInvalid = (errors: FieldErrors<WorkerFormData>) => {
    const firstField = Object.keys(errors)[0];
    if (!firstField) {
      setError('Please complete all required fields');
      return;
    }

    const message = (errors as Record<string, { message?: string }>)[firstField]
      ?.message;
    setError(message || 'Please complete all required fields');
    setStep(fieldSteps[firstField] ?? 2);
  };

  // Validate the fields of the current step before advancing, otherwise the
  // user can reach step 4 with invalid data and the final submit silently fails.
  const goToStep = async (
    nextStep: number,
    fields: (keyof WorkerFormData)[],
  ) => {
    const valid = await form.trigger(fields);
    if (!valid) return;

    setError('');
    setStep(nextStep);
  };

  const handleFinalSubmit = () => {
    form.handleSubmit(handleSubmit, handleInvalid)();
  };

  // Group professions by category
  const groupedProfessions = professions.reduce((acc, prof) => {
    const group = prof.categoryGroup || 'Other';
    if (!acc[group]) acc[group] = [];
    acc[group].push(prof);
    return acc;
  }, {} as Record<string, Profession[]>);

  const canProceedToNext = () => {
    switch (step) {
      case 1:
        return selectedProfessions.length > 0;
      case 2:
        return true; // Form validation will handle this
      case 3:
        return true; // Form validation will handle this
      case 4:
        return selfieImage && aadhaarData?.frontImage;
      default:
        return true;
    }
  };

  if (authLoading || !hydrated) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="size-6 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <main className="mx-auto w-full max-w-3xl px-4 pb-10 pt-4 sm:px-8 sm:py-10">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-2xl">Become a service provider</CardTitle>
          <CardDescription>
            Register as a worker and start earning by providing services.
          </CardDescription>
        </CardHeader>

        <CardContent className="flex flex-col gap-6">
          {error && <Alert variant="destructive">{error}</Alert>}

          {(matchedProfession || requestedPhone) && (
            <div className="rounded-lg bg-accent/50 px-4 py-3 text-sm text-accent-foreground">
              <span className="font-medium">Onboarding link</span>
              {matchedProfession && (
                <>
                  {' · '}
                  Service:{' '}
                  {professions.find((p) => p.id === matchedProfession)?.name}
                </>
              )}
              {requestedPhone && (
                <>
                  {' · Mobile: '}
                  <span className="inline-flex items-center gap-1.5 align-middle">
                    <CountryFlag
                      code={requestedPhoneSplit.country.code}
                      flag={requestedPhoneSplit.country.flag}
                    />
                    {requestedPhoneSplit.country.dial}{' '}
                    {requestedPhoneSplit.digits}
                  </span>
                </>
              )}
            </div>
          )}

          {/* Progress Steps */}
          <div className="mb-8">
            {/* Desktop Progress */}
            <div className="hidden sm:flex items-center justify-between">
              {stepInfo.map((s, index) => (
                <div key={s.number} className="flex items-center flex-1">
                  <div className="flex flex-col items-center">
                    <div
                      className={`flex size-10 items-center justify-center rounded-lg text-sm font-medium transition-colors ${
                        step >= s.number
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-muted text-muted-foreground'
                      }`}
                    >
                      {step > s.number ? (
                        <CheckCircle className="w-5 h-5" />
                      ) : (
                        <s.icon className="w-5 h-5" />
                      )}
                    </div>
                    <span
                      className={`text-xs font-medium mt-2 ${
                        step >= s.number
                          ? 'text-foreground'
                          : 'text-muted-foreground'
                      }`}
                    >
                      {s.title}
                    </span>
                  </div>
                  {index < stepInfo.length - 1 && (
                    <div
                      className={`mx-3 h-1 flex-1 rounded ${
                        step > s.number ? 'bg-primary' : 'bg-muted'
                      }`}
                    />
                  )}
                </div>
              ))}
            </div>

            {/* Mobile Progress */}
            <div className="sm:hidden">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium text-muted-foreground">
                  Step {step} of {TOTAL_STEPS}
                </span>
                <span className="text-sm font-medium text-primary">
                  {stepInfo[step - 1]?.title}
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full bg-primary transition-all duration-300"
                  style={{ width: `${(step / TOTAL_STEPS) * 100}%` }}
                />
              </div>
            </div>
          </div>

          {/* Step 1: Select Professions */}
          {step === 1 && (
            <div className="space-y-6">
              <div>
                <h3 className="font-semibold text-lg mb-2">
                  Select Your Professions
                </h3>
                <p className="text-sm text-muted-foreground">
                  Choose the services you can provide. You can select multiple.
                </p>
              </div>

              {Object.entries(groupedProfessions).map(([group, profs]) => (
                <div key={group}>
                  <p className="text-sm font-medium text-muted-foreground mb-2">
                    {group}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {profs.map((prof) => (
                      <Badge
                        key={prof.id}
                        variant={
                          selectedProfessions.includes(prof.id)
                            ? 'default'
                            : 'outline'
                        }
                        className="cursor-pointer py-2 px-3 text-sm"
                        onClick={() => toggleProfession(prof.id)}
                      >
                        {prof.name}
                        {primaryProfession === prof.id && ' ★'}
                      </Badge>
                    ))}
                  </div>
                </div>
              ))}

              {selectedProfessions.length > 1 && (
                <div className="rounded-xl bg-accent/50 p-4">
                  <p className="text-sm font-medium mb-2">
                    Select Primary Profession
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {selectedProfessions.map((id) => {
                      const prof = professions.find((p) => p.id === id);
                      return (
                        <Badge
                          key={id}
                          variant={
                            primaryProfession === id ? 'default' : 'outline'
                          }
                          className="cursor-pointer"
                          onClick={() => setPrimaryProfession(id)}
                        >
                          {prof?.name}
                        </Badge>
                      );
                    })}
                  </div>
                </div>
              )}

              <Button
                className="w-full h-12"
                onClick={() => setStep(2)}
                disabled={selectedProfessions.length === 0}
              >
                Continue
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            </div>
          )}

          {/* Step 2: Profile Details */}
          {step === 2 && (
            <div className="space-y-5">
              <div>
                <h3 className="font-semibold text-lg mb-2">Your Profile</h3>
                <p className="text-sm text-muted-foreground">
                  Tell customers about your experience and skills
                </p>
              </div>

              <div>
                <label className="text-sm font-medium">
                  Bio / Description *
                </label>
                <textarea
                  {...form.register('bio')}
                  className="mt-1.5 min-h-[120px] w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground shadow-xs transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                  placeholder="Describe your experience, skills, and what makes you stand out..."
                />
                {form.formState.errors.bio && (
                  <p className="text-sm text-destructive mt-1">
                    {form.formState.errors.bio.message}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-muted-foreground" />
                    Experience (years)
                  </label>
                  <Input
                    type="number"
                    {...form.register('experience', { valueAsNumber: true })}
                    min={0}
                    max={50}
                    placeholder="Experience in years"
                    className="mt-1.5"
                  />
                  {form.formState.errors.experience && (
                    <p className="text-sm text-destructive mt-1">
                      {form.formState.errors.experience.message}
                    </p>
                  )}
                </div>
                <div>
                  <label className="text-sm font-medium flex items-center gap-1.5">
                    <DollarSign className="w-4 h-4 text-muted-foreground" />
                    Hourly Rate (₹)
                  </label>
                  <Input
                    type="number"
                    {...form.register('hourlyRate', { valueAsNumber: true })}
                    min={0}
                    placeholder="Hourly rate (₹)"
                    className="mt-1.5"
                  />
                  {form.formState.errors.hourlyRate && (
                    <p className="text-sm text-destructive mt-1">
                      {form.formState.errors.hourlyRate.message}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label className="text-sm font-medium flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-muted-foreground" />
                  Service Radius (km)
                </label>
                <Input
                  type="number"
                  {...form.register('serviceRadius', { valueAsNumber: true })}
                  min={1}
                  max={100}
                  placeholder="Service radius (km)"
                  className="mt-1.5"
                />
                {form.formState.errors.serviceRadius && (
                  <p className="text-sm text-destructive mt-1">
                    {form.formState.errors.serviceRadius.message}
                  </p>
                )}
                <p className="text-xs text-muted-foreground mt-1">
                  How far are you willing to travel for jobs?
                </p>
              </div>

              <div className="flex items-center gap-3 rounded-xl bg-accent/50 p-4">
                <input
                  type="checkbox"
                  {...form.register('emergencyAvailable')}
                  id="emergency"
                  className="w-5 h-5 rounded"
                />
                <div>
                  <label htmlFor="emergency" className="text-sm font-medium">
                    Available for emergency services
                  </label>
                  <p className="text-xs text-muted-foreground">
                    You may receive urgent requests 24/7
                  </p>
                </div>
              </div>

              <div className="flex gap-3 pt-4">
                <Button
                  variant="outline"
                  onClick={() => setStep(1)}
                  className="h-12"
                >
                  <ArrowLeft className="w-4 h-4 mr-2" />
                  Back
                </Button>
                <Button
                  className="flex-1 h-12"
                  onClick={() =>
                    goToStep(3, [
                      'bio',
                      'experience',
                      'hourlyRate',
                      'serviceRadius',
                    ])
                  }
                >
                  Continue
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              </div>
            </div>
          )}

          {/* Step 3: Location */}
          {step === 3 && (
            <div className="space-y-5">
              <div>
                <h3 className="font-semibold text-lg mb-2">Your Location</h3>
                <p className="text-sm text-muted-foreground">
                  This helps customers find you based on their location
                </p>
              </div>

              <div>
                <label className="text-sm font-medium">Address *</label>
                <AddressAutocompleteInput
                  aria-label="Street address or area"
                  value={form.watch('address')}
                  onChange={(value) =>
                    form.setValue('address', value, { shouldValidate: true })
                  }
                  onSelect={(suggestion) => {
                    if (
                      typeof suggestion.latitude === 'number' &&
                      typeof suggestion.longitude === 'number'
                    ) {
                      form.setValue('latitude', suggestion.latitude, {
                        shouldValidate: true,
                      });
                      form.setValue('longitude', suggestion.longitude, {
                        shouldValidate: true,
                      });
                    }
                    if (suggestion.city) {
                      form.setValue('city', suggestion.city, {
                        shouldValidate: true,
                      });
                    }
                    if (suggestion.state) {
                      form.setValue('state', suggestion.state, {
                        shouldValidate: true,
                      });
                    }
                  }}
                  placeholder="Street address or area"
                  className="mt-1.5"
                />
                {form.formState.errors.address && (
                  <p className="text-sm text-destructive mt-1">
                    {form.formState.errors.address.message}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium">City *</label>
                  <Input
                    {...form.register('city')}
                    placeholder="City"
                    className="mt-1.5"
                  />
                  {form.formState.errors.city && (
                    <p className="text-sm text-destructive mt-1">
                      {form.formState.errors.city.message}
                    </p>
                  )}
                </div>
                <div>
                  <label className="text-sm font-medium">State *</label>
                  <Input
                    {...form.register('state')}
                    placeholder="State"
                    className="mt-1.5"
                  />
                  {form.formState.errors.state && (
                    <p className="text-sm text-destructive mt-1">
                      {form.formState.errors.state.message}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex gap-3 pt-4">
                <Button
                  variant="outline"
                  onClick={() => setStep(2)}
                  className="h-12"
                >
                  <ArrowLeft className="w-4 h-4 mr-2" />
                  Back
                </Button>
                <Button
                  className="flex-1 h-12"
                  onClick={() => goToStep(4, ['city', 'state', 'address'])}
                >
                  Continue
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              </div>
            </div>
          )}

          {/* Step 4: Identity Verification */}
          {step === 4 && (
            <div className="space-y-6">
              <div>
                <h3 className="font-semibold text-lg mb-2">
                  Identity Verification
                </h3>
                <p className="text-sm text-muted-foreground">
                  Verify your identity to build trust with customers
                </p>
              </div>

              {/* Verification Status */}
              <div className="grid grid-cols-2 gap-3">
                <div
                  className={`rounded-xl p-4 ring-1 ${
                    selfieImage
                      ? 'bg-chart-5/10 ring-chart-5/40'
                      : 'bg-muted ring-foreground/10'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Camera
                      className={`size-5 ${
                        selfieImage ? 'text-chart-5' : 'text-muted-foreground'
                      }`}
                    />
                    <span className="text-sm font-medium">Live photo</span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    {selfieImage ? 'Captured ✓' : 'Required'}
                  </p>
                </div>
                <div
                  className={`rounded-xl p-4 ring-1 ${
                    aadhaarData?.frontImage
                      ? 'bg-chart-5/10 ring-chart-5/40'
                      : 'bg-muted ring-foreground/10'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <FileText
                      className={`size-5 ${
                        aadhaarData?.frontImage
                          ? 'text-chart-5'
                          : 'text-muted-foreground'
                      }`}
                    />
                    <span className="text-sm font-medium">Aadhaar card</span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    {aadhaarData?.frontImage ? 'Uploaded ✓' : 'Required'}
                  </p>
                </div>
              </div>

              {/* Live Selfie Capture */}
              <div className="rounded-xl bg-card p-4 ring-1 ring-foreground/10 sm:p-6">
                <div className="mb-4 flex items-center gap-2">
                  <div className="flex size-8 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                    <Camera className="size-4" />
                  </div>
                  <div>
                    <h4 className="font-medium">Live photo capture</h4>
                    <p className="text-xs text-muted-foreground">
                      Take a real-time selfie for verification
                    </p>
                  </div>
                </div>

                <CameraCapture
                  onCapture={(image) => setSelfieImage(image)}
                  capturedImage={selfieImage}
                />
              </div>

              {/* Aadhaar Upload */}
              <div className="rounded-xl bg-card p-4 ring-1 ring-foreground/10 sm:p-6">
                <div className="mb-4 flex items-center gap-2">
                  <div className="flex size-8 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                    <FileText className="size-4" />
                  </div>
                  <div>
                    <h4 className="font-medium">Aadhaar card upload</h4>
                    <p className="text-xs text-muted-foreground">
                      Upload your Aadhaar for identity proof
                    </p>
                  </div>
                </div>

                <AadhaarUpload
                  onUpload={(data) => setAadhaarData(data)}
                  frontImage={aadhaarData?.frontImage}
                  backImage={aadhaarData?.backImage}
                  aadhaarNumber={aadhaarData?.aadhaarNumber}
                />
              </div>

              <div className="flex gap-3 pt-4">
                <Button
                  variant="outline"
                  onClick={() => setStep(3)}
                  className="h-12"
                >
                  <ArrowLeft className="w-4 h-4 mr-2" />
                  Back
                </Button>
                <Button
                  className="flex-1 h-12"
                  onClick={handleFinalSubmit}
                  disabled={
                    isLoading ||
                    !selfieImage ||
                    !aadhaarData?.frontImage ||
                    !selectedProfessions.length ||
                    !primaryProfession
                  }
                >
                  {isLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      <CheckCircle className="w-4 h-4 mr-2" />
                      Complete Registration
                    </>
                  )}
                </Button>
              </div>

              {/* Trust Banner */}
              <div className="flex items-start gap-3 rounded-xl bg-accent/50 p-4">
                <Shield className="mt-0.5 size-5 shrink-0 text-accent-foreground" />
                <div>
                  <p className="text-sm font-medium text-accent-foreground">
                    Your data is secure
                  </p>
                  <p className="mt-0.5 text-xs text-accent-foreground/80">
                    All documents are encrypted and stored securely. We never
                    share your personal information.
                  </p>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </main>
  );
}

export default function WorkerRegisterPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[60vh] items-center justify-center">
          <Loader2 className="size-6 animate-spin text-primary" />
        </div>
      }
    >
      <WorkerRegisterPageInner />
    </Suspense>
  );
}
