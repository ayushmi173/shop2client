import { z } from 'zod';

export const AiIntakeSchema = z.object({
  text: z.string().trim().min(3, 'Describe the problem in a little more detail').max(600),
  language: z.enum(['auto', 'en', 'hi']).default('auto'),
});

export type AiIntakeDto = z.infer<typeof AiIntakeSchema>;

export const AiIntakeResultSchema = z.object({
  professionSlug: z.string().nullable(),
  confidenceBand: z.enum(['LOW', 'MEDIUM', 'HIGH']),
  summary: z.string().min(1).max(240),
  urgency: z.enum(['NORMAL', 'URGENT', 'EMERGENCY']),
  questions: z.array(z.string().min(1).max(140)).max(2),
});

export type AiIntakeResult = z.infer<typeof AiIntakeResultSchema>;
