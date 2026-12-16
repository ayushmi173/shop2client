'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Loader2,
  Save,
  Briefcase,
  Clock,
  MapPin,
  AlertCircle,
  CheckCircle,
  FileText,
  Camera,
  Shield,
} from 'lucide-react';
import { Button } from '@/components/design/ui';
import { Input } from '@/components/design/ui';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/design/ui';
import { Badge } from '@/components/design/ui';
import { api } from '@/lib/api';
import { withAccessToken } from '@/lib/media-url';
import { useAuthStore } from '@/stores/auth';

interface WorkerProfile {
  bio: string | null;
  experience: number | null;
  serviceRadius: number | null;
  hourlyRate: number | null;
  minimumCharge: number | null;
  isAvailable: boolean;
  emergencyAvailable: boolean;
  leaderboardOptIn: boolean;
  verificationStatus: string;
  professions?: Array<{ id: string; name: string; isPrimary: boolean }>;
}

interface WorkerDocument {
  id: string;
  documentType: 'SELFIE' | 'AADHAAR_FRONT' | 'AADHAAR_BACK' | string;
  documentUrl: string;
  aadhaarNumber: string | null;
  isVerified: boolean;
  createdAt: string;
}

const toInput = (value: number | null | undefined) =>
  value === null || value === undefined ? '' : String(value);

const maskAadhaar = (value: string | null | undefined) => {
  if (!value) return '';
  const digits = value.replace(/\D/g, '');
  if (digits.length < 4) return '•••• •••• ••••';
  return `•••• •••• ${digits.slice(-4)}`;
};

export default function WorkerSettingsPage() {
  const router = useRouter();
  const {
    user,
    isAuthenticated,
    isLoading: authLoading,
    hydrated,
  } = useAuthStore();

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [verificationStatus, setVerificationStatus] = useState('PENDING');
  const [documents, setDocuments] = useState<WorkerDocument[]>([]);

  const [bio, setBio] = useState('');
  const [experience, setExperience] = useState('');
  const [hourlyRate, setHourlyRate] = useState('');
  const [minimumCharge, setMinimumCharge] = useState('');
  const [serviceRadius, setServiceRadius] = useState('');
  const [isAvailable, setIsAvailable] = useState(true);
  const [emergencyAvailable, setEmergencyAvailable] = useState(false);
  const [leaderboardOptIn, setLeaderboardOptIn] = useState(false);

  const fetchDocuments = useCallback(async () => {
    try {
      const response = await api.get<WorkerDocument[]>(
        '/api/v1/workers/me/documents',
      );
      if (response.success && response.data) {
        setDocuments(response.data);
      }
    } catch {
      // Documents are optional here; the profile may not have any uploaded yet.
    }
  }, []);

  const fetchProfile = useCallback(async () => {
    try {
      const response = await api.get<WorkerProfile>(
        '/api/v1/workers/me/profile',
      );

      await fetchDocuments();

      if (response.success && response.data) {
        const profile = response.data;
        setBio(profile.bio || '');
        setExperience(toInput(profile.experience));
        setHourlyRate(toInput(profile.hourlyRate));
        setMinimumCharge(toInput(profile.minimumCharge));
        setServiceRadius(toInput(profile.serviceRadius));
        setIsAvailable(profile.isAvailable);
        setEmergencyAvailable(profile.emergencyAvailable);
        setLeaderboardOptIn(profile.leaderboardOptIn);
        setVerificationStatus(profile.verificationStatus);
      }
    } catch (err: any) {
      setError(err.error?.message || 'Failed to load your profile');
    } finally {
      setIsLoading(false);
    }
  }, [fetchDocuments]);

  useEffect(() => {
    if (!hydrated) return;

    if (!authLoading && !isAuthenticated) {
      router.push('/auth?return=/worker/dashboard/settings');
      return;
    }

    if (isAuthenticated && !authLoading && user?.role !== 'WORKER') {
      router.push('/worker/register');
      return;
    }

    if (isAuthenticated && hydrated) {
      fetchProfile();
    }
  }, [isAuthenticated, authLoading, hydrated, user, router, fetchProfile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (bio.length > 500) {
      setError('Bio must be 500 characters or less');
      return;
    }

    const experienceValue = experience === '' ? undefined : Number(experience);
    const hourlyRateValue = hourlyRate === '' ? undefined : Number(hourlyRate);
    const minimumChargeValue =
      minimumCharge === '' ? undefined : Number(minimumCharge);
    const serviceRadiusValue =
      serviceRadius === '' ? undefined : Number(serviceRadius);

    if (
      experienceValue !== undefined &&
      (!Number.isInteger(experienceValue) ||
        experienceValue < 0 ||
        experienceValue > 50)
    ) {
      setError('Experience must be a whole number between 0 and 50');
      return;
    }

    if (
      serviceRadiusValue !== undefined &&
      (serviceRadiusValue < 1 || serviceRadiusValue > 50)
    ) {
      setError('Service radius must be between 1 and 50 km');
      return;
    }

    if (
      (hourlyRateValue !== undefined &&
        (Number.isNaN(hourlyRateValue) || hourlyRateValue < 0)) ||
      (minimumChargeValue !== undefined &&
        (Number.isNaN(minimumChargeValue) || minimumChargeValue < 0))
    ) {
      setError('Rates must be positive numbers');
      return;
    }

    setIsSaving(true);

    try {
      await api.put('/api/v1/workers/me/profile', {
        bio,
        experience: experienceValue,
        hourlyRate: hourlyRateValue,
        minimumCharge: minimumChargeValue,
        serviceRadius: serviceRadiusValue,
        isAvailable,
        emergencyAvailable,
        leaderboardOptIn,
      });
      setSuccess('Profile updated successfully');
    } catch (err: any) {
      setError(err.error?.message || 'Failed to update your profile');
    } finally {
      setIsSaving(false);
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

  return (
    <div className="container py-8 max-w-3xl">
      <div className="mb-6 flex flex-col gap-3 sm:mb-8 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            className="size-10 shrink-0"
            onClick={() => router.push('/worker/dashboard')}
          >
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <div>
            <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
              Worker Settings
            </h1>
            <p className="text-sm text-muted-foreground sm:text-base">
              Manage your profile, rates and availability
            </p>
          </div>
        </div>
        <Badge
          variant={verificationStatus === 'VERIFIED' ? 'default' : 'secondary'}
        >
          {verificationStatus}
        </Badge>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Profile Details</CardTitle>
          <CardDescription>
            These details are shown to customers
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="space-y-5">
            <div>
              <label className="text-sm font-medium">Bio / Description</label>
              <textarea
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                maxLength={500}
                className="w-full mt-1.5 p-3 border rounded-xl min-h-[120px] focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                placeholder="Describe your experience, skills, and what makes you stand out..."
              />
              <p className="text-xs text-muted-foreground mt-1">
                {bio.length}/500
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-muted-foreground" />
                  Experience (years)
                </label>
                <Input
                  type="number"
                  min={0}
                  max={50}
                  value={experience}
                  onChange={(e) => setExperience(e.target.value)}
                  placeholder="Years of experience"
                  className="mt-1.5 h-11"
                />
              </div>
              <div>
                <label className="text-sm font-medium flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-muted-foreground" />
                  Service Radius (km)
                </label>
                <Input
                  type="number"
                  min={1}
                  max={50}
                  value={serviceRadius}
                  onChange={(e) => setServiceRadius(e.target.value)}
                  placeholder="Service radius"
                  className="mt-1.5 h-11"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium flex items-center gap-1.5">
                  Hourly Rate (₹)
                </label>
                <Input
                  type="number"
                  min={0}
                  value={hourlyRate}
                  onChange={(e) => setHourlyRate(e.target.value)}
                  placeholder="Hourly rate"
                  className="mt-1.5 h-11"
                />
              </div>
              <div>
                <label className="text-sm font-medium flex items-center gap-1.5">
                  <Briefcase className="w-4 h-4 text-muted-foreground" />
                  Minimum Charge (₹)
                </label>
                <Input
                  type="number"
                  min={0}
                  value={minimumCharge}
                  onChange={(e) => setMinimumCharge(e.target.value)}
                  placeholder="Minimum charge"
                  className="mt-1.5 h-11"
                />
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center gap-3 rounded-xl border border-border bg-muted/50 p-4">
                <input
                  type="checkbox"
                  id="isAvailable"
                  checked={isAvailable}
                  onChange={(e) => setIsAvailable(e.target.checked)}
                  className="w-5 h-5 rounded"
                />
                <div>
                  <label htmlFor="isAvailable" className="text-sm font-medium">
                    Available for work
                  </label>
                  <p className="text-xs text-muted-foreground">
                    Turn this off to stop receiving new requests
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 rounded-xl border border-primary/20 bg-primary/5 p-4">
                <input
                  type="checkbox"
                  id="emergencyAvailable"
                  checked={emergencyAvailable}
                  onChange={(e) => setEmergencyAvailable(e.target.checked)}
                  className="w-5 h-5 rounded"
                />
                <div>
                  <label
                    htmlFor="emergencyAvailable"
                    className="text-sm font-medium"
                  >
                    Available for emergency services
                  </label>
                  <p className="text-xs text-muted-foreground">
                    You may receive urgent requests 24/7
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50/60 p-4">
                <input
                  type="checkbox"
                  id="leaderboardOptIn"
                  checked={leaderboardOptIn}
                  onChange={(e) => setLeaderboardOptIn(e.target.checked)}
                  className="h-5 w-5 rounded"
                />
                <div>
                  <label
                    htmlFor="leaderboardOptIn"
                    className="text-sm font-medium"
                  >
                    Appear on the Great Work leaderboard
                  </label>
                  <p className="text-xs text-muted-foreground">
                    If enabled, your public name, profile photo, service, city,
                    rating and period job counts may appear. You can opt out any
                    time.
                  </p>
                </div>
              </div>
            </div>

            {error && (
              <div className="flex items-start gap-2 rounded-xl bg-destructive/10 p-3 text-sm text-destructive">
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                {error}
              </div>
            )}

            {success && (
              <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
                <CheckCircle className="mt-0.5 size-4 shrink-0" />
                {success}
              </div>
            )}

            <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row">
              <Button
                type="button"
                variant="outline"
                className="h-12 sm:w-auto"
                onClick={() => router.push('/worker/dashboard')}
              >
                Cancel
              </Button>
              <Button type="submit" className="h-12 flex-1" disabled={isSaving}>
                {isSaving ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <>
                    <Save className="w-4 h-4 mr-2" />
                    Save Changes
                  </>
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card className="mt-6">
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Identity Documents</CardTitle>
            <CardDescription>
              Your uploaded Aadhaar card and live photo
            </CardDescription>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="h-9 shrink-0"
            onClick={() => router.push('/worker/documents')}
          >
            Update docs
          </Button>
        </CardHeader>
        <CardContent>
          {documents.length === 0 ? (
            <div className="text-center py-8">
              <Shield className="w-8 h-8 mx-auto text-muted-foreground mb-3" />
              <p className="text-sm text-muted-foreground">
                No identity documents uploaded yet. Add your Aadhaar and a live
                photo to get verified.
              </p>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-3">
              {documents.map((doc) => (
                <div
                  key={doc.id}
                  className="overflow-hidden rounded-xl border border-border"
                >
                  <div className="relative h-32 bg-muted">
                    <img
                      src={withAccessToken(doc.documentUrl)}
                      alt={doc.documentType}
                      className="w-full h-full object-cover"
                    />
                    <span
                      className={`absolute right-2 top-2 rounded-md px-2 py-0.5 text-xs font-medium ${
                        doc.isVerified
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-background/90 text-foreground'
                      }`}
                    >
                      {doc.isVerified ? 'Verified' : 'Pending'}
                    </span>
                  </div>
                  <div className="p-3">
                    <p className="text-sm font-medium flex items-center gap-1.5">
                      {doc.documentType === 'SELFIE' ? (
                        <Camera className="w-3.5 h-3.5 text-muted-foreground" />
                      ) : (
                        <FileText className="w-3.5 h-3.5 text-muted-foreground" />
                      )}
                      {doc.documentType === 'SELFIE'
                        ? 'Live Photo'
                        : doc.documentType === 'AADHAAR_FRONT'
                        ? 'Aadhaar Front'
                        : doc.documentType === 'AADHAAR_BACK'
                        ? 'Aadhaar Back'
                        : doc.documentType}
                    </p>
                    {doc.aadhaarNumber && (
                      <p className="text-xs text-muted-foreground mt-1 font-mono">
                        {maskAadhaar(doc.aadhaarNumber)}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
