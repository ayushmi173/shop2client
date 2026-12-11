'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  Loader2,
  Star,
  ThumbsUp,
} from 'lucide-react';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardContent,
} from '@/components/design/ui';
import { api } from '@/lib/api';
import type { Review, WorkerDetail } from '@/types';

const PAGE_SIZE = 10;

const dateFormat = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

interface ReviewPage {
  reviews: Review[];
  total: number;
  hasNextPage: boolean;
  summary: {
    averageRating: number;
    totalReviews: number;
    distribution: Record<'1' | '2' | '3' | '4' | '5', number>;
  } | null;
}

function initials(name: string) {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

function Stars({
  rating,
  className = 'size-4',
}: {
  rating: number;
  className?: string;
}) {
  return (
    <div
      aria-label={`${rating} out of 5 stars`}
      className="flex items-center gap-1"
    >
      {[1, 2, 3, 4, 5].map((value) => (
        <Star
          key={value}
          className={
            value <= Math.round(rating)
              ? `${className} fill-chart-3 text-chart-3`
              : `${className} text-muted-foreground/40`
          }
        />
      ))}
    </div>
  );
}

export default function WorkerReviewsPage() {
  const params = useParams<{ id: string }>();
  const workerId = params.id;
  const [tab, setTab] = useState<'all' | 'photos'>('all');
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [helpful, setHelpful] = useState<Record<string, number>>({});
  const [helpfulError, setHelpfulError] = useState('');

  const workerQuery = useQuery({
    queryKey: ['worker', workerId],
    queryFn: async () => {
      const response = await api.get<WorkerDetail>(
        `/api/v1/workers/${workerId}`,
      );
      return response.data;
    },
  });

  const reviewsQuery = useQuery({
    queryKey: ['worker-reviews', workerId, limit],
    queryFn: async () => {
      const response = await api.get<Review[]>(
        `/api/v1/reviews/worker/${workerId}?page=1&limit=${limit}&sort=recent`,
      );
      const payload = response as unknown as {
        data?: Review[];
        meta?: { totalItems?: number; hasNextPage?: boolean };
        summary?: ReviewPage['summary'];
      };
      return {
        reviews: payload.data ?? [],
        total: payload.meta?.totalItems ?? payload.data?.length ?? 0,
        hasNextPage: payload.meta?.hasNextPage ?? false,
        summary: payload.summary ?? null,
      } satisfies ReviewPage;
    },
  });

  const helpfulMutation = useMutation({
    mutationFn: async (reviewId: string) => {
      await api.post(`/api/v1/reviews/${reviewId}/helpful`, {});
      return reviewId;
    },
    onSuccess: (reviewId) => {
      setHelpfulError('');
      setHelpful((current) => ({
        ...current,
        [reviewId]: (current[reviewId] ?? 0) + 1,
      }));
    },
    onError: () => {
      setHelpfulError('Sign in to mark a review as helpful.');
    },
  });

  const worker = workerQuery.data;
  const reviews = reviewsQuery.data?.reviews ?? [];
  const summary = reviewsQuery.data?.summary ?? null;
  const total = summary?.totalReviews ?? reviewsQuery.data?.total ?? 0;
  const primary =
    worker?.professions?.find((profession) => profession.isPrimary) ??
    worker?.professions?.[0];
  const name = worker
    ? `${worker.user.firstName} ${worker.user.lastName ?? ''}`.trim()
    : 'Reviews';
  const firstName = worker?.user.firstName ?? 'worker';

  return (
    <main className="mx-auto w-full max-w-3xl px-4 pb-10 pt-3 sm:px-8 sm:py-10">
      <div className="mb-6 hidden lg:block">
        <nav
          aria-label="Breadcrumb"
          className="flex flex-wrap items-center gap-1 text-sm text-muted-foreground"
        >
          <Link href="/workers" className="hover:text-primary">
            Discover
          </Link>
          <ChevronRight className="size-3.5" />
          <Link href={`/worker/${workerId}`} className="hover:text-primary">
            {name}
          </Link>
          <ChevronRight className="size-3.5" />
          <span className="text-foreground">Reviews</span>
        </nav>
        <h1 className="mt-3 text-2xl font-semibold tracking-tight">Reviews</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {total} {total === 1 ? 'review' : 'reviews'} from customers who booked{' '}
          {firstName}.
        </p>
      </div>

      <header className="relative mb-4 flex h-12 items-center justify-between border-b border-border lg:hidden">
        <Link
          href={`/worker/${workerId}`}
          className="flex h-11 items-center gap-1 text-primary"
        >
          <ChevronLeft className="size-5" />
          <span className="text-sm">{firstName}</span>
        </Link>
        <h1 className="absolute left-1/2 -translate-x-1/2 text-base font-semibold">
          Reviews
        </h1>
        <span aria-hidden="true" className="w-16" />
      </header>

      <div className="flex flex-col gap-5">
        <Card className="rounded-xl p-0">
          <CardContent className="flex items-center gap-3 p-3">
            <div className="size-12 shrink-0 overflow-hidden rounded-full bg-muted">
              {worker?.user.avatarUrl ? (
                <img
                  src={worker.user.avatarUrl}
                  alt={name}
                  className="size-full object-cover"
                />
              ) : (
                <div className="flex size-full items-center justify-center font-semibold text-muted-foreground">
                  {initials(name)}
                </div>
              )}
            </div>
            <div className="flex min-w-0 flex-col gap-0.5">
              <span className="truncate font-semibold">{name}</span>
              <span className="text-sm text-muted-foreground">
                {worker?.verificationStatus === 'VERIFIED' ? 'Verified ' : ''}
                {primary?.name ?? 'Local professional'}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-xl p-0">
          <CardContent className="flex flex-col gap-5 p-5">
            <div className="flex items-center gap-3">
              <Star className="size-7 fill-chart-3 text-chart-3" />
              <span className="text-4xl font-semibold tracking-tight">
                {summary?.averageRating
                  ? summary.averageRating.toFixed(1)
                  : 'New'}
              </span>
              <span className="text-sm text-muted-foreground">
                Based on {total} {total === 1 ? 'review' : 'reviews'}
              </span>
            </div>

            <div className="flex flex-col gap-3">
              {([5, 4, 3, 2, 1] as const).map((value) => {
                const count =
                  summary?.distribution?.[
                    String(value) as '1' | '2' | '3' | '4' | '5'
                  ] ?? 0;
                const percent =
                  total > 0 ? Math.round((count / total) * 100) : 0;
                return (
                  <div key={value} className="flex items-center gap-3">
                    <span className="w-14 shrink-0 text-sm">
                      {value} {value === 1 ? 'star' : 'stars'}
                    </span>
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-primary"
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                    <span className="w-16 shrink-0 text-right text-sm text-muted-foreground">
                      {count} ({percent}%)
                    </span>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        <div className="grid grid-cols-2 rounded-lg bg-muted p-1 sm:max-w-sm">
          {(
            [
              { value: 'all', label: 'All reviews' },
              { value: 'photos', label: 'With photos' },
            ] as const
          ).map((item) => (
            <button
              key={item.value}
              type="button"
              onClick={() => setTab(item.value)}
              aria-pressed={tab === item.value}
              className={`h-10 rounded-md text-sm font-medium transition-colors ${
                tab === item.value
                  ? 'bg-background text-foreground shadow-sm'
                  : 'text-muted-foreground'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {tab === 'photos' ? (
          <Card className="rounded-xl border-dashed">
            <CardContent className="flex flex-col items-center gap-2 p-8 text-center">
              <span className="flex size-10 items-center justify-center rounded-lg bg-muted">
                <ImageIcon className="size-5 text-muted-foreground" />
              </span>
              <p className="font-semibold">No photo reviews yet</p>
              <p className="text-sm text-muted-foreground">
                Customers can review {firstName}, but review photos are not
                collected yet.
              </p>
            </CardContent>
          </Card>
        ) : (
          <>
            <h2 className="pt-1 text-lg font-semibold">Recent reviews</h2>

            {reviewsQuery.isLoading && (
              <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin" /> Loading reviews…
              </div>
            )}

            {!reviewsQuery.isLoading && reviews.length === 0 && (
              <Card className="rounded-xl">
                <CardContent className="flex flex-col gap-1 p-6 text-center">
                  <p className="font-semibold">No reviews yet</p>
                  <p className="text-sm text-muted-foreground">
                    Reviews appear here after a completed booking.
                  </p>
                </CardContent>
              </Card>
            )}

            {reviews.map((review) => {
              const extra = helpful[review.id] ?? 0;
              const pending =
                helpfulMutation.isPending &&
                helpfulMutation.variables === review.id;
              return (
                <Card key={review.id} className="rounded-xl p-0">
                  <CardContent className="flex flex-col gap-4 p-4 sm:p-5">
                    <div className="flex items-center gap-3">
                      <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-semibold text-muted-foreground">
                        {initials(review.authorName)}
                      </div>
                      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <span className="truncate font-medium">
                          {review.authorName}
                        </span>
                        <span className="text-sm text-muted-foreground">
                          {review.createdAt
                            ? dateFormat.format(new Date(review.createdAt))
                            : ''}
                        </span>
                      </div>
                      <Badge
                        variant="secondary"
                        className="shrink-0 px-2 py-1 text-xs font-medium"
                      >
                        Verified booking
                      </Badge>
                    </div>

                    <Stars rating={review.rating} />

                    {review.comment && (
                      <p className="text-sm leading-6">{review.comment}</p>
                    )}

                    {review.workerResponse && (
                      <div className="rounded-lg bg-muted p-3 text-sm">
                        <p className="mb-1 font-medium">
                          Reply from {firstName}
                        </p>
                        <p className="text-muted-foreground">
                          {review.workerResponse}
                        </p>
                      </div>
                    )}

                    <div className="flex justify-end">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-10 gap-2"
                        onClick={() => helpfulMutation.mutate(review.id)}
                        disabled={pending || Boolean(helpful[review.id])}
                      >
                        {pending ? (
                          <Loader2 className="size-4 animate-spin" />
                        ) : (
                          <ThumbsUp className="size-4" />
                        )}
                        Helpful {review.helpfulCount + extra}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}

            {helpfulError && (
              <Alert variant="destructive">{helpfulError}</Alert>
            )}

            {reviewsQuery.data?.hasNextPage && (
              <Button
                variant="outline"
                className="h-11 w-full"
                onClick={() => setLimit((value) => value + PAGE_SIZE)}
                disabled={reviewsQuery.isFetching}
              >
                {reviewsQuery.isFetching ? 'Loading…' : 'Load more reviews'}
              </Button>
            )}
          </>
        )}

        <div className="flex gap-3">
          <Link href={`/worker/${workerId}`} className="flex-1">
            <Button variant="secondary" className="h-11 w-full">
              View profile
            </Button>
          </Link>
          <Link href={`/requests/new?worker=${workerId}`} className="flex-1">
            <Button className="h-11 w-full">Book a visit</Button>
          </Link>
        </div>
      </div>
    </main>
  );
}
