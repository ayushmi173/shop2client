'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import {
  Star,
  MapPin,
  BadgeCheck,
  Clock,
  Phone,
  Heart,
  Share2,
  Calendar,
  Briefcase,
  DollarSign,
  ChevronLeft,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { api } from '@/lib/api';
import { cn, formatRating, formatPrice, getInitials } from '@/lib/utils';
import type { WorkerDetail } from '@/types';

const dayOrder = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'];
const dayLabels: Record<string, string> = {
  MONDAY: 'Mon',
  TUESDAY: 'Tue',
  WEDNESDAY: 'Wed',
  THURSDAY: 'Thu',
  FRIDAY: 'Fri',
  SATURDAY: 'Sat',
  SUNDAY: 'Sun',
};

export default function WorkerDetailPage() {
  const { id } = useParams();

  const { data, isLoading, error } = useQuery({
    queryKey: ['worker', id],
    queryFn: async () => {
      const response = await api.get<WorkerDetail>(`/api/v1/workers/${id}`);
      return response.data;
    },
    enabled: !!id,
  });

  const [reviewSort, setReviewSort] = useState<'recent' | 'highest' | 'lowest'>('recent');
  const [reviewLimit, setReviewLimit] = useState(5);

  const { data: reviewsResponse } = useQuery({
    queryKey: ['worker-reviews', id, reviewSort, reviewLimit],
    queryFn: async () =>
      api.get<any>(`/api/v1/reviews/worker/${id}?page=1&limit=${reviewLimit}&sort=${reviewSort}`),
    enabled: !!id,
  });

  if (isLoading) {
    return (
      <div className="container py-8">
        <div className="animate-pulse space-y-6">
          <div className="h-8 bg-muted rounded w-1/4" />
          <div className="grid lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-4">
              <div className="h-64 bg-muted rounded" />
              <div className="h-32 bg-muted rounded" />
            </div>
            <div className="h-96 bg-muted rounded" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="container py-8">
        <Card>
          <CardContent className="p-8 text-center">
            <p className="text-muted-foreground mb-4">Failed to load worker profile.</p>
            <Link href="/workers">
              <Button>Back to Workers</Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  const worker = data;
  const primaryProfession = worker.professions.find((p) => p.isPrimary) || worker.professions[0];

  const reviews: any[] = (reviewsResponse as any)?.data || [];
  const reviewSummary = (reviewsResponse as any)?.summary || {
    averageRating: worker.averageRating,
    totalReviews: worker.totalReviews,
    distribution: {} as Record<string, number>,
  };
  const reviewMeta = (reviewsResponse as any)?.meta;

  return (
    <div className="container py-8">
      {/* Back Link */}
      <Link
        href="/workers"
        className="inline-flex items-center text-sm text-muted-foreground hover:text-primary mb-6"
      >
        <ChevronLeft className="w-4 h-4 mr-1" />
        Back to Workers
      </Link>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Main Content */}
        <div className="lg:col-span-2 space-y-6">
          {/* Profile Header */}
          <Card>
            <CardContent className="p-6">
              <div className="flex flex-col sm:flex-row gap-6">
                {/* Avatar */}
                <div className="flex-shrink-0">
                  {worker.user.avatarUrl ? (
                    <img
                      src={worker.user.avatarUrl}
                      alt={worker.user.firstName}
                      className="w-24 h-24 rounded-full object-cover"
                    />
                  ) : (
                    <div className="w-24 h-24 rounded-full bg-primary/10 flex items-center justify-center text-primary text-2xl font-semibold">
                      {getInitials(worker.user.firstName, worker.user.lastName)}
                    </div>
                  )}
                </div>

                {/* Info */}
                <div className="flex-1">
                  <div className="flex items-start justify-between">
                    <div>
                      <h1 className="text-2xl font-bold flex items-center gap-2">
                        {worker.user.firstName} {worker.user.lastName}
                        {worker.verificationStatus === 'VERIFIED' && (
                          <BadgeCheck className="w-6 h-6 text-blue-500" />
                        )}
                      </h1>
                      <p className="text-lg text-muted-foreground">
                        {primaryProfession?.name}
                      </p>
                    </div>

                    {/* Rating */}
                    <div className="flex items-center gap-1 bg-yellow-50 px-3 py-2 rounded-lg">
                      <Star className="w-5 h-5 fill-yellow-400 text-yellow-400" />
                      <span className="font-bold text-lg">
                        {formatRating(worker.averageRating)}
                      </span>
                      <span className="text-sm text-muted-foreground">
                        ({worker.totalReviews} reviews)
                      </span>
                    </div>
                  </div>

                  {/* Tags */}
                  <div className="flex flex-wrap gap-2 mt-4">
                    {worker.tags.map((tag) => (
                      <Badge key={tag} variant="secondary">
                        {tag}
                      </Badge>
                    ))}
                    {worker.emergencyAvailable && (
                      <Badge variant="destructive">Emergency Ready</Badge>
                    )}
                  </div>

                  {/* Stats */}
                  <div className="grid grid-cols-3 gap-4 mt-6">
                    <div className="text-center p-3 bg-muted rounded-lg">
                      <div className="text-2xl font-bold">{worker.completedJobs}</div>
                      <div className="text-xs text-muted-foreground">Jobs Completed</div>
                    </div>
                    <div className="text-center p-3 bg-muted rounded-lg">
                      <div className="text-2xl font-bold">{worker.experience || 0}+</div>
                      <div className="text-xs text-muted-foreground">Years Experience</div>
                    </div>
                    <div className="text-center p-3 bg-muted rounded-lg">
                      <div className="text-2xl font-bold">{formatRating(worker.trustScore)}</div>
                      <div className="text-xs text-muted-foreground">Trust Score</div>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* About */}
          {worker.bio && (
            <Card>
              <CardHeader>
                <CardTitle>About</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground">{worker.bio}</p>
              </CardContent>
            </Card>
          )}

          {/* Services */}
          <Card>
            <CardHeader>
              <CardTitle>Services Offered</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-2">
                {worker.professions.map((p) => (
                  <Badge
                    key={p.id}
                    variant={p.isPrimary ? 'default' : 'outline'}
                    className="text-sm py-1.5 px-3"
                  >
                    {p.name}
                    {p.isPrimary && ' (Primary)'}
                  </Badge>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Availability */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0">
              <CardTitle>Availability</CardTitle>
              <div className="flex items-center gap-2">
                <Badge variant={worker.isAvailable ? 'success' : 'secondary'}>
                  <Clock className="w-3 h-3 mr-1" />
                  {worker.isAvailable ? 'Available now' : 'Not accepting requests'}
                </Badge>
                {worker.emergencyAvailable && (
                  <Badge variant="destructive">Emergency Ready</Badge>
                )}
              </div>
            </CardHeader>
            <CardContent>
              {worker.availabilitySlots.length > 0 ? (
                <div className="grid grid-cols-7 gap-2">
                  {dayOrder.map((day) => {
                    const slot = worker.availabilitySlots.find(
                      (s) => s.dayOfWeek === day && s.isActive,
                    );
                    return slot ? (
                      <Link
                        key={day}
                        href={`/requests/new?worker=${worker.id}`}
                        className="block text-center p-3 rounded-lg bg-green-50 border border-green-200 hover:bg-green-100 transition-colors cursor-pointer"
                      >
                        <div className="font-medium text-sm">{dayLabels[day]}</div>
                        <div className="text-xs text-green-700 mt-1">
                          {slot.startTime}-{slot.endTime}
                        </div>
                      </Link>
                    ) : (
                      <div
                        key={day}
                        className="text-center p-3 rounded-lg bg-muted text-slate-400"
                      >
                        <div className="font-medium text-sm">{dayLabels[day]}</div>
                        <div className="text-xs mt-1">Off</div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-muted-foreground">No availability information</p>
              )}
            </CardContent>
          </Card>

          {/* Reviews */}
          <Card>
            <CardHeader>
              <CardTitle>
                Reviews{' '}
                {reviewSummary.totalReviews > 0 && `(${reviewSummary.totalReviews})`}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Summary + distribution */}
              <div className="flex flex-col sm:flex-row gap-6">
                <div className="text-center sm:text-left">
                  <p className="text-4xl font-bold">{formatRating(reviewSummary.averageRating)}</p>
                  <div className="flex items-center justify-center sm:justify-start gap-0.5 mt-1">
                    {[...Array(5)].map((_, i) => (
                      <Star
                        key={i}
                        className={cn(
                          'w-4 h-4',
                          i < Math.round(reviewSummary.averageRating)
                            ? 'fill-yellow-400 text-yellow-400'
                            : 'text-muted',
                        )}
                      />
                    ))}
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    {reviewSummary.totalReviews} review
                    {reviewSummary.totalReviews !== 1 ? 's' : ''}
                  </p>
                </div>

                <div className="flex-1 space-y-1">
                  {[5, 4, 3, 2, 1].map((stars) => {
                    const count = reviewSummary.distribution?.[String(stars)] || 0;
                    const percent =
                      reviewSummary.totalReviews > 0
                        ? Math.round((count / reviewSummary.totalReviews) * 100)
                        : 0;
                    return (
                      <div key={stars} className="flex items-center gap-2 text-xs">
                        <span className="w-3 text-muted-foreground">{stars}</span>
                        <Star className="w-3 h-3 fill-yellow-400 text-yellow-400" />
                        <div className="flex-1 h-2 bg-muted rounded overflow-hidden">
                          <div className="h-full bg-yellow-400" style={{ width: `${percent}%` }} />
                        </div>
                        <span className="w-6 text-right text-muted-foreground">{count}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Sort */}
              {reviewSummary.totalReviews > 0 && (
                <div className="flex gap-2">
                  {(['recent', 'highest', 'lowest'] as const).map((option) => (
                    <Button
                      key={option}
                      type="button"
                      size="sm"
                      variant={reviewSort === option ? 'default' : 'outline'}
                      onClick={() => setReviewSort(option)}
                    >
                      {option === 'recent' ? 'Most recent' : option === 'highest' ? 'Highest' : 'Lowest'}
                    </Button>
                  ))}
                </div>
              )}

              {/* List */}
              {reviews.length > 0 ? (
                <div className="space-y-4">
                  {reviews.map((review) => (
                    <div key={review.id} className="border-b pb-4 last:border-0 last:pb-0">
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-medium">{review.authorName}</span>
                        <div className="flex items-center gap-1">
                          {[...Array(5)].map((_, i) => (
                            <Star
                              key={i}
                              className={cn(
                                'w-4 h-4',
                                i < review.rating
                                  ? 'fill-yellow-400 text-yellow-400'
                                  : 'text-muted',
                              )}
                            />
                          ))}
                        </div>
                      </div>
                      <p className="text-xs text-muted-foreground mb-2">
                        {review.professionName && `${review.professionName} · `}
                        {new Date(review.createdAt).toLocaleDateString()}
                      </p>
                      {review.title && <p className="font-medium text-sm">{review.title}</p>}
                      {review.comment && (
                        <p className="text-muted-foreground text-sm mt-1">{review.comment}</p>
                      )}
                      {review.workerResponse && (
                        <div className="mt-3 pl-3 border-l-2 border-primary/30">
                          <p className="text-xs font-medium text-muted-foreground">Response from the worker</p>
                          <p className="text-sm mt-1">{review.workerResponse}</p>
                        </div>
                      )}
                    </div>
                  ))}

                  {reviewMeta?.hasNextPage && (
                    <Button
                      variant="outline"
                      className="w-full"
                      onClick={() => setReviewLimit((limit) => limit + 5)}
                    >
                      Show more reviews
                    </Button>
                  )}
                </div>
              ) : (
                <p className="text-muted-foreground">No reviews yet</p>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Sidebar */}
        <div className="space-y-4">
          {/* Contact Card */}
          <Card className="sticky top-24">
            <CardContent className="p-6">
              <div className="space-y-4">
                {/* Price */}
                {worker.hourlyRate && (
                  <div className="text-center p-4 bg-muted rounded-lg">
                    <div className="text-3xl font-bold text-primary">
                      {formatPrice(worker.hourlyRate)}
                    </div>
                    <div className="text-sm text-muted-foreground">per hour</div>
                    {worker.minimumCharge && (
                      <div className="text-xs text-muted-foreground mt-1">
                        Min. charge: {formatPrice(worker.minimumCharge)}
                      </div>
                    )}
                  </div>
                )}

                {/* Location */}
                {worker.location && (
                  <div className="flex items-center gap-2 text-sm">
                    <MapPin className="w-4 h-4 text-muted-foreground" />
                    <span>
                      {worker.location.city}, {worker.location.state}
                    </span>
                  </div>
                )}

                {/* Service Radius */}
                <div className="flex items-center gap-2 text-sm">
                  <Briefcase className="w-4 h-4 text-muted-foreground" />
                  <span>Services within {worker.serviceRadius} km</span>
                </div>

                {/* Actions */}
                <div className="space-y-2 pt-4">
                  <a href={`tel:${worker.user.phone}`} className="block">
                    <Button className="w-full" size="lg">
                      <Phone className="w-4 h-4 mr-2" />
                      Contact Now ({worker.user.phone})
                    </Button>
                  </a>
                  <Link href={`/requests/new?worker=${worker.id}`}>
                    <Button variant="outline" className="w-full" size="lg">
                      <Calendar className="w-4 h-4 mr-2" />
                      Book Service
                    </Button>
                  </Link>
                  <div className="flex gap-2">
                    <Button variant="ghost" size="icon" className="flex-1">
                      <Heart className="w-5 h-5" />
                    </Button>
                    <Button variant="ghost" size="icon" className="flex-1">
                      <Share2 className="w-5 h-5" />
                    </Button>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
