'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  BadgeCheck,
  CalendarDays,
  Camera,
  CheckCircle,
  Heart,
  Loader2,
  LogOut,
  Mail,
  MessageSquare,
  Pencil,
  Phone,
  ShieldAlert,
} from 'lucide-react';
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
import { useAuthStore } from '@/stores/auth';
import { api } from '@/lib/api';

export default function ProfilePage() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading: authLoading, hydrated, logout } = useAuthStore();
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isSavingPhoto, setIsSavingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState('');
  const [photoSuccess, setPhotoSuccess] = useState('');
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
  });

  useEffect(() => {
    if (!hydrated) return;

    if (!authLoading && !isAuthenticated) {
      router.push('/auth?return=/profile');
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
    setIsSaving(true);
    try {
      await api.put('/api/v1/users/me', formData);
      setIsEditing(false);
      const response = await api.get<any>('/api/v1/auth/me');
      if (response.success && response.data) {
        // Update local state would require updating the auth store
      }
    } catch (error) {
      console.error('Failed to update profile:', error);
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

  const fullName = `${user.firstName ?? ''} ${user.lastName ?? ''}`.trim() || 'Your profile';
  const isWorker = user.role === 'WORKER';

  return (
    <main className="mx-auto w-full max-w-5xl px-4 pb-24 pt-4 sm:px-8 sm:py-10">
      <header className="flex flex-col gap-3">
        <div className="flex items-start justify-between gap-3">
          <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Your profile</h1>
          <Button variant="outline" className="h-10 shrink-0" onClick={handleLogout}>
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
              <div className="relative size-20 shrink-0 overflow-hidden rounded-full bg-muted ring-1 ring-foreground/10">
                {user.avatarUrl ? (
                  <img src={user.avatarUrl} alt="" className="size-full object-cover" />
                ) : (
                  <span className="flex size-full items-center justify-center text-2xl font-semibold text-muted-foreground">
                    {user.firstName?.[0] ?? 'U'}
                  </span>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-xl font-semibold">{fullName}</h2>
                  {user.isVerified && (
                    <Badge variant="secondary">
                      <BadgeCheck className="size-3.5" />
                      Verified
                    </Badge>
                  )}
                  <Badge variant="outline">{isWorker ? 'Worker' : 'Customer'}</Badge>
                </div>
                <div className="mt-2 flex flex-col gap-1 text-sm text-muted-foreground">
                  <span className="inline-flex items-center gap-2">
                    <Phone className="size-3.5" />
                    {user.phone}
                  </span>
                  <span className="inline-flex items-center gap-2">
                    <Mail className="size-3.5" />
                    {user.email || 'No email added'}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Personal information</CardTitle>
              <CardDescription>Used on bookings and messages.</CardDescription>
              {!isEditing && (
                <Button variant="ghost" size="sm" onClick={() => setIsEditing(true)}>
                  <Pencil className="size-3.5" />
                  Edit
                </Button>
              )}
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor="firstName">First name</FieldLabel>
                  {isEditing ? (
                    <Input
                      id="firstName"
                      value={formData.firstName}
                      onChange={(e) =>
                        setFormData((prev) => ({ ...prev, firstName: e.target.value }))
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
                        setFormData((prev) => ({ ...prev, lastName: e.target.value }))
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
                      setFormData((prev) => ({ ...prev, email: e.target.value }))
                    }
                  />
                ) : (
                  <p className="text-sm">{user.email || 'Not set'}</p>
                )}
              </Field>

              <Field>
                <FieldLabel>Phone</FieldLabel>
                <p className="text-sm">{user.phone}</p>
                <p className="text-xs text-muted-foreground">
                  Your number is only shared with the people you book.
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

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Camera className="size-4 text-muted-foreground" />
                Profile photo
              </CardTitle>
              <CardDescription>Take a live photo to use as your profile picture.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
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
                capturedImage={user.avatarUrl || null}
              />
            </CardContent>
          </Card>
        </div>

        <aside className="flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Account status</CardTitle>
              <CardDescription>What customers can see.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm text-muted-foreground">Identity</span>
                <span className="inline-flex items-center gap-1 text-sm font-medium text-primary">
                  {user.isVerified ? (
                    <>
                      <BadgeCheck className="size-4" /> Verified
                    </>
                  ) : (
                    <>
                      <ShieldAlert className="size-4" /> Not verified
                    </>
                  )}
                </span>
              </div>
              <Separator />
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm text-muted-foreground">Account type</span>
                <span className="text-sm font-medium">{isWorker ? 'Worker' : 'Customer'}</span>
              </div>
              {isWorker && (
                <>
                  <Separator />
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm text-muted-foreground">Verification docs</span>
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
              <CardTitle>Shortcuts</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-2">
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
              {isWorker ? (
                <Link
                  href="/worker/dashboard"
                  className="flex items-center gap-2 rounded-lg px-2 py-2 text-sm font-medium hover:bg-muted"
                >
                  <BadgeCheck className="size-4 text-muted-foreground" />
                  Worker dashboard
                </Link>
              ) : (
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

      <MobileTabBar className="sm:hidden" />
    </main>
  );
}
