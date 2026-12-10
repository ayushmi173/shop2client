import { z } from 'zod';

export const WorkerVerificationActionSchema = z.object({
  workerId: z.string().uuid().optional(),
  action: z.enum(['approve', 'reject']),
  note: z.string().max(500).optional(),
});

export type WorkerVerificationActionDto = z.infer<
  typeof WorkerVerificationActionSchema
>;

export interface PendingWorkerItem {
  id: string;
  userId: string;
  firstName: string;
  lastName?: string;
  phone: string;
  email?: string;
  profession: string;
  city?: string;
  state?: string;
  experience?: number;
  hourlyRate?: number;
  submittedAt: Date;
  verificationStatus: string;
}
