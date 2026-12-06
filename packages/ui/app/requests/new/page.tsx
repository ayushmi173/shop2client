'use client';

import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Loader2, AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { api } from '@/lib/api';
import { useAuthStore } from '@/stores/auth';

const createRequestSchema = z.object({
  title: z.string().min(5, 'Title must be at least 5 characters').max(200),
  description: z.string().min(10, 'Description must be at least 10 characters').max(2000),
  preferredDate: z.string().min(1, 'Preferred date is required'),
  preferredTimeSlot: z.string().optional(),
  urgency: z.enum(['NORMAL', 'URGENT', 'EMERGENCY']).default('NORMAL'),
  serviceAddress: z.string().min(5, 'Service address is required').max(500),
  serviceLatitude: z.number().optional(),
  serviceLongitude: z.number().optional(),
});

type CreateRequestFormData = z.infer<typeof createRequestSchema>;

interface WorkerData {
  id: string;
  userId: string;
  user: {
    firstName: string;
    lastName?: string;
    phone: string;
    avatarUrl?: string;
  };
  professions: Array<{ id: string; name: string; isPrimary: boolean }>;
  hourlyRate?: number;
  serviceRadius: number;
  availabilitySlots: Array<{
    dayOfWeek: string;
    startTime: string;
    endTime: string;
    isActive: boolean;
  }>;
}

const dayOrder = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'];

const dayLabels: Record<string, string> = {
  MONDAY: 'Mon',
  TUESDAY: 'Tue',
  WEDNESDAY: 'Wed',
  THURSDAY: 'Thu',
  FRIDAY: 'Fri',
  SATURDAY: 'Sat',
  SUNDAY: 'Sun',
};

export default function NewRequestPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { isAuthenticated, isLoading: authLoading, user, hydrated } = useAuthStore();
  const workerParam = searchParams.get('worker');

  const [worker, setWorker] = useState<WorkerData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [submitLoading, setSubmitLoading] = useState(false);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [slotsFound, setSlotsFound] = useState(false);

  const form = useForm<CreateRequestFormData>({
    resolver: zodResolver(createRequestSchema),
    defaultValues: {
      title: '',
      description: '',
      preferredDate: '',
      preferredTimeSlot: '',
      urgency: 'NORMAL',
      serviceAddress: '',
    },
  });

  useEffect(() => {
    if (!hydrated) return;

    if (!authLoading && !isAuthenticated) {
      router.push(`/auth?return=/requests/new?worker=${workerParam}`);
      return;
    }

    if (workerParam) {
      fetchWorker(workerParam);
    } else {
      setError('No worker specified');
      setIsLoading(false);
    }
  }, [isAuthenticated, authLoading, hydrated, workerParam, router]);

  const fetchWorker = async (workerId: string) => {
    try {
      const response = await api.get<WorkerData>(`/api/v1/workers/${workerId}`);
      if (response.success && response.data) {
        setWorker(response.data);
        const primaryProfession = response.data.professions.find((p) => p.isPrimary) || response.data.professions[0];
        form.setValue('title', `Service request for ${primaryProfession?.name || 'service'}`);
        setSlotsFound(response.data.availabilitySlots.length > 0);
        setError(''); // Clear any previous error
      } else {
        setError(response.error?.message || 'Worker not found or API error');
      }
    } catch (err: any) {
      setError(err.error?.message || 'Failed to load worker details. Please try again.');
      console.error('Fetch worker error:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (data: CreateRequestFormData) => {
    if (!worker) {
      setError('Worker details not loaded');
      return;
    }

    if (!selectedDay) {
      setError('Please select a time slot');
      return;
    }

    setSubmitLoading(true);
    setError('');

    try {
      const primaryProfession = worker.professions.find((p) => p.isPrimary) || worker.professions[0];
      const selectedSlot = selectedDay
        ? worker.availabilitySlots.find((s) => s.dayOfWeek === selectedDay && s.isActive)
        : null;

      const preferredTimeSlot = selectedSlot
        ? `${dayLabels[selectedSlot.dayOfWeek]} ${selectedSlot.startTime}-${selectedSlot.endTime}`
        : undefined;

      const payload = {
        workerId: worker.userId,
        professionId: primaryProfession.id,
        title: data.title,
        description: data.description,
        preferredDate: data.preferredDate,
        preferredTimeSlot,
        urgency: data.urgency,
        serviceAddress: data.serviceAddress,
        serviceLatitude: data.serviceLatitude,
        serviceLongitude: data.serviceLongitude,
      };

      const response = await api.post('/api/v1/service-requests', payload);
      if (response.success) {
        router.push('/requests');
      }
    } catch (err: any) {
      setError(err.error?.message || 'Failed to create service request');
    } finally {
      setSubmitLoading(false);
    }
  };

  if (authLoading || isLoading) {
    return (
      <div className="container py-8">
        <div className="flex items-center justify-center min-h-[400px]">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      </div>
    );
  }

  if (error || !worker) {
    return (
      <div className="container py-8">
        <Card>
          <CardContent className="p-8 text-center">
            <AlertTriangle className="w-8 h-8 mx-auto text-destructive mb-4" />
            <h3 className="text-lg font-semibold mb-2">{error || 'Worker not found'}</h3>
            <Button onClick={() => router.push('/workers')}>Back to Workers</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const workerName = `${worker.user.firstName} ${worker.user.lastName || ''}`.trim();
  const primaryProfession = worker.professions.find((p) => p.isPrimary) || worker.professions[0];

  return (
    <div className="container py-8 max-w-2xl">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">Book Service</h1>
        <Button variant="outline" size="sm" onClick={() => router.back()}>
          Back
        </Button>
      </div>

      <Card className="mb-6">
        <CardContent className="p-5">
          <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center">
            <div className="relative flex-shrink-0">
              {worker.user.avatarUrl ? (
                <img
                  src={worker.user.avatarUrl}
                  alt={workerName}
                  className="w-12 h-12 rounded-full object-cover"
                />
              ) : (
                <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-lg">
                  {workerName.charAt(0)}
                </div>
              )}
            </div>
            <div className="flex-1">
              <h2 className="font-semibold">{workerName}</h2>
              <p className="text-sm text-muted-foreground">{primaryProfession.name}</p>
              <p className="text-xs text-muted-foreground mt-1">
                ₹{worker.hourlyRate?.toFixed(0) || '0'} / hour
              </p>
            </div>
            <div className="flex items-center gap-2 text-sm">
              <a href={`tel:${worker.user.phone}`} className="text-primary hover:underline font-medium">
                {worker.user.phone}
              </a>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Service Details</CardTitle>
          <CardDescription>Tell us what you need and when</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-6">
            <div>
              <label className="text-sm font-medium text-gray-700 mb-1.5 block">
                Service Title
              </label>
              <Input
                {...form.register('title')}
                placeholder="e.g., Plumbing repair for leaking tap"
                className="h-11"
              />
              {form.formState.errors.title && (
                <p className="text-sm text-destructive mt-1">{form.formState.errors.title.message}</p>
              )}
            </div>

            <div>
              <label className="text-sm font-medium text-gray-700 mb-1.5 block">
                Description
              </label>
              <Input
                {...form.register('description')}
                placeholder="Describe the service you need..."
                className="h-32"
              />
              {form.formState.errors.description && (
                <p className="text-sm text-destructive mt-1">{form.formState.errors.description.message}</p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium text-gray-700 mb-1.5 block">
                  Preferred Date
                </label>
                <Input
                  type="date"
                  {...form.register('preferredDate')}
                  className="h-11"
                />
                {form.formState.errors.preferredDate && (
                  <p className="text-sm text-destructive mt-1">{form.formState.errors.preferredDate.message}</p>
                )}
              </div>

              <div>
                <label className="text-sm font-medium text-gray-700 mb-1.5 block">
                  Time Slot
                </label>
                {worker?.availabilitySlots.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {dayOrder.map((day) => {
                      const slot = worker.availabilitySlots.find(
                        (s) => s.dayOfWeek === day && s.isActive
                      );
                      if (!slot) return null;
                      return (
                        <Button
                          key={day}
                          type="button"
                          variant={
                            selectedDay === day ? 'default' : 'outline'
                          }
                          size="sm"
                          onClick={() => setSelectedDay(day)}
                          className="flex-1 text-left min-w-[120px] group"
                        >
                          <div className="font-medium">{dayLabels[day]}</div>
                          <div className="text-xs text-muted-foreground">
                            {slot.startTime} - {slot.endTime}
                          </div>
                        </Button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="p-4 text-sm text-gray-500">
                    <p>No availability slots set for this worker</p>
                    <p className="mt-2">
                      <a href="https://localhost:3000/workers" className="text-primary hover:underline">
                        Add availability slots in your worker profile
                      </a>
                    </p>
                  </div>
                )}
                {selectedDay && slotsFound && (
                  <p className="text-xs text-muted-foreground mt-1">
                    Selected: {dayLabels[selectedDay]}
                  </p>
                )}
                {!selectedDay && slotsFound && (
                  <p className="text-xs text-destructive mt-1">
                    Please select a day
                  </p>
                )}
              </div>
            </div>

            <div>
              <label className="text-sm font-medium text-gray-700 mb-1.5 block">
                Urgency
              </label>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant={form.getValues('urgency') === 'NORMAL' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => form.setValue('urgency', 'NORMAL')}
                  className="flex-1 text-left bg-blue-50 text-blue-800"
                >
                  Normal
                </Button>
                <Button
                  type="button"
                  variant={form.getValues('urgency') === 'URGENT' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => form.setValue('urgency', 'URGENT')}
                  className="flex-1 text-left bg-orange-50 text-orange-800"
                >
                  Urgent
                </Button>
                <Button
                  type="button"
                  variant={form.getValues('urgency') === 'EMERGENCY' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => form.setValue('urgency', 'EMERGENCY')}
                  className="flex-1 text-left bg-red-50 text-red-800"
                >
                  Emergency
                </Button>
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                Emergency requests may have higher rates
              </p>
            </div>

            <div>
              <label className="text-sm font-medium text-gray-700 mb-1.5 block">
                Service Address
              </label>
              <Input
                {...form.register('serviceAddress')}
                placeholder="Where should the worker come?"
                className="h-11"
              />
              {form.formState.errors.serviceAddress && (
                <p className="text-sm text-destructive mt-1">{form.formState.errors.serviceAddress.message}</p>
              )}
            </div>

            <div className="pt-4">
              <Button
                type="submit"
                className="w-full h-12"
                disabled={submitLoading}
              >
                {submitLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <>
                    Book {workerName}
                  </>
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}