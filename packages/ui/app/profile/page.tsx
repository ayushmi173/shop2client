'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  BadgeCheck,
  CalendarDays,
  CheckCircle,
  Heart,
  Loader2,
  LogOut,
  Mail,
  MapPin,
  MessageSquare,
  Navigation,
  Pencil,
  Phone,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { VerifiedBadge } from '@/components/design/verified-badge';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Field,
  FieldLabel,
  Input,
  Separator,
} from '@/components/design/ui';
import { MobileTabBar } from '@/components/layout/mobile-tab-bar';
import { CameraCapture } from '@/components/ui/camera-capture';
import { AddressAutocompleteInput } from '@/components/shared/address-autocomplete-input';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useAuthStore } from '@/stores/auth';
import { api } from '@/lib/api';
import type { User } from '@/types';

export default function ProfilePage() {
  const router = useRouter();
  const {
    user,
    isAuthenticated,
    isLoading: authLoading,
    hydrated,
    logout,
  } = useAuthStore();
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isSavingPhoto, setIsSavingPhoto] = useState(false);
  const [isPhotoEditorOpen, setIsPhotoEditorOpen] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [photoError, setPhotoError] = useState('');
  const [photoSuccess, setPhotoSuccess] = useState('');
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
  });
  const [savedAddresses, setSavedAddresses] = useState<
    Array<{
      id: string;
      label: string;
      address: string;
      latitude?: number | null;
      longitude?: number | null;
      isDefault?: boolean;
    }>
  >([]);
  const [newAddrLabel, setNewAddrLabel] = useState('Home');
  const [newAddrText, setNewAddrText] = useState('');
  const [newAddrDefault, setNewAddrDefault] = useState(false);
  const [newAddrCoords, setNewAddrCoords] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);
  const [addrBusy, setAddrBusy] = useState(false);
  const [voiceCallsEnabled, setVoiceCallsEnabled] = useState(true);
  const [voiceCallsSaving, setVoiceCallsSaving] = useState(false);

  const loadAddresses = useCallback(async () => {
    try {
      const res = await api.get<typeof savedAddresses>(
        '/api/v1/auth/addresses',
      );
      if (Array.isArray(res.data)) setSavedAddresses(res.data);
    } catch {
      // Ignore if unavailable
    }
  }, []);

  useEffect(() => {
    if (isAuthenticated && hydrated && user?.role !== 'ADMIN') {
      void loadAddresses();
    }
  }, [isAuthenticated, hydrated, user?.role, loadAddresses]);

  useEffect(() => {
    if (!isAuthenticated || !hydrated || user?.role !== 'WORKER') return;
    void api
      .get<{ voiceCalls?: boolean }>('/api/v1/notification-preferences')
      .then((response) =>
        setVoiceCallsEnabled(response.data?.voiceCalls !== false),
      )
      .catch(() => {});
  }, [isAuthenticated, hydrated, user?.role]);

  const updateVoiceCalls = async (enabled: boolean) => {
    setVoiceCallsEnabled(enabled);
    setVoiceCallsSaving(true);
    try {
      await api.patch('/api/v1/notification-preferences', {
        voiceCalls: enabled,
      });
    } catch {
      setVoiceCallsEnabled(!enabled);
      setProfileError('Could not update automated booking call preference.');
    } finally {
      setVoiceCallsSaving(false);
    }
  };

  const handleCaptureLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      setNewAddrCoords({
        latitude: pos.coords.latitude,
        longitude: pos.coords.longitude,
      });
      if (!newAddrText.trim()) {
        setNewAddrText(
          `${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(
            5,
          )}`,
        );
      }
    });
  };

  const handleAddAddress = async () => {
    if (!newAddrLabel.trim() || !newAddrText.trim()) return;
    setAddrBusy(true);
    try {
      await api.post('/api/v1/auth/addresses', {
        label: newAddrLabel.trim(),
        address: newAddrText.trim(),
        isDefault: newAddrDefault,
        ...(newAddrCoords ?? {}),
      });
      setNewAddrText('');
      setNewAddrCoords(null);
      setNewAddrDefault(false);
      await loadAddresses();
    } finally {
      setAddrBusy(false);
    }
  };

  const handleSetDefaultAddress = async (id: string) => {
    setAddrBusy(true);
    try {
      await api.patch(`/api/v1/auth/addresses/${id}/default`, {});
      await loadAddresses();
    } finally {
      setAddrBusy(false);
    }
  };

  const handleDeleteAddress = async (id: string) => {
    setAddrBusy(true);
    try {
      await api.delete(`/api/v1/auth/addresses/${id}`);
      await loadAddresses();
    } finally {
      setAddrBusy(false);
    }
  };

  useEffect(() => {
    if (!hydrated) return;

    if (!authLoading && !isAuthenticated) {
      router.push('/auth?return=/profile');
      return;
    }

    if (user?.role === 'ADMIN') {
      router.replace('/admin');
      return;
    }

    if (user) {
      setFormData({
        firstName: user.firstName || '',
        lastName: user.lastName || '',
        email: user.email || '',
      });
    }
  }, [user, isAuthenticated, authLoading, hydrated, router]);

  const handleSave = async () => {
    const nextProfile = {
      firstName: formData.firstName.trim(),
      lastName: formData.lastName.trim(),
      email: formData.email.trim(),
    };
    if (nextProfile.firstName.length < 2) {
      setProfileError('First name must be at least 2 characters.');
      return;
    }
    if (
      nextProfile.email &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nextProfile.email)
    ) {
      setProfileError('Enter a valid email address or leave it blank.');
      return;
    }

    setIsSaving(true);
    setProfileError('');
    try {
      const response = await api.put<User>('/api/v1/auth/me', nextProfile);
      if (!response.success || !response.data) {
        throw new Error('The server did not return the updated profile.');
      }
      useAuthStore.setState({ user: response.data });
      setFormData({
        firstName: response.data.firstName || '',
        lastName: response.data.lastName || '',
        email: response.data.email || '',
      });
      setIsEditing(false);
    } catch (error: any) {
      setProfileError(
        error?.error?.message ||
          error?.message ||
          'Could not save your profile. Please try again.',
      );
    } finally {
      setIsSaving(false);
    }
  };

  // Any signed-in user (worker or not) can set a profile photo from a live capture.
  const handleLivePhotoSave = async (image: string) => {
    setIsSavingPhoto(true);
    setPhotoError('');
    setPhotoSuccess('');

    try {
      await api.put('/api/v1/auth/me', { avatarUrl: image });
      useAuthStore.setState({
        user: user ? { ...user, avatarUrl: image } : user,
      });
      setPhotoSuccess('Profile photo updated');
      setIsPhotoEditorOpen(false);
    } catch (err: any) {
      setPhotoError(err.error?.message || 'Failed to save your photo');
    } finally {
      setIsSavingPhoto(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    router.push('/');
  };

  if (authLoading || !hydrated) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="size-6 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) return null;

  const fullName =
    `${user.firstName ?? ''} ${user.lastName ?? ''}`.trim() || 'Your profile';
  const isWorker = user.role === 'WORKER';
  const isAdmin = user.role === 'ADMIN';

  return (
    <main className="mx-auto w-full max-w-5xl px-4 pb-24 pt-4 sm:px-8 sm:py-10">
      <header className="flex flex-col gap-3">
        <div className="flex items-start justify-between gap-3">
          <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
            Your profile
          </h1>
          <Button
            variant="outline"
            className="h-10 shrink-0"
            onClick={handleLogout}
          >
            <LogOut className="size-4" />
            Sign out
          </Button>
        </div>
        <p className="text-sm text-muted-foreground">
          Keep your details current so customers and workers can reach you.
        </p>
      </header>

      <div className="mt-6 grid items-start gap-5 sm:mt-8 sm:gap-6 lg:grid-cols-3">
        <div className="flex flex-col gap-6 lg:col-span-2">
          <Card>
            <CardContent className="flex flex-wrap items-center gap-5">
              <div className="relative size-20 shrink-0 rounded-full">
                <div className="size-full overflow-hidden rounded-full bg-muted ring-1 ring-foreground/10">
                  {user.avatarUrl ? (
                    <img
                      src={user.avatarUrl}
                      alt=""
                      className="size-full object-cover"
                    />
                  ) : (
                    <span className="flex size-full items-center justify-center text-2xl font-semibold text-muted-foreground">
                      {user.firstName?.[0] ?? 'U'}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  aria-label="Change profile photo"
                  title="Change profile photo"
                  onClick={() => {
                    setPhotoError('');
                    setPhotoSuccess('');
                    setIsPhotoEditorOpen(true);
                  }}
                  className="absolute bottom-0 right-0 inline-flex size-8 items-center justify-center rounded-full border-2 border-background bg-primary text-primary-foreground shadow-sm transition hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                >
                  <Pencil className="size-3.5" />
                </button>
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-xl font-semibold">{fullName}</h2>
                  {user.isVerified && <VerifiedBadge size={18} />}
                  <Badge variant="outline">
                    {isWorker ? 'Worker' : 'Customer'}
                  </Badge>
                </div>
                <div className="mt-2 flex flex-col gap-1 text-sm text-muted-foreground">
                  <span className="inline-flex items-center gap-2">
                    <Phone className="size-3.5" />
                    {user.phone || 'No phone added'}
                  </span>
                  <span className="inline-flex items-center gap-2">
                    <Mail className="size-3.5" />
                    {user.email || 'No email added'}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card id="profile-photo">
            <CardHeader>
              <CardTitle>Personal information</CardTitle>
              <CardDescription>Used on bookings and messages.</CardDescription>
              {!isEditing && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setIsEditing(true)}
                >
                  <Pencil className="size-3.5" />
                  Edit
                </Button>
              )}
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              {profileError && (
                <Alert variant="destructive">{profileError}</Alert>
              )}
              <div className="grid gap-4 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor="firstName">First name</FieldLabel>
                  {isEditing ? (
                    <Input
                      id="firstName"
                      value={formData.firstName}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          firstName: e.target.value,
                        }))
                      }
                    />
                  ) : (
                    <p className="text-sm">{user.firstName || '-'}</p>
                  )}
                </Field>
                <Field>
                  <FieldLabel htmlFor="lastName">Last name</FieldLabel>
                  {isEditing ? (
                    <Input
                      id="lastName"
                      value={formData.lastName}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          lastName: e.target.value,
                        }))
                      }
                    />
                  ) : (
                    <p className="text-sm">{user.lastName || '-'}</p>
                  )}
                </Field>
              </div>

              <Field>
                <FieldLabel htmlFor="email">Email</FieldLabel>
                {isEditing ? (
                  <Input
                    id="email"
                    type="email"
                    value={formData.email}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        email: e.target.value,
                      }))
                    }
                  />
                ) : (
                  <p className="text-sm">{user.email || 'Not set'}</p>
                )}
              </Field>

              <Field>
                <FieldLabel>Phone</FieldLabel>
                <p className="text-sm">{user.phone || 'No phone added'}</p>
                <p className="text-xs text-muted-foreground">
                  {user.phone
                    ? 'Your number is only shared with the people you book.'
                    : 'Add a mobile number from a phone-verified account to receive booking updates.'}
                </p>
              </Field>

              {isEditing && (
                <div className="flex gap-2 pt-1">
                  <Button onClick={handleSave} disabled={isSaving}>
                    {isSaving && <Loader2 className="size-4 animate-spin" />}
                    Save changes
                  </Button>
                  <Button variant="outline" onClick={() => setIsEditing(false)}>
                    Cancel
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          {user.role === 'WORKER' && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Booking alerts</CardTitle>
                <CardDescription>
                  Choose how we remind you about requests waiting for your
                  response.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex items-center justify-between gap-4">
                <div>
                  <p className="font-medium">Automated booking calls</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Get a call if a service request is still waiting for your
                    response.
                  </p>
                </div>
                <input
                  type="checkbox"
                  aria-label="Automated booking calls"
                  checked={voiceCallsEnabled}
                  disabled={voiceCallsSaving}
                  onChange={(event) =>
                    void updateVoiceCalls(event.target.checked)
                  }
                  className="size-5 accent-primary"
                />
              </CardContent>
            </Card>
          )}

          {!isAdmin && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <MapPin className="size-4 text-primary" />
                  Saved addresses
                </CardTitle>
                <CardDescription>
                  Save Home, Office, or Parents&apos; Home to pick in 1 tap when
                  booking.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {savedAddresses.length > 0 && (
                  <div className="space-y-2">
                    {savedAddresses.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-start justify-between gap-3 rounded-xl border border-border bg-muted/30 px-3.5 py-2.5"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="inline-flex items-center rounded-md bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
                              {item.label}
                            </span>
                            {item.isDefault && (
                              <span className="inline-flex items-center rounded-md bg-emerald-500/10 px-2 py-0.5 text-xs font-semibold text-emerald-700">
                                Default
                              </span>
                            )}
                          </div>
                          <p className="mt-1 text-sm text-foreground">
                            {item.address}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          {!item.isDefault && (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={addrBusy}
                              onClick={() =>
                                void handleSetDefaultAddress(item.id)
                              }
                            >
                              Set default
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Remove ${item.label}`}
                            disabled={addrBusy}
                            onClick={() => void handleDeleteAddress(item.id)}
                          >
                            <Trash2 className="size-4 text-muted-foreground hover:text-destructive" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="space-y-3 rounded-xl border border-border/80 bg-card p-3.5">
                  <div className="flex flex-wrap gap-1.5">
                    {['Home', 'Office', "Parents' Home"].map((preset) => (
                      <Button
                        key={preset}
                        type="button"
                        size="sm"
                        variant={
                          newAddrLabel === preset ? 'default' : 'outline'
                        }
                        onClick={() => setNewAddrLabel(preset)}
                      >
                        {preset}
                      </Button>
                    ))}
                  </div>
                  <div className="grid gap-2 sm:grid-cols-3">
                    <Input
                      aria-label="Address label"
                      placeholder="Label (e.g. Home)"
                      value={newAddrLabel}
                      onChange={(e) => setNewAddrLabel(e.target.value)}
                    />
                    <AddressAutocompleteInput
                      aria-label="Full address"
                      placeholder="Flat, street, area, city"
                      value={newAddrText}
                      onChange={(value) => {
                        setNewAddrText(value);
                        if (newAddrCoords) setNewAddrCoords(null);
                      }}
                      onSelect={(suggestion) => {
                        if (
                          typeof suggestion.latitude === 'number' &&
                          typeof suggestion.longitude === 'number'
                        ) {
                          setNewAddrCoords({
                            latitude: suggestion.latitude,
                            longitude: suggestion.longitude,
                          });
                        }
                      }}
                      className="sm:col-span-2"
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-3">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleCaptureLocation}
                      >
                        <Navigation className="mr-1.5 size-3.5" />
                        {newAddrCoords ? 'GPS attached' : 'Attach GPS'}
                      </Button>
                      <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
                        <input
                          type="checkbox"
                          className="size-4 rounded border-input accent-primary"
                          checked={newAddrDefault}
                          onChange={(e) => setNewAddrDefault(e.target.checked)}
                        />
                        Set as default
                      </label>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => void handleAddAddress()}
                      disabled={
                        addrBusy || !newAddrLabel.trim() || !newAddrText.trim()
                      }
                    >
                      Save address
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        <aside className="flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Account status</CardTitle>
              <CardDescription>
                {isAdmin
                  ? 'Administrative account details.'
                  : 'What customers can see.'}
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {!isAdmin && (
                <>
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm text-muted-foreground">
                      Identity
                    </span>
                    <span className="inline-flex items-center gap-1 text-sm font-medium text-primary">
                      {user.isVerified ? (
                        <>
                          <VerifiedBadge size={16} /> Verified
                        </>
                      ) : (
                        <>
                          <ShieldAlert className="size-4" /> Not verified
                        </>
                      )}
                    </span>
                  </div>
                  <Separator />
                </>
              )}
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm text-muted-foreground">
                  Account type
                </span>
                <span className="text-sm font-medium">
                  {isAdmin ? 'Admin' : isWorker ? 'Worker' : 'Customer'}
                </span>
              </div>
              {isWorker && (
                <>
                  <Separator />
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm text-muted-foreground">
                      Verification docs
                    </span>
                    <Link
                      href="/worker/documents"
                      className="text-sm font-medium text-primary hover:underline"
                    >
                      Manage
                    </Link>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{isAdmin ? 'Admin tools' : 'Shortcuts'}</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-2">
              {isAdmin ? (
                <Link
                  href="/admin"
                  className="flex items-center gap-2 rounded-lg px-2 py-2 text-sm font-medium hover:bg-muted"
                >
                  <ShieldCheck className="size-4 text-muted-foreground" />
                  Open admin panel
                </Link>
              ) : (
                <>
                  <Link
                    href="/requests"
                    className="flex items-center gap-2 rounded-lg px-2 py-2 text-sm font-medium hover:bg-muted"
                  >
                    <CalendarDays className="size-4 text-muted-foreground" />
                    My bookings
                  </Link>
                  <Link
                    href="/favorites"
                    className="flex items-center gap-2 rounded-lg px-2 py-2 text-sm font-medium hover:bg-muted"
                  >
                    <Heart className="size-4 text-muted-foreground" />
                    Saved workers
                  </Link>
                  <Link
                    href="/messages"
                    className="flex items-center gap-2 rounded-lg px-2 py-2 text-sm font-medium hover:bg-muted"
                  >
                    <MessageSquare className="size-4 text-muted-foreground" />
                    Messages
                  </Link>
                </>
              )}
              {isWorker && (
                <Link
                  href="/worker/dashboard"
                  className="flex items-center gap-2 rounded-lg px-2 py-2 text-sm font-medium hover:bg-muted"
                >
                  <BadgeCheck className="size-4 text-muted-foreground" />
                  Worker dashboard
                </Link>
              )}
              {!isAdmin && !isWorker && (
                <Link
                  href="/worker/register"
                  className="flex items-center gap-2 rounded-lg px-2 py-2 text-sm font-medium hover:bg-muted"
                >
                  <BadgeCheck className="size-4 text-muted-foreground" />
                  Become a pro
                </Link>
              )}
            </CardContent>
          </Card>
        </aside>
      </div>

      <Dialog
        open={isPhotoEditorOpen}
        onOpenChange={(open) => {
          if (!open && !isSavingPhoto) setIsPhotoEditorOpen(false);
        }}
      >
        <DialogContent
          className="max-w-lg"
          closeDisabled={isSavingPhoto}
          onEscapeKeyDown={(event) => {
            if (isSavingPhoto) event.preventDefault();
          }}
          onInteractOutside={(event) => {
            if (isSavingPhoto) event.preventDefault();
          }}
        >
          <DialogHeader>
            <DialogTitle>Update profile photo</DialogTitle>
            <DialogDescription>
              Take a new photo to use on your profile.
            </DialogDescription>
          </DialogHeader>
          <DialogBody className="space-y-4">
            {photoError && <Alert variant="destructive">{photoError}</Alert>}
            {photoSuccess && (
              <Alert className="border-chart-5/30 bg-chart-5/10 text-foreground">
                <span className="flex items-center gap-2">
                  <CheckCircle className="size-4" /> {photoSuccess}
                </span>
              </Alert>
            )}
            {isSavingPhoto && (
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin" />
                Saving your photo...
              </p>
            )}
            <CameraCapture
              onCapture={handleLivePhotoSave}
              capturedImage={null}
              onCancel={() => setIsPhotoEditorOpen(false)}
            />
          </DialogBody>
        </DialogContent>
      </Dialog>

      <MobileTabBar className="sm:hidden" />
    </main>
  );
}
