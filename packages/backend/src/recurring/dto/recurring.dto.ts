import { z } from 'zod';

// A repeat job is created from a finished request, so the customer does not
// fill the form again.
export const CreateRecurringSchema = z.object({
  requestId: z.string().uuid(),
  intervalDays: z.coerce.number().int().min(7).max(365).default(90),
  autoBook: z.boolean().default(false),
});

export type CreateRecurringDto = z.infer<typeof CreateRecurringSchema>;

export const UpdateRecurringSchema = z
  .object({
    intervalDays: z.coerce.number().int().min(7).max(365).optional(),
    autoBook: z.boolean().optional(),
    isActive: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, 'Send at least one change');

export type UpdateRecurringDto = z.infer<typeof UpdateRecurringSchema>;
