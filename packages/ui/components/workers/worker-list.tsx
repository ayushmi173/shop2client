'use client';

import { useEffect, useRef } from 'react';
import { SearchX } from 'lucide-react';
import { Button } from '@/components/ui/button';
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
    <div className="flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-5">
      <div className="flex items-start gap-3.5">
        <div className="h-14 w-14 shrink-0 animate-pulse rounded-full bg-slate-100" />
        <div className="flex-1 space-y-2 pt-1">
          <div className="h-4 w-2/3 animate-pulse rounded bg-slate-100" />
          <div className="h-3 w-1/2 animate-pulse rounded bg-slate-100" />
          <div className="h-3 w-1/3 animate-pulse rounded bg-slate-100" />
        </div>
      </div>
      <div className="mt-4 flex gap-2">
        <div className="h-5 w-20 animate-pulse rounded-full bg-slate-100" />
        <div className="h-5 w-24 animate-pulse rounded-full bg-slate-100" />
      </div>
      <div className="mt-4 space-y-2">
        <div className="h-3 w-full animate-pulse rounded bg-slate-100" />
        <div className="h-3 w-4/5 animate-pulse rounded bg-slate-100" />
      </div>
      <div className="mt-auto flex items-center justify-between border-t border-slate-100 pt-4">
        <div className="h-5 w-20 animate-pulse rounded bg-slate-100" />
        <div className="h-9 w-28 animate-pulse rounded-xl bg-slate-100" />
      </div>
    </div>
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
      selectedRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [selectedWorkerId]);

  if (isLoading) {
    return (
      <div className={className} aria-busy="true" aria-label="Loading workers">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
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
        <div className="mx-auto max-w-md rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100">
            <SearchX className="h-6 w-6 text-slate-500" />
          </div>
          <h3 className="mt-4 text-lg font-semibold text-slate-900">
            No workers found
          </h3>
          <p className="mx-auto mt-1.5 max-w-sm text-sm leading-6 text-slate-600">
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
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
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
