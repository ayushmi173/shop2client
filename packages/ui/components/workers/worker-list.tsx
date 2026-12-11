'use client';

import { useEffect, useRef } from 'react';
import { SearchX } from 'lucide-react';
import { Button, Card, CardContent } from '@/components/design/ui';
import { WorkerCard } from './worker-card';
import type { WorkerListItem } from '@/types';

export interface WorkerListProps {
  workers: WorkerListItem[];
  selectedWorkerId?: string | null;
  onSelectWorker?: (workerId: string) => void;
  isLoading?: boolean;
  emptyMessage?: string;
  onClearFilters?: () => void;
  onContact?: (worker: WorkerListItem) => void;
  className?: string;
}

function WorkerCardSkeleton() {
  return (
    <Card>
      <CardContent className="flex h-full flex-col gap-3">
        <div className="flex items-start gap-3">
          <div className="size-12 shrink-0 animate-pulse rounded-full bg-muted" />
          <div className="flex-1 space-y-2 pt-1">
            <div className="h-4 w-2/3 animate-pulse rounded bg-muted" />
            <div className="h-3 w-1/2 animate-pulse rounded bg-muted" />
            <div className="h-3 w-1/3 animate-pulse rounded bg-muted" />
          </div>
        </div>
        <div className="flex gap-2">
          <div className="h-5 w-20 animate-pulse rounded-full bg-muted" />
          <div className="h-5 w-24 animate-pulse rounded-full bg-muted" />
        </div>
        <div className="space-y-2">
          <div className="h-3 w-full animate-pulse rounded bg-muted" />
          <div className="h-3 w-4/5 animate-pulse rounded bg-muted" />
        </div>
        <div className="mt-auto flex items-center justify-between border-t border-border pt-3">
          <div className="h-5 w-20 animate-pulse rounded bg-muted" />
          <div className="h-7 w-24 animate-pulse rounded-lg bg-muted" />
        </div>
      </CardContent>
    </Card>
  );
}

export function WorkerList({
  workers,
  selectedWorkerId,
  onSelectWorker,
  isLoading,
  emptyMessage = 'Try adjusting your filters or searching in a different area.',
  onClearFilters,
  onContact,
  className,
}: WorkerListProps) {
  const selectedRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (selectedWorkerId && selectedRef.current) {
      selectedRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
      });
    }
  }, [selectedWorkerId]);

  if (isLoading) {
    return (
      <div className={className} aria-busy="true" aria-label="Loading workers">
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {[...Array(6)].map((_, i) => (
            <WorkerCardSkeleton key={i} />
          ))}
        </div>
      </div>
    );
  }

  if (workers.length === 0) {
    return (
      <div className={className} role="status" aria-label="No results">
        <div className="mx-auto flex max-w-md flex-col items-center rounded-xl border border-dashed border-border bg-card px-6 py-14 text-center">
          <span className="flex size-12 items-center justify-center rounded-full bg-muted">
            <SearchX className="size-5 text-muted-foreground" />
          </span>
          <h3 className="mt-4 text-lg font-semibold">No workers found</h3>
          <p className="mt-1.5 max-w-sm text-sm leading-6 text-muted-foreground">
            {emptyMessage}
          </p>
          {onClearFilters && (
            <Button variant="outline" className="mt-5" onClick={onClearFilters}>
              Clear all filters
            </Button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={className} role="list">
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {workers.map((worker) => (
          <div
            key={worker.id}
            ref={selectedWorkerId === worker.id ? selectedRef : null}
            role="listitem"
            className="h-full"
          >
            <WorkerCard
              worker={worker}
              isSelected={selectedWorkerId === worker.id}
              onSelect={
                onSelectWorker ? () => onSelectWorker(worker.id) : undefined
              }
              onContact={onContact ? () => onContact(worker) : undefined}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
