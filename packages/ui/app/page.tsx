'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  BadgeIndianRupee,
  ArrowUpRight,
  CheckCircle2,
  LockKeyhole,
  MapPin,
  Search,
  ShieldCheck,
  Star,
  Wrench,
  Zap,
  Sparkles,
  Paintbrush,
  Hammer,
  Loader2,
} from 'lucide-react';
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/design/ui';
import { api } from '@/lib/api';
import { useAuthStore } from '@/stores/auth';
import type { WorkerDetail, WorkerListItem } from '@/types';

const popularServices = [
  {
    problem: 'Leaking tap?',
    mobileLabel: 'Leaking tap',
    service: 'Plumbing',
    search: 'Plumber',
    icon: Wrench,
  },
  {
    problem: 'Power issue?',
    mobileLabel: 'Power issue',
    service: 'Electrical',
    search: 'Electrician',
    icon: Zap,
  },
  {
    problem: 'Need a deep clean?',
    mobileLabel: 'Deep clean',
    service: 'Home cleaning',
    search: 'Cleaning',
    icon: Sparkles,
  },
  {
    problem: 'Walls need a refresh?',
    mobileLabel: 'Painting',
    service: 'Painting',
    search: 'Painter',
    icon: Paintbrush,
  },
  {
    problem: 'Furniture needs fixing?',
    mobileLabel: 'Furniture fix',
    service: 'Carpentry',
    search: 'Carpenter',
    icon: Hammer,
  },
];

interface HomeTestimonial {
  id: string;
  rating: number;
  comment: string;
  authorName: string;
  professionName: string;
}

const cards = [
  {
    title: 'How it works',
    description:
      'Find trusted help, connect directly, and book with confidence.',
    href: '/how-it-works',
    cta: 'See how it works',
  },
  {
    title: 'Become a pro',
    description:
      'Grow your local business by connecting with nearby customers.',
    href: '/become-a-pro',
    cta: 'Get started',
  },
  {
    title: 'Support',
    description: 'Get help with bookings and using MistriPe.',
    href: '/support',
    cta: 'Get support',
  },
];

const howItWorksSteps = [
  ['Choose a service', 'Tell us what you need and where you need it.'],
  ['Compare local pros', 'Review profiles, experience, and customer feedback.'],
  [
    'Connect with confidence',
    'Discuss the job directly and agree on the details.',
  ],
];

const trustPoints = [
  {
    title: 'Verified professionals',
    description: 'Every pro is checked before joining.',
    icon: ShieldCheck,
  },
  {
    title: 'Upfront pricing',
    description: 'Know the cost before work begins.',
    icon: BadgeIndianRupee,
  },
  {
    title: 'Your number stays private',
    description: 'Share your contact only when you choose.',
    icon: LockKeyhole,
  },
];

export default function HomePage() {
  const router = useRouter();
  const { user, isAuthenticated, hydrated } = useAuthStore();
  const isAdmin = user?.role === 'ADMIN';
  // Auth CTAs render only after the persisted session has rehydrated, so a
  // logged-in user never sees a flash of "Create an account" / "Sign in".
  // Not rendering (vs. CSS visibility) also frees the layout space — the
  // `hidden` (display:none) effect without leaving dead DOM behind.
  const showAuthCtas = hydrated && !isAuthenticated;

  useEffect(() => {
    if (hydrated && isAuthenticated && isAdmin) router.replace('/admin');
  }, [hydrated, isAuthenticated, isAdmin, router]);

  const { data: testimonials = [] } = useQuery({
    queryKey: ['home-testimonials'],
    enabled: !isAdmin,
    queryFn: async () => {
      const response = await api.get<HomeTestimonial[]>(
        '/api/v1/reviews/featured',
      );
      return response.data ?? [];
    },
    staleTime: 5 * 60 * 1000,
  });

  if (hydrated && isAuthenticated && isAdmin) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" />
        Opening admin console…
      </div>
    );
  }

  const searchForm = (compact = false) => (
    <form
      action="/workers"
      method="get"
      className={`grid gap-1.5 rounded-2xl border border-border bg-card p-2 shadow-sm ${
        compact
          ? 'grid-cols-[minmax(0,1fr)_auto] sm:grid-cols-[minmax(0,1fr)_auto]'
          : 'w-full max-w-2xl sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]'
      }`}
    >
      <label
        className={`flex min-w-0 items-center gap-2 rounded-xl px-3 py-2 focus-within:bg-muted ${
          compact ? 'col-span-2' : ''
        }`}
      >
        <Search className="size-4 shrink-0 text-primary" aria-hidden="true" />
        <input
          type="search"
          name="search"
          placeholder="Service, e.g. plumber"
          aria-label="Service"
          className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
        />
      </label>
      <label
        className={`flex min-w-0 items-center gap-2 rounded-xl px-3 py-2 focus-within:bg-muted ${
          compact ? 'col-span-1' : ''
        }`}
      >
        <MapPin className="size-4 shrink-0 text-primary" aria-hidden="true" />
        <input
          type="text"
          name="city"
          placeholder="Your city"
          aria-label="City"
          className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
        />
      </label>
      <Button
        type="submit"
        size={compact ? 'default' : 'lg'}
        className={compact ? 'w-auto px-4' : 'w-full sm:w-auto'}
      >
        <Search className="size-4" />
        Find help
      </Button>
    </form>
  );

  return (
    <div className="bg-background text-foreground">
      {/* Mobile / phone layout */}
      <main className="flex flex-col gap-4 px-4 pb-6 lg:hidden">
        <section className="relative flex min-h-72 flex-col justify-end overflow-hidden rounded-3xl bg-slate-900 p-6 text-white shadow-md">
          <img
            src="/assets/generated/344d55cd-4d24-4a7e-a1bb-39e37681af07.jpg"
            alt="A welcoming homeowner meeting local professionals outside an apartment"
            className="absolute inset-0 z-0 size-full object-cover object-center"
          />
          <div className="absolute inset-0 z-10 bg-gradient-to-t from-slate-950/90 via-slate-950/25 to-transparent" />
          <div className="relative z-20">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-white/85">
              Local help, made simple
            </p>
            <h1 className="max-w-[18ch] text-2xl font-bold leading-tight tracking-tight sm:text-3xl">
              Home problems? Meet your local pro.
            </h1>
            <p className="mt-2 max-w-xs text-sm leading-5 text-white/85">
              Find trusted help and connect directly.
            </p>
          </div>
        </section>

        {searchForm(true)}

        <Link
          href="/ai"
          className="flex items-center gap-3 rounded-2xl border border-primary/20 bg-primary/[0.04] p-4 transition-colors hover:bg-primary/[0.08]"
        >
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Sparkles className="size-5" aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold">
              Not sure which service you need?
            </span>
            <span className="mt-0.5 block text-xs text-muted-foreground">
              Describe the problem in your own words
            </span>
          </span>
          <ArrowUpRight
            className="size-4 shrink-0 text-primary"
            aria-hidden="true"
          />
        </Link>

        <section aria-labelledby="mobile-popular-services">
          <h2
            id="mobile-popular-services"
            className="mb-3 text-base font-semibold"
          >
            What needs fixing today?
          </h2>
          <div className="grid grid-cols-2 gap-2.5">
            {popularServices.map(
              ({ problem, mobileLabel, service, search, icon: Icon }) => (
                <Link
                  key={problem}
                  href={`/workers?search=${encodeURIComponent(search)}`}
                  className="flex min-h-[76px] items-center gap-3 rounded-2xl border border-border bg-card px-3 py-3 shadow-sm transition-all hover:border-primary/40 hover:shadow-md"
                >
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <Icon className="size-5" aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold">
                      {mobileLabel}
                    </span>
                    <span className="mt-0.5 block text-xs text-muted-foreground">
                      {service}
                    </span>
                  </span>
                </Link>
              ),
            )}
            <Link
              href="/workers"
              className="flex min-h-[76px] items-center gap-3 rounded-2xl border border-dashed border-primary/30 bg-primary/[0.03] px-3 py-3 transition-colors hover:bg-primary/[0.07]"
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Search className="size-5" aria-hidden="true" />
              </span>
              <span>
                <span className="block text-sm font-semibold">
                  Something else?
                </span>
                <span className="mt-0.5 block text-xs text-muted-foreground">
                  Browse all services
                </span>
              </span>
            </Link>
          </div>
        </section>

        {showAuthCtas && (
          <div className="flex items-center justify-between border-b border-border pb-3 text-sm">
            <Link href="/auth?mode=signup" className="font-medium text-primary">
              Join MistriPe
            </Link>
            <Link href="/auth" className="text-muted-foreground">
              Already a member? Sign in
            </Link>
          </div>
        )}

        <nav
          aria-label="More information"
          className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-muted-foreground"
        >
          <Link href="/how-it-works" className="hover:text-primary">
            How it works
          </Link>
          {user?.role === 'WORKER' ? (
            <Link href="/worker/dashboard" className="hover:text-primary">
              Worker dashboard
            </Link>
          ) : (
            <Link href="/become-a-pro" className="hover:text-primary">
              Become a pro
            </Link>
          )}
          <Link href="/support" className="hover:text-primary">
            Support
          </Link>
        </nav>

        <section
          className="rounded-2xl border border-border bg-card p-4"
          aria-labelledby="mobile-how-it-works"
        >
          <h2 id="mobile-how-it-works" className="text-base font-semibold">
            A simple way to get it done
          </h2>
          <ol className="mt-4 flex flex-col gap-4">
            {howItWorksSteps.map(([title, description], index) => (
              <li key={title} className="flex items-start gap-3">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
                  {index + 1}
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold">{title}</span>
                  <span className="mt-0.5 block text-xs leading-5 text-muted-foreground">
                    {description}
                  </span>
                </span>
              </li>
            ))}
          </ol>
        </section>

        <section
          className="rounded-2xl bg-primary/5 p-4"
          aria-label="Why choose MistriPe"
        >
          <div className="flex flex-col divide-y divide-primary/10">
            {trustPoints.map(({ title, description, icon: Icon }) => (
              <div
                key={title}
                className="flex items-center gap-3 py-3 first:pt-0 last:pb-0"
              >
                <Icon
                  className="size-5 shrink-0 text-primary"
                  aria-hidden="true"
                />
                <span className="min-w-0">
                  <span className="block text-sm font-semibold">{title}</span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    {description}
                  </span>
                </span>
              </div>
            ))}
          </div>
        </section>

        {testimonials.length > 0 && (
          <section aria-labelledby="mobile-testimonials">
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 id="mobile-testimonials" className="text-base font-semibold">
                What customers say
              </h2>
              <span className="text-xs text-muted-foreground">
                Real customer reviews
              </span>
            </div>
            <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2">
              {testimonials.map((review) => (
                <blockquote
                  key={review.id}
                  className="min-w-full snap-center rounded-2xl border border-border bg-card p-4"
                >
                  <div className="flex items-center gap-1 text-sm font-semibold">
                    <Star
                      className="size-4 fill-chart-3 text-chart-3"
                      aria-hidden="true"
                    />
                    {review.rating.toFixed(1)}
                    <span className="ml-auto text-xs font-normal text-muted-foreground">
                      {review.professionName}
                    </span>
                  </div>
                  <p className="mt-3 text-sm leading-6 text-muted-foreground">
                    “{review.comment}”
                  </p>
                  <footer className="mt-3 border-t border-border pt-3 text-xs font-semibold">
                    {review.authorName}
                  </footer>
                </blockquote>
              ))}
            </div>
          </section>
        )}
      </main>

      {/* Desktop / web layout */}
      <main className="mx-auto hidden w-full max-w-7xl px-8 pb-12 lg:block">
        <section className="grid items-center gap-16 py-14 lg:grid-cols-2 lg:py-16">
          <div className="flex flex-col items-start gap-6">
            <p className="text-sm font-semibold tracking-wide text-primary">
              LOCAL HELP, MADE SIMPLE
            </p>
            <h1 className="text-5xl font-bold leading-tight tracking-tight text-foreground">
              Home problems? Meet your local pro.
            </h1>
            <p className="max-w-xl text-lg leading-relaxed text-muted-foreground">
              Book verified local professionals, message or call directly, and
              know what to expect.
            </p>
            {searchForm()}
            <Link
              href="/ai"
              className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline"
            >
              <Sparkles className="size-4" aria-hidden="true" />
              Not sure which service you need? Describe the problem
            </Link>
            {showAuthCtas && (
              <div className="flex flex-wrap items-center gap-3">
                <Button
                  asChild
                  size="lg"
                  variant="outline"
                  className="hover:bg-accent"
                >
                  <Link href="/auth?mode=signup">Create an account</Link>
                </Button>
              </div>
            )}
            {showAuthCtas && (
              <Link
                href="/auth"
                className="text-sm font-normal text-muted-foreground hover:text-primary"
              >
                Already have an account? Sign in
              </Link>
            )}
          </div>

          <div className="relative h-96 overflow-hidden rounded-xl border border-border bg-muted">
            <img
              src="/assets/generated/344d55cd-4d24-4a7e-a1bb-39e37681af07.jpg"
              alt="A friendly Indian homeowner meeting verified local professionals outside an apartment"
              className="size-full object-cover"
            />
          </div>
        </section>

        <section className="mt-10" aria-labelledby="popular-services">
          <div className="mb-4 flex items-end justify-between gap-4">
            <div>
              <h2
                id="popular-services"
                className="text-2xl font-semibold tracking-tight"
              >
                What needs fixing today?
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Pick a problem and find the right kind of local professional.
              </p>
            </div>
            <Link
              href="/workers"
              className="text-sm font-medium text-primary hover:underline"
            >
              Browse all services
            </Link>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-6 xl:grid-cols-5">
            {popularServices.map(
              ({ problem, service, search, icon: Icon }, index) => (
                <Link
                  key={problem}
                  href={`/workers?search=${encodeURIComponent(search)}`}
                  className={`group flex min-h-0 items-center gap-3 rounded-xl border border-border bg-card p-3 transition-all hover:border-primary/40 hover:bg-primary/[0.02] hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:col-span-2 xl:col-span-1 ${
                    index === 3 ? 'md:col-start-2 xl:col-start-auto' : ''
                  }`}
                >
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                    <Icon className="size-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <span className="line-clamp-2 text-sm font-semibold leading-snug">
                      {problem}
                    </span>
                    <span className="mt-0.5 block text-xs text-muted-foreground">
                      {service}
                    </span>
                  </div>
                  <ArrowUpRight
                    className="size-4 shrink-0 text-primary transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </Link>
              ),
            )}
          </div>
        </section>

        <section className="mt-12 grid gap-5 md:grid-cols-3">
          {cards.map((card) => {
            const isProCard =
              card.href === '/become-a-pro' && user?.role === 'WORKER';
            const resolvedHref = isProCard ? '/worker/dashboard' : card.href;
            const resolvedTitle = isProCard ? 'Worker dashboard' : card.title;
            const resolvedDescription = isProCard
              ? 'Manage your incoming requests, quotes, and availability.'
              : card.description;
            const resolvedCta = isProCard ? 'Open dashboard' : card.cta;

            return (
              <Card
                key={card.title}
                className="flex h-full flex-col transition-colors hover:border-primary/40 hover:shadow-sm"
              >
                <CardHeader className="gap-3">
                  <CardTitle className="text-xl">{resolvedTitle}</CardTitle>
                  <CardDescription>{resolvedDescription}</CardDescription>
                </CardHeader>
                <CardContent className="mt-auto">
                  <Button asChild variant="outline" className="hover:bg-accent">
                    <Link href={resolvedHref}>{resolvedCta}</Link>
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </section>

        <section className="mt-12 rounded-3xl bg-primary/5 px-6 py-8 sm:px-10">
          <div className="mx-auto max-w-4xl">
            <div className="text-center">
              <p className="text-sm font-semibold text-primary">
                SIMPLE FROM START TO FINISH
              </p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
                A better way to get things done
              </h2>
            </div>
            <ol className="mt-8 grid gap-6 md:grid-cols-3">
              {howItWorksSteps.map(([title, description], index) => (
                <li key={title} className="flex gap-4">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
                    {index + 1}
                  </span>
                  <div>
                    <h3 className="font-semibold">{title}</h3>
                    <p className="mt-1 text-sm leading-6 text-muted-foreground">
                      {description}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="mt-10 divide-y divide-border overflow-hidden rounded-xl border border-border bg-muted/60 md:grid md:grid-cols-3 md:divide-x md:divide-y-0">
          {trustPoints.map(({ title, description, icon: Icon }) => (
            <div
              key={title}
              className="flex items-center gap-3 px-5 py-4 md:justify-center md:px-6 md:py-6"
            >
              <Icon
                className="size-5 shrink-0 text-primary"
                aria-hidden="true"
              />
              <div>
                <p className="text-sm font-semibold text-foreground">{title}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {description}
                </p>
              </div>
            </div>
          ))}
        </section>

        {testimonials.length > 0 && (
          <section className="mt-12" aria-labelledby="customer-testimonials">
            <div className="mb-5 flex items-end justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-primary">
                  REAL CUSTOMER FEEDBACK
                </p>
                <h2
                  id="customer-testimonials"
                  className="mt-1 text-2xl font-semibold tracking-tight"
                >
                  Good work speaks for itself
                </h2>
              </div>
              <Link
                href="/workers"
                className="text-sm font-medium text-primary hover:underline"
              >
                Find a professional
              </Link>
            </div>
            <div className="grid gap-4 md:grid-cols-3">
              {testimonials.map((review) => (
                <Card key={review.id} className="flex h-full flex-col">
                  <CardContent className="flex h-full flex-col p-6">
                    <div className="flex items-center gap-1 text-sm font-semibold">
                      <Star
                        className="size-4 fill-chart-3 text-chart-3"
                        aria-hidden="true"
                      />
                      {review.rating.toFixed(1)}
                      <CheckCircle2
                        className="ml-auto size-4 text-primary"
                        aria-label="Customer review"
                      />
                    </div>
                    <blockquote className="mt-4 flex-1 text-sm leading-6 text-muted-foreground">
                      “{review.comment}”
                    </blockquote>
                    <footer className="mt-5 border-t border-border pt-4">
                      <p className="font-semibold">{review.authorName}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Customer · {review.professionName}
                      </p>
                    </footer>
                  </CardContent>
                </Card>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
