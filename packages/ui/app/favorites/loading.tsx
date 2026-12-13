import { WorkerListSkeleton } from '@/components/ui/skeletons';

export default function Loading() {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-8">
      <div className="mb-6 space-y-3">
        <div className="h-8 w-48 animate-shimmer rounded-md bg-muted" />
        <div className="h-4 w-72 max-w-full animate-shimmer rounded-md bg-muted" />
      </div>
      <WorkerListSkeleton count={4} gridClassName="grid gap-5 sm:grid-cols-2" />
    </main>
  );
}
