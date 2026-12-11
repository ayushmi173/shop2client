'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { User, MapPin, Loader2, CheckCircle, LockKeyhole } from 'lucide-react';
import { Alert, Button } from '@/components/design/ui';
import { Input } from '@/components/design/ui';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/design/ui';
import { api } from '@/lib/api';
import { useAuthStore } from '@/stores/auth';
import type { AuthResponse } from '@/types';

const profileSchema = z.object({
  firstName: z.string().min(2, 'First name is required'),
  lastName: z.string().optional(),
  email: z.string().email('Invalid email').optional().or(z.literal('')),
  city: z.string().min(2, 'City is required'),
  state: z.string().min(2, 'State is required'),
});

type ProfileFormData = z.infer<typeof profileSchema>;

export default function CompleteProfilePage() {
  const router = useRouter();
  const { user, setAuth } = useAuthStore();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const form = useForm<ProfileFormData>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      firstName: user?.firstName || '',
      lastName: user?.lastName || '',
      email: user?.email || '',
      city: '',
      state: '',
    },
  });

  const onSubmit = async (data: ProfileFormData) => {
    setIsLoading(true);
    setError('');

    try {
      const response = await api.post<AuthResponse>(
        '/api/v1/auth/register/complete',
        data,
      );
      if (response.success && response.data) {
        setAuth(response.data.user, response.data.tokens);
        router.push('/');
      }
    } catch (err: any) {
      setError(err.error?.message || 'Failed to complete profile');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex items-start justify-center px-4 py-6 sm:min-h-[calc(100vh-8rem)] sm:items-center sm:py-12">
      <Card className="w-full max-w-md">
        <CardHeader className="items-center text-center">
          <div className="mx-auto mb-3 flex size-12 items-center justify-center rounded-xl bg-primary/10">
            <User className="size-6 text-primary" />
          </div>
          <CardTitle className="text-xl sm:text-2xl">
            Complete your profile
          </CardTitle>
          <CardDescription>
            Tell us a bit about yourself to get started.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid grid-cols-2 gap-3 sm:gap-4">
              <div>
                <label className="text-sm font-medium">First name *</label>
                <Input
                  {...form.register('firstName')}
                  placeholder="Ananya"
                  className="mt-1.5 h-11"
                  disabled={isLoading}
                />
                {form.formState.errors.firstName && (
                  <p className="text-sm text-destructive mt-1">
                    {form.formState.errors.firstName.message}
                  </p>
                )}
              </div>
              <div>
                <label className="text-sm font-medium">Last name</label>
                <Input
                  {...form.register('lastName')}
                  placeholder="Rao"
                  className="mt-1.5 h-11"
                  disabled={isLoading}
                />
              </div>
            </div>

            <div>
              <label className="text-sm font-medium">Email (optional)</label>
              <Input
                {...form.register('email')}
                type="email"
                placeholder="you@example.com"
                className="mt-1.5 h-11"
                disabled={isLoading}
              />
              {form.formState.errors.email && (
                <p className="text-sm text-destructive mt-1">
                  {form.formState.errors.email.message}
                </p>
              )}
            </div>

            <div className="pt-2">
              <div className="flex items-center gap-2 mb-3">
                <MapPin className="w-4 h-4 text-muted-foreground" />
                <span className="text-sm font-medium">Your Location</span>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:gap-4">
                <div>
                  <Input
                    {...form.register('city')}
                    placeholder="City *"
                    className="h-11"
                    disabled={isLoading}
                  />
                  {form.formState.errors.city && (
                    <p className="text-sm text-destructive mt-1">
                      {form.formState.errors.city.message}
                    </p>
                  )}
                </div>
                <div>
                  <Input
                    {...form.register('state')}
                    placeholder="State *"
                    className="h-11"
                    disabled={isLoading}
                  />
                  {form.formState.errors.state && (
                    <p className="text-sm text-destructive mt-1">
                      {form.formState.errors.state.message}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {error && <Alert variant="destructive">{error}</Alert>}

            <Button type="submit" className="w-full h-12" disabled={isLoading}>
              {isLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <CheckCircle className="mr-2 h-4 w-4" />
                  Complete profile
                </>
              )}
            </Button>

            <p className="flex items-center justify-center gap-1.5 text-center text-xs text-muted-foreground">
              <LockKeyhole className="size-3.5 shrink-0" />
              Private, and only used for your bookings.
            </p>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
