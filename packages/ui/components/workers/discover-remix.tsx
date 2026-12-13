'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BadgeCheck,
  Car,
  CheckCircle2,
  Cog,
  GraduationCap,
  Hammer,
  Heart,
  LayoutGrid,
  Leaf,
  Loader2,
  MapPin,
  Milk,
  Paintbrush,
  ShieldCheck,
  Shirt,
  Sparkles,
  Star,
  Trash2,
  UtensilsCrossed,
  Wrench,
  Zap,
} from 'lucide-react';
import { Badge, Button, Card, CardContent } from '@/components/design/ui';
import { VerifiedBadge } from '@/components/design/verified-badge';
import { api } from '@/lib/api';
import { useAuthStore } from '@/stores/auth';
import type { Profession, WorkerListItem } from '@/types';

const SERVICE_ICONS: Record<string, typeof Wrench> = {
  all: LayoutGrid,
  plumbing: Wrench,
  plumber: Wrench,
  electrician: Zap,
  electrical: Zap,
  carpenter: Hammer,
  painter: Paintbrush,
  mechanic: Cog,
  maid: Sparkles,
  cleaner: Sparkles,
  cleaning: Sparkles,
  'home-cleaning': Sparkles,
  cook: UtensilsCrossed,
  milkman: Milk,
  'garbage-collector': Trash2,
  laundry: Shirt,
  gardener: Leaf,
  'ac-technician': Zap,
  driver: Car,
  'security-guard': ShieldCheck,
  tutor: GraduationCap,
};

function serviceIcon(slug: string) {
  return SERVICE_ICONS[slug] ?? Wrench;
}

function displayName(worker: WorkerListItem) {
  return `${worker.user.firstName} ${worker.user.lastName ?? ''}`.trim();
}

function primaryProfession(worker: WorkerListItem) {
  return (
    worker.professions.find((profession) => profession.isPrimary) ??
    worker.professions[0]
  )?.name;
}

/** Mobile "Browse services" tiles from the Discover Remix screen. */
export function ServiceTiles({
  professions,
  activeSlug,
  onSelect,
}: {
  professions: Profession[];
  activeSlug: string;
  onSelect: (slug: string) => void;
}) {
  const tiles = [
    { slug: '', label: 'All' },
    ...professions.map((profession) => ({
      slug: profession.slug,
      label: profession.name,
    })),
  ];

  return (
    <div className="sm:hidden">
      <div className="mt-6 flex items-center justify-between">
        <h2 className="text-base font-semibold tracking-tight">
          Browse services
        </h2>
        <span className="text-xs text-muted-foreground">Popular nearby</span>
      </div>

      <div
        aria-label="Browse services"
        className="mt-3 w-full overflow-x-auto overflow-y-hidden rounded-2xl bg-muted p-1"
      >
        <div className="flex w-max flex-nowrap gap-1">
          {tiles.map((tile) => {
            const Icon = serviceIcon(tile.slug || 'all');
            const active = activeSlug === tile.slug;

            return (
              <button
                key={tile.slug || 'all'}
                type="button"
                onClick={() => onSelect(tile.slug)}
                aria-pressed={active}
                className={`flex h-16 w-[75px] min-w-[75px] max-w-[75px] shrink-0 flex-col items-center justify-center gap-1 rounded-xl px-1 text-xs font-medium transition-colors ${
                  active
                    ? 'bg-background text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <Icon className="size-5 shrink-0" />
                <span className="w-full truncate text-center">
                  {tile.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function FavoriteButton({
  workerId,
  name,
  className,
}: {
  workerId: string;
  name: string;
  className?: string;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { isAuthenticated, hydrated } = useAuthStore();

  const favoritesQuery = useQuery({
    queryKey: ['favorite-ids'],
    enabled: hydrated && isAuthenticated,
    staleTime: 30_000,
    queryFn: async () => {
      const response = await api.get<
        { worker: { id: string; profileId?: string | null } }[]
      >('/api/v1/favorites');
      const list = Array.isArray(response.data) ? response.data : [];
      return list.flatMap(
        (favorite) =>
          [favorite.worker.id, favorite.worker.profileId].filter(
            Boolean,
          ) as string[],
      );
    },
  });

  const saved = (favoritesQuery.data ?? []).includes(workerId);

  const mutation = useMutation({
    mutationFn: async (next: boolean) => {
      if (next) {
        await api.post('/api/v1/favorites', { workerId });
      } else {
        await api.delete(`/api/v1/favorites/${workerId}`);
      }
      return next;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['favorite-ids'] });
      queryClient.invalidateQueries({ queryKey: ['favorites'] });
    },
  });

  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={saved ? `Remove ${name} from saved workers` : `Save ${name}`}
      aria-pressed={saved}
      className={className ?? 'size-11 shrink-0'}
      disabled={mutation.isPending}
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        if (!isAuthenticated) {
          router.push('/auth?return=/workers');
          return;
        }
        mutation.mutate(!saved);
      }}
    >
      {mutation.isPending ? (
        <Loader2 className="size-4 animate-spin" />
      ) : (
        <Heart
          className={saved ? 'size-5 fill-primary text-primary' : 'size-5'}
        />
      )}
    </Button>
  );
}

/** Featured "Top match" card from the Discover Remix screen. */
export function FeaturedWorkerCard({ worker }: { worker: WorkerListItem }) {
  const name = displayName(worker);
  const profession = primaryProfession(worker);
  const rating = worker.averageRating ? worker.averageRating.toFixed(1) : 'New';

  return (
    <Card className="mt-4 overflow-hidden rounded-2xl p-0">
      <Link href={`/worker/${worker.id}`} className="relative block h-40">
        {worker.user.avatarUrl ? (
          <img
            src={worker.user.avatarUrl}
            alt={name}
            className="size-full object-cover"
          />
        ) : (
          <div className="flex size-full items-center justify-center bg-muted text-3xl font-semibold text-muted-foreground">
            {name.charAt(0)}
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/30 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 flex items-end justify-between p-4 text-primary-foreground">
          <div className="min-w-0">
            <Badge
              variant="secondary"
              className="mb-2 gap-1 bg-card/90 text-card-foreground"
            >
              {worker.verificationStatus === 'VERIFIED' ? (
                <VerifiedBadge size={14} className="text-primary" />
              ) : (
                <BadgeCheck className="size-3.5" />
              )}
              {worker.verificationStatus === 'VERIFIED'
                ? 'Top match'
                : 'Local pro'}
            </Badge>
            <h3 className="line-clamp-2 break-words text-lg font-semibold">
              {name}
            </h3>
            <p className="line-clamp-2 break-words text-sm text-primary-foreground/80">
              {profession ?? 'Local professional'}
              {worker.distance != null
                ? ` · ${worker.distance.toFixed(1)} km away`
                : ''}
            </p>
          </div>
          <div className="mb-1 flex shrink-0 items-center gap-1 rounded-full bg-black/40 px-2 py-1 text-sm">
            <Star className="size-3.5 fill-primary-foreground text-primary-foreground" />
            {rating}
          </div>
        </div>
      </Link>
      <CardContent className="flex items-center justify-between gap-3 p-4">
        <div className="min-w-0">
          <p className="font-semibold">
            {worker.hourlyRate != null
              ? `₹${Math.round(worker.hourlyRate)}`
              : 'Rate on request'}{' '}
            {worker.hourlyRate != null && (
              <span className="font-normal text-muted-foreground">/ hour</span>
            )}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {worker.isAvailable ? 'Available today' : 'Currently unavailable'} ·{' '}
            {worker.totalReviews}{' '}
            {worker.totalReviews === 1 ? 'review' : 'reviews'}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <FavoriteButton workerId={worker.id} name={name} />
          <Link href={`/worker/${worker.id}`}>
            <Button size="sm" className="h-9 rounded-full px-4">
              View profile
            </Button>
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}

/** Compact worker tile used in the responsive Discover results grid. */
export function NearbyWorkerCard({ worker }: { worker: WorkerListItem }) {
  const name = displayName(worker);
  const profession = primaryProfession(worker);
  const rating = worker.averageRating ? worker.averageRating.toFixed(1) : 'New';

  return (
    <Card className="group min-w-0 gap-0 overflow-hidden rounded-2xl border-border/70 p-0 py-0 shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-md">
      <div className="relative aspect-[1.8/1] overflow-hidden bg-muted">
        <Link
          href={`/worker/${worker.id}`}
          className="absolute inset-0"
          aria-label={`View ${name}'s profile`}
        >
          {worker.user.avatarUrl ? (
            <img
              src={worker.user.avatarUrl}
              alt={name}
              className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
          ) : (
            <div className="flex size-full items-center justify-center bg-primary/10 text-3xl font-semibold text-primary">
              {name.charAt(0)}
            </div>
          )}
        </Link>
        <div className="absolute right-1.5 top-1.5">
          <FavoriteButton
            workerId={worker.id}
            name={name}
            className="size-8 rounded-full bg-white/95 text-slate-700 shadow-sm hover:bg-white"
          />
        </div>
        <span
          className={`absolute bottom-1.5 left-1.5 inline-flex max-w-[calc(100%-12px)] items-center gap-1 whitespace-nowrap rounded-full bg-white/95 px-2 text-[9px] font-semibold shadow-sm ${
            worker.isAvailable ? 'text-emerald-700' : 'text-muted-foreground'
          }`}
        >
          <span
            className={`size-1.5 shrink-0 rounded-full ${
              worker.isAvailable ? 'bg-emerald-500' : 'bg-muted-foreground/50'
            }`}
          />
          {worker.isAvailable ? 'Available today' : 'Unavailable'}
        </span>
      </div>

      <CardContent className="space-y-0 p-2 sm:p-2.5">
        <Link
          href={`/worker/${worker.id}`}
          className="flex min-w-0 items-center gap-1"
        >
          <h3 className="truncate text-sm font-semibold leading-5">{name}</h3>
          {worker.verificationStatus === 'VERIFIED' && (
            <VerifiedBadge size={14} className="shrink-0 text-sky-600" />
          )}
        </Link>
        <p className="truncate text-xs text-muted-foreground">
          {profession ?? 'Local professional'}
        </p>
        <div className="flex min-w-0 items-center gap-1 text-xs">
          <span className="inline-flex min-w-0 items-center gap-1 text-xs">
            <Star className="size-3.5 shrink-0 fill-amber-500 text-amber-500" />
            <span className="font-medium">{rating}</span>
            <span className="truncate text-muted-foreground">
              ({worker.totalReviews})
            </span>
          </span>
        </div>
        <div className="mt-0.5 flex min-w-0 items-center justify-between gap-1">
          <p className="truncate text-[11px] text-muted-foreground">
            {worker.location?.city ?? 'Nearby'}
          </p>
          <span className="shrink-0 text-sm font-bold">
            {worker.hourlyRate != null
              ? `₹${Math.round(worker.hourlyRate)}`
              : 'On request'}
            {worker.hourlyRate != null && (
              <span className="text-[10px] font-normal text-muted-foreground">
                /hr
              </span>
            )}
          </span>
        </div>
      </CardContent>
    </Card>
  );
}

/** Compact image row from the Discover Remix "More trusted pros" list. */
export function DiscoverWorkerRow({ worker }: { worker: WorkerListItem }) {
  const name = displayName(worker);
  const profession = primaryProfession(worker);
  const rating = worker.averageRating ? worker.averageRating.toFixed(1) : 'New';

  return (
    <Card className="rounded-2xl p-3">
      <CardContent className="flex items-center gap-3 p-0">
        <Link
          href={`/worker/${worker.id}`}
          className="flex min-w-0 flex-1 items-center gap-3"
        >
          <div className="size-20 shrink-0 overflow-hidden rounded-xl bg-muted">
            {worker.user.avatarUrl ? (
              <img
                src={worker.user.avatarUrl}
                alt={name}
                className="size-full object-cover"
              />
            ) : (
              <div className="flex size-full items-center justify-center text-xl font-semibold text-muted-foreground">
                {name.charAt(0)}
              </div>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-start gap-1.5">
              <h3 className="line-clamp-2 break-words font-semibold">{name}</h3>
              {worker.verificationStatus === 'VERIFIED' && (
                <VerifiedBadge size={16} className="text-primary" />
              )}
            </div>
            <p className="line-clamp-2 break-words text-sm text-muted-foreground">
              {profession ?? 'Local professional'}
              {worker.distance != null
                ? ` · ${worker.distance.toFixed(1)} km`
                : ''}
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-1 text-sm">
              <Star className="size-3.5 fill-chart-3 text-chart-3" />
              <span className="font-medium">{rating}</span>
              <span className="text-muted-foreground">
                ({worker.totalReviews})
              </span>
              <span className="ml-1 font-semibold">
                {worker.hourlyRate != null
                  ? `₹${Math.round(worker.hourlyRate)}/hr`
                  : 'On request'}
              </span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {worker.isAvailable ? 'Available today' : 'Currently unavailable'}
            </p>
          </div>
        </Link>
        <FavoriteButton workerId={worker.id} name={name} />
      </CardContent>
    </Card>
  );
}
