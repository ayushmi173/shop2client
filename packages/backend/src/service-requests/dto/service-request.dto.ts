import { z } from 'zod';

// ============================================
// Create Service Request
// ============================================

export const CreateServiceRequestSchema = z.object({
  workerId: z.string().uuid().optional(), // Optional for broadcast requests
  professionId: z.string().uuid(),
  title: z.string().min(5).max(200),
  description: z.string().min(10).max(2000),
  preferredDate: z.string().optional(),
  preferredTimeSlot: z.string().optional(), // e.g., "09:00-12:00"
  urgency: z.enum(['NORMAL', 'URGENT', 'EMERGENCY']).default('NORMAL'),
  verificationMode: z.enum(['VERIFIED', 'QUICK']).default('VERIFIED'),
  serviceLatitude: z.number().min(-90).max(90).optional(),
  serviceLongitude: z.number().min(-180).max(180).optional(),
  serviceAddress: z.string().max(500).optional(),
  paymentMethod: z.enum(['ONLINE', 'CASH', 'LATER']).optional(),
});

export type CreateServiceRequestDto = z.infer<typeof CreateServiceRequestSchema>;

export const WorkStageOtpSchema = z.object({
  otp: z.string().regex(/^\d{4}$/, 'Enter the 4-digit customer code').optional(),
});

export type WorkStageOtpDto = z.infer<typeof WorkStageOtpSchema>;

export const SosAlertSchema = z.object({
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  accuracy: z.number().min(0).max(100_000).optional(),
  address: z.string().max(500).optional(),
  message: z.string().max(1000).optional(),
});

export type SosAlertDto = z.infer<typeof SosAlertSchema>;

export const SafetyIncidentActionSchema = z.object({
  action: z.enum(['ACKNOWLEDGE', 'RESOLVE']),
  note: z.string().min(1).max(1000),
});

export type SafetyIncidentActionDto = z.infer<typeof SafetyIncidentActionSchema>;

// ============================================
// Confirm Payment
// ============================================

export const ConfirmPaymentSchema = z.object({
  // Optional transaction reference (e.g. Razorpay payment id, UPI txn id).
  paymentReference: z.string().min(1).max(255).optional(),
});

export type ConfirmPaymentDto = z.infer<typeof ConfirmPaymentSchema>;

// ============================================
// Update Service Request
// ============================================

export const UpdateServiceRequestSchema = z.object({
  title: z.string().min(5).max(200).optional(),
  description: z.string().min(10).max(2000).optional(),
  preferredDate: z.string().optional(),
  preferredTimeSlot: z.string().optional(),
  serviceAddress: z.string().max(500).optional(),
});

export type UpdateServiceRequestDto = z.infer<typeof UpdateServiceRequestSchema>;

// ============================================
// Worker Actions
// ============================================

export const WorkerActionSchema = z.object({
  estimatedPrice: z.number().min(0).optional(),
  note: z.string().max(500).optional(),
});

export type WorkerActionDto = z.infer<typeof WorkerActionSchema>;

export const CompleteRequestSchema = z.object({
  finalPrice: z.number().min(0),
  otp: z.string().regex(/^\d{4}$/, 'Enter the 4-digit customer code').optional(),
  note: z.string().max(500).optional(),
  // Optional proof of work, as base64 data URLs or hosted URLs.
  photos: z.array(z.string().min(1).max(40_000_000)).max(6).optional(),
});

export type CompleteRequestDto = z.infer<typeof CompleteRequestSchema>;

export const CancelRequestSchema = z.object({
  reason: z.string().min(10).max(500),
});

export type CancelRequestDto = z.infer<typeof CancelRequestSchema>;

// ============================================
// Query Filters
// ============================================

export const ServiceRequestQuerySchema = z.object({
  status: z.enum([
    'PENDING', 'ACCEPTED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'REJECTED'
  ]).optional(),
  professionId: z.string().uuid().optional(),
  fromDate: z.string().datetime().optional(),
  toDate: z.string().datetime().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export type ServiceRequestQueryDto = z.infer<typeof ServiceRequestQuerySchema>;

// ============================================
// Response Types
// ============================================

export interface ServiceRequestListItem {
  id: string;
  requestNumber: string;
  title: string;
  description?: string;
  status: string;
  urgency: string;
  profession: {
    id: string;
    name: string;
    slug: string;
  };
  user?: {
    id: string;
    firstName: string;
    lastName?: string;
    avatarUrl?: string;
    phone?: string;
  };
  worker?: {
    firstName: string;
    lastName?: string;
  };
  estimatedPrice?: number;
  priceConfirmedAt?: Date | null;
  paymentStatus: string;
  paymentMethod?: string | null;
  paidAt?: Date | null;
  paymentReference?: string | null;
  preferredDate?: Date;
  preferredTimeSlot?: string;
  serviceAddress?: string;
  createdAt: Date;
  acceptedAt?: Date | null;
  startedAt?: Date | null;
  completedAt?: Date | null;
  statusHistory?: any[];
  verificationMode?: 'VERIFIED' | 'QUICK';
  checkInOtp?: string;
  checkOutOtp?: string;
  checkInOtpVerified?: boolean;
  checkOutOtpVerified?: boolean;
  checkedInAt?: Date | null;
  checkedOutAt?: Date | null;
  serviceDurationMinutes?: number | null;
  sosIncidents?: Array<{
    id: string;
    status: string;
    createdAt: Date;
  }>;
}

export interface ServiceRequestDetail extends ServiceRequestListItem {
  description: string;
  finalPrice?: number;
  statusHistory?: any[];
  acceptedAt?: Date;
  startedAt?: Date;
  completedAt?: Date;
  customerConfirmedAt?: Date | null;
  completionPhotos?: string[];
  cancelledAt?: Date;
  cancellationReason?: string;
  cancellationFee?: number;
  review?: {
    id: string;
    rating: number;
    comment?: string;
  };
}
