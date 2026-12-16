import * as React from 'react';
import { cn } from '@/lib/utils';

/* -------------------------------------------------------------------------- */
/*  Base shimmer primitives                                                    */
/* -------------------------------------------------------------------------- */

export interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Render as a circle (avatars, status dots). */
  circle?: boolean;
}

/**
 * A single shimmering placeholder block.
 *
 * Uses the shared `.animate-shimmer` gradient from globals.css so every
 * loading surface in the app has the same cadence and contrast.
 */
export function Skeleton({ className, circle, ...props }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'animate-shimmer bg-muted',
        circle ? 'rounded-full' : 'rounded-md',
        className,
      )}
      {...props}
    />
  );
}

export function SkeletonText({
  lines = 3,
  className,
  lineClassName,
}: {
  lines?: number;
  className?: string;
  lineClassName?: string;
}) {
  const widths = ['w-full', 'w-11/12', 'w-5/6', 'w-2/3', 'w-3/4'];
  return (
    <div className={cn('space-y-2', className)} aria-hidden="true">
      {Array.from({ length: lines }).map((_, index) => (
        <Skeleton
          key={index}
          className={cn(
            'h-3',
            widths[index % widths.length],
            index === lines - 1 && lines > 1 ? 'w-1/2' : '',
            lineClassName,
          )}
        />
      ))}
    </div>
  );
}

export function SkeletonCircle({ className }: { className?: string }) {
  return <Skeleton circle className={cn('size-12', className)} />;
}

/* -------------------------------------------------------------------------- */
/*  Composite skeletons                                                        */
/* -------------------------------------------------------------------------- */

export function WorkerCardSkeleton() {
  return (
    <div className="rounded-xl bg-card p-4 ring-1 ring-foreground/10">
      <div className="flex items-start gap-3">
        <SkeletonCircle className="size-12 shrink-0" />
        <div className="flex-1 space-y-2 pt-1">
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-3 w-1/2" />
          <Skeleton className="h-3 w-1/3" />
        </div>
      </div>
      <div className="mt-4 flex gap-2">
        <Skeleton className="h-5 w-20 rounded-full" />
        <Skeleton className="h-5 w-24 rounded-full" />
      </div>
      <div className="mt-4 space-y-2">
        <Skeleton className="h-3 w-full" />
        <Skeleton className="h-3 w-4/5" />
      </div>
      <div className="mt-4 flex items-center justify-between border-t border-border pt-3">
        <Skeleton className="h-5 w-20" />
        <Skeleton className="h-8 w-24 rounded-lg" />
      </div>
    </div>
  );
}

export function WorkerListSkeleton({
  count = 6,
  className,
  gridClassName = 'grid gap-5 sm:grid-cols-2 xl:grid-cols-3',
}: {
  count?: number;
  className?: string;
  gridClassName?: string;
}) {
  return (
    <div className={className} aria-busy="true" aria-label="Loading workers">
      <div className={gridClassName}>
        {Array.from({ length: count }).map((_, index) => (
          <WorkerCardSkeleton key={index} />
        ))}
      </div>
    </div>
  );
}

export function WorkersSearchSkeleton() {
  return (
    <div
      className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-8"
      aria-busy="true"
      aria-label="Loading professionals"
    >
      <div className="max-w-3xl space-y-3">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-10 w-80 max-w-full" />
        <Skeleton className="h-5 w-full max-w-xl" />
      </div>
      <Skeleton className="mt-8 h-16 w-full rounded-2xl" />
      <div className="mt-8 grid gap-5 md:grid-cols-2">
        {Array.from({ length: 6 }).map((_, index) => (
          <div
            key={index}
            className="rounded-xl bg-card p-4 ring-1 ring-foreground/10"
          >
            <div className="flex items-start gap-3">
              <SkeletonCircle />
              <div className="flex-1 space-y-2 pt-1">
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-3 w-2/3" />
                <Skeleton className="h-3 w-1/3" />
              </div>
            </div>
            <div className="mt-4 flex gap-2">
              <Skeleton className="h-5 w-24 rounded-full" />
              <Skeleton className="h-5 w-20 rounded-full" />
            </div>
            <Skeleton className="mt-4 h-3 w-full" />
            <Skeleton className="mt-2 h-3 w-4/5" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function WorkerProfileSkeleton() {
  return (
    <main
      className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-8 sm:py-10"
      aria-busy="true"
      aria-label="Loading worker profile"
    >
      <div className="hidden flex-wrap items-center gap-2 sm:flex">
        <Skeleton className="h-4 w-20" />
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-4 w-32" />
      </div>
      <div className="mt-6 grid items-start gap-6 lg:grid-cols-5">
        <div className="flex flex-col gap-6 lg:col-span-3">
          <div className="overflow-hidden rounded-2xl bg-card ring-1 ring-foreground/10">
            <Skeleton className="h-28 w-full rounded-none sm:h-36" />
            <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:p-6">
              <SkeletonCircle className="-mt-12 size-24 border-4 border-card sm:-mt-14 sm:size-28" />
              <div className="flex-1 space-y-3">
                <Skeleton className="h-6 w-48" />
                <Skeleton className="h-4 w-64 max-w-full" />
                <div className="flex gap-2">
                  <Skeleton className="h-5 w-16 rounded-full" />
                  <Skeleton className="h-5 w-20 rounded-full" />
                </div>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3 border-t border-border p-5 sm:p-6">
              {[0, 1, 2].map((item) => (
                <Skeleton key={item} className="h-16 rounded-xl" />
              ))}
            </div>
          </div>
          <div className="rounded-xl bg-card p-5 ring-1 ring-foreground/10">
            <Skeleton className="h-5 w-40" />
            <SkeletonText lines={3} className="mt-4" />
          </div>
          <div className="rounded-xl bg-card p-5 ring-1 ring-foreground/10">
            <Skeleton className="h-5 w-36" />
            <div className="mt-4 space-y-4">
              {[0, 1].map((item) => (
                <div
                  key={item}
                  className="space-y-2 border-t border-border pt-4 first:border-0 first:pt-0"
                >
                  <Skeleton className="h-4 w-1/3" />
                  <Skeleton className="h-3 w-2/3" />
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="rounded-2xl bg-card p-6 ring-1 ring-foreground/10 lg:sticky lg:top-24 lg:col-span-2">
          <Skeleton className="h-20 rounded-xl" />
          <div className="mt-6 space-y-3">
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-4 w-1/2" />
          </div>
          <Skeleton className="mt-6 h-px w-full rounded-none" />
          <Skeleton className="mt-6 h-5 w-40" />
          <Skeleton className="mt-4 h-64 w-full rounded-xl" />
          <Skeleton className="mt-6 h-11 w-full rounded-xl" />
          <Skeleton className="mt-3 h-11 w-full rounded-xl" />
        </div>
      </div>
    </main>
  );
}

export function DashboardSkeleton() {
  return (
    <div
      className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-8 sm:py-8"
      aria-busy="true"
      aria-label="Loading worker dashboard"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-8 w-56" />
          <Skeleton className="h-4 w-80 max-w-full" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-9 w-28 rounded-lg" />
          <Skeleton className="h-9 w-32 rounded-lg" />
        </div>
      </div>
      <div className="mt-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="rounded-xl bg-card p-5 ring-1 ring-foreground/10"
          >
            <div className="flex items-center justify-between">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="size-8 rounded-lg" />
            </div>
            <Skeleton className="mt-4 h-7 w-20" />
            <Skeleton className="mt-2 h-3 w-28" />
          </div>
        ))}
      </div>
      <div className="mt-7 grid gap-6 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          {Array.from({ length: 3 }).map((_, index) => (
            <div
              key={index}
              className="rounded-xl bg-card p-5 ring-1 ring-foreground/10"
            >
              <div className="flex items-center justify-between">
                <Skeleton className="h-5 w-44" />
                <Skeleton className="h-6 w-20 rounded-full" />
              </div>
              <SkeletonText lines={2} className="mt-4" />
              <div className="mt-4 flex gap-2">
                <Skeleton className="h-8 w-24 rounded-lg" />
                <Skeleton className="h-8 w-24 rounded-lg" />
              </div>
            </div>
          ))}
        </div>
        <div className="space-y-5">
          <div className="rounded-xl bg-card p-5 ring-1 ring-foreground/10">
            <Skeleton className="h-5 w-32" />
            <Skeleton className="mt-4 h-24 w-full rounded-xl" />
            <SkeletonText lines={2} className="mt-4" />
          </div>
          <div className="rounded-xl bg-card p-5 ring-1 ring-foreground/10">
            <Skeleton className="h-5 w-28" />
            <div className="mt-4 space-y-3">
              {[0, 1, 2, 3].map((item) => (
                <div key={item} className="flex items-center gap-3">
                  <SkeletonCircle className="size-9" />
                  <div className="flex-1 space-y-1.5">
                    <Skeleton className="h-3.5 w-2/3" />
                    <Skeleton className="h-3 w-1/2" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function RequestsSkeleton() {
  return (
    <div
      className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-8"
      aria-busy="true"
      aria-label="Loading service requests"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-4 w-72 max-w-full" />
        </div>
        <Skeleton className="h-9 w-36 rounded-lg" />
      </div>
      <div className="mt-6 flex gap-2">
        {[0, 1, 2, 3].map((item) => (
          <Skeleton key={item} className="h-8 w-24 rounded-full" />
        ))}
      </div>
      <div className="mt-6 space-y-4">
        {Array.from({ length: 5 }).map((_, index) => (
          <div
            key={index}
            className="rounded-xl bg-card p-5 ring-1 ring-foreground/10"
          >
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex-1 space-y-3">
                <div className="flex items-center gap-3">
                  <Skeleton className="h-5 w-40" />
                  <Skeleton className="h-6 w-20 rounded-full" />
                </div>
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
                <div className="flex gap-2">
                  <Skeleton className="h-8 w-24 rounded-lg" />
                  <Skeleton className="h-8 w-24 rounded-lg" />
                </div>
              </div>
              <Skeleton className="h-16 w-24 rounded-xl" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function LeaderboardSkeleton() {
  return (
    <div
      className="space-y-6"
      aria-busy="true"
      aria-label="Loading leaderboard"
    >
      <div className="grid items-stretch gap-4 md:grid-cols-3">
        {[0, 1, 2].map((item) => (
          <div
            key={item}
            className="rounded-2xl bg-card p-6 ring-1 ring-foreground/10"
          >
            <div className="flex flex-col items-center gap-3">
              <SkeletonCircle className="size-20" />
              <Skeleton className="h-5 w-32" />
              <Skeleton className="h-4 w-24" />
              <Skeleton className="mt-2 h-8 w-24 rounded-full" />
            </div>
            <SkeletonText lines={2} className="mt-5" />
          </div>
        ))}
      </div>
      <div className="space-y-3">
        {Array.from({ length: 5 }).map((_, index) => (
          <div
            key={index}
            className="flex items-center gap-4 rounded-xl bg-card p-4 ring-1 ring-foreground/10"
          >
            <Skeleton className="size-8 rounded-full" />
            <SkeletonCircle className="size-11" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-1/3" />
              <Skeleton className="h-3 w-1/4" />
            </div>
            <Skeleton className="h-6 w-20 rounded-full" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function ProfileSkeleton() {
  return (
    <div
      className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-8"
      aria-busy="true"
      aria-label="Loading profile"
    >
      <Skeleton className="h-8 w-48" />
      <Skeleton className="mt-2 h-4 w-80 max-w-full" />
      <div className="mt-8 grid gap-6 lg:grid-cols-3">
        <div className="rounded-xl bg-card p-6 ring-1 ring-foreground/10 lg:col-span-2">
          <Skeleton className="h-6 w-40" />
          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="space-y-2">
                <Skeleton className="h-3 w-24" />
                <Skeleton className="h-10 w-full rounded-lg" />
              </div>
            ))}
          </div>
          <Skeleton className="mt-6 h-24 w-full rounded-xl" />
          <Skeleton className="mt-6 h-10 w-32 rounded-lg" />
        </div>
        <div className="rounded-xl bg-card p-6 ring-1 ring-foreground/10">
          <SkeletonCircle className="mx-auto size-24" />
          <Skeleton className="mx-auto mt-4 h-5 w-32" />
          <Skeleton className="mx-auto mt-2 h-4 w-24" />
          <SkeletonText lines={3} className="mt-6" />
        </div>
      </div>
    </div>
  );
}

export function MessagesSkeleton() {
  return (
    <div
      className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-8"
      aria-busy="true"
      aria-label="Loading messages"
    >
      <Skeleton className="h-8 w-40" />
      <div className="mt-6 grid gap-4 lg:grid-cols-[320px_1fr]">
        <div className="space-y-2">
          {Array.from({ length: 6 }).map((_, index) => (
            <div
              key={index}
              className="flex items-center gap-3 rounded-xl bg-card p-3 ring-1 ring-foreground/10"
            >
              <SkeletonCircle className="size-10" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="h-3 w-full" />
              </div>
            </div>
          ))}
        </div>
        <div className="rounded-xl bg-card p-5 ring-1 ring-foreground/10">
          <Skeleton className="h-5 w-40" />
          <div className="mt-6 space-y-4">
            {[0, 1, 2, 3, 4].map((item) => (
              <Skeleton
                key={item}
                className={cn(
                  'h-12',
                  item % 2 === 0 ? 'w-2/3' : 'ml-auto w-1/2',
                  'rounded-2xl',
                )}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function NotificationsSkeleton() {
  return (
    <div
      className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-8"
      aria-busy="true"
      aria-label="Loading notifications"
    >
      <Skeleton className="h-8 w-48" />
      <div className="mt-6 space-y-3">
        {Array.from({ length: 6 }).map((_, index) => (
          <div
            key={index}
            className="flex items-start gap-3 rounded-xl bg-card p-4 ring-1 ring-foreground/10"
          >
            <SkeletonCircle className="size-10 shrink-0" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-3 w-full" />
              <Skeleton className="h-3 w-1/3" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function QuoteSkeleton() {
  return (
    <div
      className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-8"
      aria-busy="true"
      aria-label="Loading quotes"
    >
      <Skeleton className="h-8 w-44" />
      <Skeleton className="mt-2 h-4 w-80 max-w-full" />
      <div className="mt-6 space-y-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="rounded-xl bg-card p-5 ring-1 ring-foreground/10"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1 space-y-3">
                <Skeleton className="h-5 w-1/2" />
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-4 w-1/3" />
              </div>
              <Skeleton className="h-12 w-24 rounded-xl" />
            </div>
            <div className="mt-4 flex gap-2">
              <Skeleton className="h-8 w-28 rounded-lg" />
              <Skeleton className="h-8 w-28 rounded-lg" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function TrackingSkeleton() {
  return (
    <div
      className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-8"
      aria-busy="true"
      aria-label="Loading tracking details"
    >
      <Skeleton className="h-8 w-52" />
      <Skeleton className="mt-2 h-4 w-72 max-w-full" />
      <Skeleton className="mt-6 h-80 w-full rounded-2xl" />
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl bg-card p-5 ring-1 ring-foreground/10">
          <Skeleton className="h-5 w-32" />
          <SkeletonText lines={3} className="mt-4" />
        </div>
        <div className="rounded-xl bg-card p-5 ring-1 ring-foreground/10">
          <Skeleton className="h-5 w-32" />
          <SkeletonText lines={3} className="mt-4" />
        </div>
      </div>
    </div>
  );
}

/** Generic route-level fallback used by app/loading.tsx. */
export function PageSkeleton() {
  return (
    <div
      className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-8"
      aria-busy="true"
      aria-label="Loading page"
    >
      <div className="max-w-3xl space-y-3">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-10 w-80 max-w-full" />
        <Skeleton className="h-5 w-full max-w-xl" />
      </div>
      <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, index) => (
          <div
            key={index}
            className="rounded-xl bg-card p-5 ring-1 ring-foreground/10"
          >
            <SkeletonCircle />
            <Skeleton className="mt-4 h-5 w-2/3" />
            <SkeletonText lines={2} className="mt-3" />
          </div>
        ))}
      </div>
    </div>
  );
}
