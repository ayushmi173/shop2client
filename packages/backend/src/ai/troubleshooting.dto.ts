import { z } from 'zod';

export const TroubleshootingStepSchema = z.object({
  title: z.string().trim().min(3).max(90),
  detail: z.string().trim().min(5).max(220),
});

export const TroubleshootingResultSchema = z.object({
  cannotTroubleshoot: z.boolean().default(false),
  caution: z.string().trim().max(240).nullable().optional(),
  steps: z.array(TroubleshootingStepSchema).max(5).default([]),
  followUp: z.string().trim().max(180).optional(),
});

export type TroubleshootingResult = z.infer<typeof TroubleshootingResultSchema>;

export interface TroubleshootingGuidance {
  caution: string | null;
  steps: Array<{ title: string; detail: string }>;
  followUp: string;
}
