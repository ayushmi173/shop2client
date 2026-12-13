import { LeaderboardSkeleton } from '@/components/ui/skeletons';

export default function Loading() {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-8">
      <div className="mb-8 space-y-3">
        <div className="h-8 w-56 animate-shimmer rounded-md bg-muted" />
        <div className="h-4 w-80 max-w-full animate-shimmer rounded-md bg-muted" />
      </div>
      <LeaderboardSkeleton />
    </main>
  );
}
