import { z } from 'zod';

// ============================================
// Subscription Plan Schemas
// ============================================

export const SubscriptionPlanSchema = z.object({
  id: z.string().uuid(),
  tier: z.enum(['BASIC', 'STANDARD', 'PREMIUM']),
  name: z.string(),
  price: z.number(), // in paise
  currency: z.string(),
  interval: z.string(),
  features: z.array(z.string()),
  description: z.string().nullable(),
  isActive: z.boolean(),
  createdAt: z.union([z.string(), z.date()]),
  updatedAt: z.union([z.string(), z.date()]),
});

export type SubscriptionPlanDto = z.infer<typeof SubscriptionPlanSchema>;

// ============================================
// Create Order Schema
// ============================================

export const CreateOrderSchema = z.object({
  planId: z.string().uuid('Invalid plan ID'),
});

export type CreateOrderDto = z.infer<typeof CreateOrderSchema>;

export interface CreateOrderResponse {
  orderId: string;
  amount: number; // in paise
  currency: string;
  keyId: string;
  planName: string;
}

// ============================================
// Verify Payment Schema
// ============================================

export const VerifyPaymentSchema = z.object({
  orderId: z.string().min(1, 'Order ID is required'),
  razorpayPaymentId: z.string().min(1, 'Payment ID is required'),
  razorpaySignature: z.string().min(1, 'Signature is required'),
});

export type VerifyPaymentDto = z.infer<typeof VerifyPaymentSchema>;

export interface VerifyPaymentResponse {
  success: boolean;
  subscription: {
    id: string;
    tier: string;
    status: string;
    startsAt: string;
    endsAt: string;
  };
}

// ============================================
// Subscription Status Schema
// ============================================

export const SubscriptionStatusSchema = z.object({
  id: z.string().uuid(),
  tier: z.enum(['BASIC', 'STANDARD', 'PREMIUM']),
  status: z.enum(['ACTIVE', 'PAST_DUE', 'CANCELED', 'EXPIRED']),
  startsAt: z.string(),
  endsAt: z.string(),
  trialEndsAt: z.string().nullable(),
  autoRenew: z.boolean(),
  planName: z.string(),
  price: z.number(),
  currency: z.string(),
  daysRemaining: z.number(),
});

export type SubscriptionStatusDto = z.infer<typeof SubscriptionStatusSchema>;

// ============================================
// Webhook Signature Verification
// ============================================

export interface WebhookPayload {
  body: string | Record<string, unknown>;
  signature: string;
}

// ============================================
// Subscription Tier Constants
// ============================================

export const SUBSCRIPTION_TIER_PRIORITY: Record<string, number> = {
  BASIC: 1,
  STANDARD: 2,
  PREMIUM: 3,
};

export const SUBSCRIPTION_TIER_LABELS: Record<string, string> = {
  BASIC: 'Basic',
  STANDARD: 'Standard',
  PREMIUM: 'Premium',
};

export const SUBSCRIPTION_TIER_COLORS: Record<string, string> = {
  BASIC: '#6366F1',    // indigo-500
  STANDARD: '#059669', // emerald-600
  PREMIUM: '#B45309',  // amber-700
};

export const DAYS_IN_MONTH = 30;

export const DEFAULT_SUBSCRIPTION_PLANS = [
  {
    tier: 'BASIC' as const,
    name: 'Basic',
    price: 1000, // ₹10/month in paise
    currency: 'INR',
    interval: 'month',
    description:
      'Verified badge emphasis and slight search priority boost',
    features: [
      'Verified badge emphasis',
      'Slight search priority boost',
      'Profile view analytics',
    ],
    isActive: true,
  },
  {
    tier: 'STANDARD' as const,
    name: 'Standard',
    price: 2000, // ₹20/month in paise
    currency: 'INR',
    interval: 'month',
    description:
      'Highlighted card border and featured category placement',
    features: [
      'All Basic benefits',
      'Highlighted card border in listings',
      'Featured category placement',
      'Recently active emphasis label',
    ],
    isActive: true,
  },
  {
    tier: 'PREMIUM' as const,
    name: 'Premium',
    price: 5000, // ₹50/month in paise
    currency: 'INR',
    interval: 'month',
    description:
      'Top search slots and home screen banner',
    features: [
      'All Standard benefits',
      'Top 3 search result slots',
      'Home screen featured banner',
      'Emphasized WhatsApp call button',
      'Instant job-request notifications',
    ],
    isActive: true,
  },
];
