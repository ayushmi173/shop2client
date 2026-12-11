'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Heart, Loader2, MapPin, Phone, Star, Trash2 } from 'lucide-react';
import { VerifiedBadge } from '@/components/design/verified-badge';
import {
  Badge,
  Button,
  Card,
  CardContent,
  buttonVariants,
} from '@/components/design/ui';
import { MobileTabBar } from '@/components/layout/mobile-tab-bar';
import { api } from '@/lib/api';
import { useAuthStore } from '@/stores/auth';
import { cn } from '@/lib/utils';

interface FavoriteWorker {
  id: string;
  note?: string;
  worker: {
    id: string;
    profileId?: string | null;
    firstName: string;
    lastName?: string;
    avatarUrl?: string;
    phone?: string;
    professions: Array<{
      name: string;
      slug: string;
    }>;
    averageRating: number;
    totalReviews: number;
    verificationStatus: string;
    location?: {
      city: string;
      state: string;
    };
  };
  createdAt: string;
}

export default function FavoritesPage() {
  const router = useRouter();
  const { isAuthenticated, isLoading: authLoading, hydrated } = useAuthStore();
  const [favorites, setFavorites] = useState<FavoriteWorker[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [removingId, setRemovingId] = useState<string | null>(null);

  useEffect(() => {
    if (!hydrated) return;

    if (!authLoading && !isAuthenticated) {
      router.push('/auth?return=/favorites');
      return;
    }

    if (isAuthenticated) {
      fetchFavorites();
    }
  }, [isAuthenticated, authLoading, hydrated, router]);

  const fetchFavorites = async () => {
    try {
      const response = await api.get<FavoriteWorker[]>('/api/v1/favorites');
      if (response.success && Array.isArray(response.data)) {
        setFavorites(response.data);
      }
    } catch (error) {
      console.error('Failed to fetch favorites:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleRemove = async (workerId: string) => {
    setRemovingId(workerId);
    try {
      await api.delete(`/api/v1/favorites/${workerId}`);
      setFavorites((prev) => prev.filter((f) => f.worker.id !== workerId));
    } catch (error) {
      console.error('Failed to remove favorite:', error);
    } finally {
      setRemovingId(null);
    }
  };

  if (authLoading || isLoading || !hydrated) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="size-6 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <main className="mx-auto w-full max-w-7xl px-4 pb-24 pt-4 sm:px-8 sm:py-10">
      <header>
        <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
          Saved workers
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {favorites.length} saved worker{favorites.length !== 1 ? 's' : ''} ·
          call or book them again in one tap.
        </p>
      </header>

      {favorites.length === 0 ? (
        <Card className="mt-8">
          <CardContent className="flex flex-col items-center py-14 text-center">
            <span className="flex size-12 items-center justify-center rounded-full bg-muted">
              <Heart className="size-5 text-muted-foreground" />
            </span>
            <h2 className="mt-4 text-lg font-semibold">No saved workers yet</h2>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
              Save the pros you like so you can reach them again without
              searching.
            </p>
            <Button className="mt-5" onClick={() => router.push('/workers')}>
              Find a professional
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {favorites.map((fav) => {
            const worker = fav.worker;
            const primaryProfession = worker.professions?.[0];
            const fullName = `${worker.firstName} ${
              worker.lastName || ''
            }`.trim();
            const profileTargetId = worker.profileId || worker.id;

            return (
              <Card
                key={fav.id}
                className="transition-colors hover:ring-primary/40"
              >
                <CardContent className="flex flex-col gap-3">
                  <div className="flex items-start gap-3">
                    <div className="relative size-12 shrink-0 overflow-hidden rounded-full bg-muted">
                      {worker.avatarUrl ? (
                        <img
                          src={worker.avatarUrl}
                          alt=""
                          className="size-full object-cover"
                        />
                      ) : (
                        <span className="flex size-full items-center justify-center text-base font-semibold text-muted-foreground">
                          {worker.firstName?.[0] ?? 'W'}
                        </span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <h2 className="truncate text-base font-semibold">
                        {fullName}
                      </h2>
                      <p className="truncate text-sm text-muted-foreground">
                        {primaryProfession?.name ?? 'Local professional'}
                      </p>
                    </div>
                    {worker.verificationStatus === 'VERIFIED' && (
                      <VerifiedBadge size={16} />
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                    <span className="inline-flex items-center gap-1 font-medium">
                      <Star className="size-4 fill-chart-3 text-chart-3" />
                      {worker.averageRating.toFixed(1)}
                      <span className="font-normal text-muted-foreground">
                        ({worker.totalReviews})
                      </span>
                    </span>
                    {worker.location && (
                      <span className="inline-flex items-center gap-1 text-muted-foreground">
                        <MapPin className="size-3.5" />
                        {worker.location.city}
                      </span>
                    )}
                  </div>

                  {fav.note && (
                    <p className="rounded-lg bg-muted/60 px-3 py-2 text-sm text-muted-foreground">
                      {fav.note}
                    </p>
                  )}

                  <div className="mt-auto flex items-center gap-2 pt-1">
                    <Button
                      size="sm"
                      className="h-10 flex-1"
                      onClick={() => router.push(`/worker/${profileTargetId}`)}
                    >
                      View profile
                    </Button>
                    {worker.phone && (
                      <a
                        href={`tel:${worker.phone}`}
                        aria-label={`Call ${fullName}`}
                        className={cn(
                          buttonVariants({
                            variant: 'outline',
                            size: 'icon-sm',
                          }),
                          'size-10',
                        )}
                      >
                        <Phone className="size-4" />
                      </a>
                    )}
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Remove ${fullName} from saved workers`}
                      onClick={() => handleRemove(worker.id)}
                      disabled={removingId === worker.id}
                    >
                      {removingId === worker.id ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : (
                        <Trash2 className="size-4 text-destructive" />
                      )}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <MobileTabBar className="sm:hidden" />
    </main>
  );
}
