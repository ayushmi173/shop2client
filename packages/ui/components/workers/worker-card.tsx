'use client';

import Link from 'next/link';
import { Star, MapPin, Phone, Briefcase, Heart, Zap } from 'lucide-react';
import { Badge, Button, Card, CardContent } from '@/components/design/ui';
import { VerifiedBadge } from '@/components/design/verified-badge';
import { AvailabilityBadge } from './availability-badge';
import {
  cn,
  formatDistance,
  formatRating,
  formatPrice,
  getInitials,
} from '@/lib/utils';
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
  const fullName = `${worker.user.firstName} ${
    worker.user.lastName ?? ''
  }`.trim();

  return (
    <Card
      className={cn(
        'group relative h-full transition-colors hover:ring-primary/40',
        isSelected && 'ring-2 ring-primary/40',
      )}
      onClick={onSelect}
    >
      <CardContent className="flex h-full flex-col gap-3">
        {/* Identity */}
        <div className="flex items-start gap-3">
          <Link
            href={`/worker/${worker.id}`}
            className="relative size-12 shrink-0 overflow-hidden rounded-full bg-muted"
            aria-label={`View ${fullName}'s profile`}
          >
            {worker.user.avatarUrl ? (
              <img
                src={worker.user.avatarUrl}
                alt=""
                className="size-full object-cover"
              />
            ) : (
              <span className="flex size-full items-center justify-center text-sm font-semibold text-muted-foreground">
                {getInitials(worker.user.firstName, worker.user.lastName)}
              </span>
            )}
          </Link>

          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <Link
                  href={`/worker/${worker.id}`}
                  className="block truncate text-base font-semibold hover:text-primary"
                >
                  {fullName}
                </Link>
                <p className="truncate text-sm text-muted-foreground">
                  {primaryProfession?.name ?? 'Local professional'}
                  {worker.experience ? ` · ${worker.experience} yrs` : ''}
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
                  aria-label={
                    isFavorite ? 'Remove from saved workers' : 'Save worker'
                  }
                  aria-pressed={isFavorite}
                  className={cn(
                    'flex size-8 shrink-0 items-center justify-center rounded-lg transition-colors',
                    isFavorite
                      ? 'bg-accent text-accent-foreground'
                      : 'text-muted-foreground hover:bg-muted',
                  )}
                >
                  <Heart
                    className={cn('size-4', isFavorite && 'fill-current')}
                  />
                </button>
              )}
            </div>

            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              <span className="inline-flex items-center gap-1 font-medium">
                <Star className="size-4 fill-chart-3 text-chart-3" />
                {formatRating(worker.averageRating)}
                <span className="font-normal text-muted-foreground">
                  ({worker.totalReviews})
                </span>
              </span>
              {(worker.location || worker.distance != null) && (
                <span className="inline-flex items-center gap-1 text-muted-foreground">
                  <MapPin className="size-3.5" />
                  {worker.location?.city ?? 'Nearby'}
                  {worker.distance != null &&
                    ` · ${formatDistance(worker.distance)}`}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Trust signals */}
        <div className="flex flex-wrap items-center gap-1.5">
          {isVerified && (
            <Badge variant="secondary">
              <VerifiedBadge size={14} />
              Verified
            </Badge>
          )}
          <AvailabilityBadge available={worker.isAvailable} />
          {worker.emergencyAvailable && (
            <Badge variant="outline">
              <Zap className="size-3.5" />
              Emergency
            </Badge>
          )}
        </div>

        {/* Bio */}
        {worker.bio && (
          <p className="line-clamp-2 text-sm leading-6 text-muted-foreground">
            {worker.bio}
          </p>
        )}

        {/* Tags */}
        {worker.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {worker.tags.slice(0, 3).map((tag) => (
              <Badge key={tag} variant="outline" className="font-normal">
                {tag}
              </Badge>
            ))}
          </div>
        )}

        {/* Price + actions */}
        <div className="mt-auto flex items-end justify-between gap-3 border-t border-border pt-3">
          <div className="min-w-0">
            <p className="text-lg font-semibold leading-tight">
              {worker.hourlyRate != null
                ? formatPrice(worker.hourlyRate)
                : 'Rate on request'}
              {worker.hourlyRate != null && (
                <span className="text-sm font-normal text-muted-foreground">
                  {' '}
                  /hr
                </span>
              )}
            </p>
            <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-muted-foreground">
              <Briefcase className="size-3" />
              {worker.completedJobs} jobs completed
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {onContact && (
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                aria-label={`Call ${fullName}`}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onContact();
                }}
              >
                <Phone className="size-4" />
              </Button>
            )}
            <Link
              href={`/worker/${worker.id}`}
              onClick={(e) => e.stopPropagation()}
            >
              <Button size="sm">View profile</Button>
            </Link>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
