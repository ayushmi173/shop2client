'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  CheckCircle2,
  Crown,
  Loader2,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/design/ui';
import { api } from '@/lib/api';
import { openRazorpayCheckout } from '@/lib/razorpay';
import { useAuthStore } from '@/stores/auth';

interface SubscriptionPlan {
  id: string;
  tier: 'BASIC' | 'STANDARD' | 'PREMIUM';
  name: string;
  price: number;
  currency: string;
  interval: string;
  features: string[];
  description?: string | null;
}

interface SubscriptionStatus {
  id: string;
  tier: 'BASIC' | 'STANDARD' | 'PREMIUM';
  status: string;
  startsAt: string;
  endsAt: string;
  planName: string;
  price: number;
  currency: string;
  daysRemaining: number;
}

export default function WorkerSubscriptionPage() {
  const router = useRouter();
  const {
    user,
    isAuthenticated,
    hydrated,
    isLoading: authLoading,
  } = useAuthStore();
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [status, setStatus] = useState<SubscriptionStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyPlanId, setBusyPlanId] = useState<string | null>(null);
  const [canceling, setCanceling] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!hydrated) return;
    if (!authLoading && !isAuthenticated) {
      router.push('/auth?return=/worker/subscription');
      return;
    }
    if (isAuthenticated && user?.role !== 'WORKER') {
      router.push('/worker/register');
      return;
    }
    if (isAuthenticated) {
      void loadData();
    }
  }, [hydrated, authLoading, isAuthenticated, user, router]);

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const [plansOutcome, statusOutcome] = await Promise.allSettled([
        api.get<SubscriptionPlan[]>('/api/v1/subscription/plans'),
        api.get<SubscriptionStatus | null>('/api/v1/subscription/status'),
      ]);
      if (
        plansOutcome.status === 'fulfilled' &&
        Array.isArray(plansOutcome.value.data)
      ) {
        setPlans(plansOutcome.value.data);
      } else {
        setPlans([]);
        if (plansOutcome.status === 'rejected') {
          setError(
            plansOutcome.reason?.error?.message ||
              'Could not load subscription plans.',
          );
        }
      }
      if (statusOutcome.status === 'fulfilled') {
        setStatus(statusOutcome.value.data ?? null);
      } else {
        setStatus(null);
      }
    } finally {
      setLoading(false);
    }
  };

  const subscribe = async (plan: SubscriptionPlan) => {
    setError('');
    setMessage('');
    setBusyPlanId(plan.id);
    try {
      const orderRes = await api.post<{
        orderId: string;
        amount: number;
        currency: string;
        keyId: string;
        planName: string;
      }>('/api/v1/subscription/create-order', { planId: plan.id });

      const order = orderRes.data;
      if (!order?.orderId) {
        throw new Error('Could not create payment order.');
      }

      const payment = await openRazorpayCheckout({
        keyId: order.keyId,
        orderId: order.orderId,
        amount: order.amount,
        currency: order.currency,
        name: 'MistriPe Pro',
        description: `${order.planName} monthly subscription`,
        prefill: {
          name: user
            ? `${user.firstName} ${user.lastName ?? ''}`.trim()
            : undefined,
          contact: user?.phone ?? undefined,
        },
      });

      if (!payment) return;

      await api.post('/api/v1/subscription/verify', {
        orderId: payment.razorpay_order_id,
        razorpayPaymentId: payment.razorpay_payment_id,
        razorpaySignature: payment.razorpay_signature,
      });

      setMessage(`Your ${plan.name} plan is now active!`);
      await loadData();
    } catch (err: any) {
      setError(
        err?.error?.message ||
          err?.message ||
          'Could not activate subscription.',
      );
    } finally {
      setBusyPlanId(null);
    }
  };

  const cancelPlan = async () => {
    if (!window.confirm('Cancel your active subscription?')) return;
    setCanceling(true);
    setError('');
    setMessage('');
    try {
      await api.post('/api/v1/subscription/cancel', {});
      setMessage('Subscription cancelled.');
      await loadData();
    } catch (err: any) {
      setError(err?.error?.message || 'Could not cancel subscription.');
    } finally {
      setCanceling(false);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="size-7 animate-spin text-primary" />
      </div>
    );
  }

  const isActive = status?.status === 'ACTIVE' && status.daysRemaining > 0;

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-8">
      <Link
        href="/worker/dashboard"
        className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-primary"
      >
        <ArrowLeft className="size-4" />
        Back to dashboard
      </Link>

      {/* Studio Header Hero */}
      <div className="mt-5 rounded-3xl border border-primary/15 bg-gradient-to-br from-primary/[0.06] via-card to-amber-500/[0.06] p-6 shadow-sm sm:p-8">
        <div className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-background/80 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-primary shadow-xs">
          <Crown className="size-3.5 text-amber-500" />
          MistriPe Pro Plans
        </div>
        <h1 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">
          Boost your visibility and win more local jobs
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">
          Stand out in local search results, unlock profile analytics, and get
          priority visibility with nearby customers.
        </p>
        <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs font-medium text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="size-3.5 text-emerald-600" /> Instant
            activation
          </span>
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="size-3.5 text-emerald-600" /> UPI, Cards
            &amp; Netbanking
          </span>
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="size-3.5 text-emerald-600" /> Cancel
            anytime
          </span>
        </div>
      </div>

      {error && (
        <Alert variant="destructive" className="mt-6">
          {error}
        </Alert>
      )}
      {message && (
        <Alert className="mt-6 border-emerald-200 bg-emerald-50 text-emerald-800">
          {message}
        </Alert>
      )}

      {status && (
        <Card className="mt-6 rounded-2xl border-primary/30 bg-primary/[0.03] shadow-sm">
          <CardHeader className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <CardTitle className="flex items-center gap-2 text-lg">
                <ShieldCheck className="size-5 text-primary" />
                Current Plan: {status.planName}
              </CardTitle>
              <CardDescription className="mt-1">
                {isActive
                  ? `${status.daysRemaining} days remaining · ends ${new Date(
                      status.endsAt,
                    ).toLocaleDateString('en-IN')}`
                  : `Status: ${status.status}`}
              </CardDescription>
            </div>
            <div className="flex items-center gap-3">
              <Badge variant={isActive ? 'success' : 'outline'}>
                {status.status}
              </Badge>
              {isActive && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={cancelPlan}
                  disabled={canceling}
                >
                  {canceling ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <XCircle className="size-4" />
                  )}
                  Cancel plan
                </Button>
              )}
            </div>
          </CardHeader>
        </Card>
      )}

      {plans.length === 0 ? (
        <Card className="mt-8 rounded-2xl border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <Crown className="size-8 text-muted-foreground/60" />
            <h2 className="mt-3 text-lg font-semibold">
              No plans available right now
            </h2>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              We couldn&apos;t load the Pro Plans list. Try refreshing to view
              available tiers.
            </p>
            <Button
              variant="outline"
              className="mt-4"
              onClick={() => void loadData()}
            >
              Refresh plans
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="mt-8 grid items-stretch gap-6 md:grid-cols-3">
          {plans.map((plan) => {
            const isCurrent = isActive && status?.tier === plan.tier;
            const isPopular = plan.tier === 'STANDARD';
            const isPremium = plan.tier === 'PREMIUM';
            const priceRupees = Math.round(plan.price / 100);
            return (
              <Card
                key={plan.id}
                className={`relative flex flex-col overflow-hidden rounded-3xl transition-all duration-200 hover:-translate-y-1 ${
                  isCurrent
                    ? 'border-emerald-500/60 bg-gradient-to-b from-emerald-500/[0.05] to-card shadow-lg ring-1 ring-emerald-500/20'
                    : isPopular
                    ? 'border-primary/50 bg-gradient-to-b from-primary/[0.05] to-card shadow-xl shadow-primary/10 ring-1 ring-primary/20 md:-translate-y-1'
                    : isPremium
                    ? 'border-amber-300/70 bg-gradient-to-b from-amber-500/[0.05] to-card shadow-md hover:shadow-xl'
                    : 'border-border/80 bg-card shadow-sm hover:shadow-lg'
                }`}
              >
                <CardHeader className="pb-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      {plan.tier}
                    </span>
                    {isCurrent ? (
                      <Badge variant="success" className="gap-1 rounded-full">
                        <CheckCircle2 className="size-3" />
                        Purchased
                      </Badge>
                    ) : isPopular ? (
                      <Badge
                        variant="default"
                        className="gap-1 rounded-full shadow-xs"
                      >
                        <Sparkles className="size-3" />
                        Most Popular
                      </Badge>
                    ) : isPremium ? (
                      <Badge
                        variant="outline"
                        className="gap-1 rounded-full border-amber-300 bg-amber-50 text-amber-800"
                      >
                        <Crown className="size-3 text-amber-500" />
                        Max Reach
                      </Badge>
                    ) : null}
                  </div>
                  <CardTitle className="mt-1 text-xl font-bold">
                    {plan.name}
                  </CardTitle>
                  <CardDescription className="min-h-[2.5rem] text-sm leading-5">
                    {plan.description}
                  </CardDescription>
                  <div className="mt-3 flex items-baseline gap-1.5 border-t border-border/60 pt-4">
                    <span className="text-4xl font-extrabold tracking-tight">
                      ₹{priceRupees}
                    </span>
                    <span className="text-sm font-medium text-muted-foreground">
                      / {plan.interval}
                    </span>
                  </div>
                </CardHeader>

                <CardContent className="flex flex-1 flex-col gap-5 pt-0">
                  <ul className="space-y-3 text-sm">
                    {(Array.isArray(plan.features) ? plan.features : []).map(
                      (feature) => (
                        <li key={feature} className="flex items-start gap-2.5">
                          <span
                            className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full ${
                              isPopular
                                ? 'bg-primary/10 text-primary'
                                : isPremium
                                ? 'bg-amber-500/15 text-amber-700'
                                : 'bg-emerald-500/10 text-emerald-600'
                            }`}
                          >
                            <CheckCircle2 className="size-3.5" />
                          </span>
                          <span className="leading-5 text-foreground/90">
                            {feature}
                          </span>
                        </li>
                      ),
                    )}
                  </ul>

                  <div className="mt-auto space-y-2 pt-3">
                    <Button
                      className="h-11 w-full rounded-xl text-sm font-semibold shadow-sm"
                      variant={
                        isCurrent
                          ? 'outline'
                          : isPopular
                          ? 'default'
                          : 'secondary'
                      }
                      disabled={isActive || busyPlanId === plan.id}
                      onClick={() => void subscribe(plan)}
                    >
                      {busyPlanId === plan.id ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : isCurrent ? (
                        `Active until ${new Date(
                          status!.endsAt,
                        ).toLocaleDateString('en-IN')}`
                      ) : isActive ? (
                        'Another plan is active'
                      ) : (
                        `Purchase · ₹${priceRupees}`
                      )}
                    </Button>
                    {!isActive && (
                      <p className="text-center text-[11px] text-muted-foreground">
                        Instant activation via Razorpay
                      </p>
                    )}
                    {isActive && !isCurrent && (
                      <p className="text-center text-[11px] text-muted-foreground">
                        Cancel your current plan above to switch tiers
                      </p>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </main>
  );
}
