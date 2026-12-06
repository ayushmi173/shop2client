'use client';

import Link from 'next/link';
import {
  Star,
  MapPin,
  BadgeCheck,
  Phone,
  Briefcase,
  Heart,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { AvailabilityBadge } from './availability-badge';
import { cn, formatDistance, formatRating, formatPrice, getInitials } from '@/lib/utils';
import type { WorkerListItem } from '@/types';

interface WorkerCardProps {
  worker: WorkerListItem;
  isSelected?: boolean;
  onSelect?: () => void;
  onContact?: () => void;
  onFavorite?: () => void;
  isFavorite?: boolean;
}

export function WorkerCard({
  worker,
  isSelected = false,
  onSelect,
  onContact,
  onFavorite,
  isFavorite,
}: WorkerCardProps) {
  const primaryProfession =
    worker.professions.find((p) => p.isPrimary) || worker.professions[0];
  const isVerified = worker.verificationStatus === 'VERIFIED';
  const fullName = `${worker.user.firstName} ${worker.user.lastName ?? ''}`.trim();

  return (
    <Card
      className={cn(
        'group relative flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-all duration-200',
        'hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-lg',
        isSelected && 'border-primary/60 ring-2 ring-primary/15',
      )}
      onClick={onSelect}
    >
      <CardContent className="flex h-full flex-col p-5">
        {/* Identity */}
        <div className="flex items-start gap-3.5">
          <Link
            href={`/worker/${worker.id}`}
            className="relative shrink-0"
            aria-label={`View ${fullName}'s profile`}
          >
            {worker.user.avatarUrl ? (
              <img
                src={worker.user.avatarUrl}
                alt=""
                className="h-14 w-14 rounded-full object-cover ring-2 ring-slate-100"
              />
            ) : (
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-slate-100 text-base font-semibold text-slate-600 ring-2 ring-slate-100">
                {getInitials(worker.user.firstName, worker.user.lastName)}
              </div>
            )}
            {isVerified && (
              <span className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-emerald-600 ring-2 ring-white">
                <BadgeCheck className="h-3 w-3 text-white" strokeWidth={2.5} />
              </span>
            )}
          </Link>

          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <Link
                  href={`/worker/${worker.id}`}
                  className="block truncate text-base font-semibold text-slate-900 transition-colors hover:text-primary"
                >
                  {fullName}
                </Link>
                <p className="mt-0.5 truncate text-sm text-slate-500">
                  {primaryProfession?.name ?? 'Local professional'}
                  {worker.experience ? ` · ${worker.experience} yrs experience` : ''}
                </p>
              </div>

              {onFavorite && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    onFavorite();
                  }}
                  aria-label={isFavorite ? 'Remove from favorites' : 'Save to favorites'}
                  aria-pressed={isFavorite}
                  className={cn(
                    'flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-colors',
                    isFavorite
                      ? 'border-rose-200 bg-rose-50 text-rose-600'
                      : 'border-slate-200 bg-white text-slate-400 hover:border-slate-300 hover:text-slate-600',
                  )}
                >
                  <Heart className={cn('h-4 w-4', isFavorite && 'fill-current')} />
                </button>
              )}
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              <span className="inline-flex items-center gap-1 font-medium text-slate-800">
                <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                {formatRating(worker.averageRating)}
                <span className="font-normal text-slate-400">
                  ({worker.totalReviews})
                </span>
              </span>
              {(worker.location || worker.distance != null) && (
                <span className="inline-flex items-center gap-1 text-slate-500">
                  <MapPin className="h-3.5 w-3.5" />
                  {worker.location?.city ?? 'Nearby'}
                  {worker.distance != null && ` · ${formatDistance(worker.distance)}`}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Trust signals */}
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {isVerified && (
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
              <ShieldCheck className="h-3 w-3" strokeWidth={2.5} />
              ID verified
            </span>
          )}
          <AvailabilityBadge available={worker.isAvailable} />
          {worker.emergencyAvailable && (
            <span className="inline-flex items-center gap-1 rounded-full border border-orange-200 bg-orange-50 px-2.5 py-0.5 text-xs font-medium text-orange-700">
              <Zap className="h-3 w-3" strokeWidth={2.5} />
              Emergency
            </span>
          )}
        </div>

        {/* Bio */}
        {worker.bio && (
          <p className="mt-3 line-clamp-2 text-sm leading-6 text-slate-600">
            {worker.bio}
          </p>
        )}

        {/* Tags */}
        {worker.tags.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {worker.tags.slice(0, 3).map((tag) => (
              <span
                key={tag}
                className="rounded-md bg-slate-50 px-2 py-0.5 text-xs font-medium text-slate-600 ring-1 ring-inset ring-slate-200"
              >
                {tag}
              </span>
            ))}
          </div>
        )}

        {/* Price + actions */}
        <div className="mt-auto pt-4">
          <div className="flex items-end justify-between gap-3 border-t border-slate-100 pt-4">
            <div className="min-w-0">
              <p className="text-lg font-bold leading-tight text-slate-900">
                {worker.hourlyRate != null ? formatPrice(worker.hourlyRate) : 'Rate on request'}
                {worker.hourlyRate != null && (
                  <span className="text-sm font-normal text-slate-500"> /hr</span>
                )}
              </p>
              <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-slate-500">
                <Briefcase className="h-3 w-3" />
                {worker.completedJobs} jobs completed
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {onContact && (
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label={`Call ${fullName}`}
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    onContact();
                  }}
                >
                  <Phone className="h-4 w-4" />
                </Button>
              )}
              <Link href={`/worker/${worker.id}`} onClick={(e) => e.stopPropagation()}>
                <Button size="sm">View profile</Button>
              </Link>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
