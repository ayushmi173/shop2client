import { z } from 'zod';

export const AiIntakeSchema = z.object({
  text: z
    .string()
    .trim()
    .min(3, 'Describe the problem in a little more detail')
    .max(600),
  language: z.enum(['auto', 'en', 'hi']).default('auto'),
  city: z.string().trim().max(80).optional(),
  latitude: z.coerce.number().min(-90).max(90).optional(),
  longitude: z.coerce.number().min(-180).max(180).optional(),
});

export type AiIntakeDto = z.infer<typeof AiIntakeSchema>;

// A photo and/or a voice note, plus the optional typed text. The apps send the
// photo as an optimized data URL and the voice note as base64 audio.
export const AiIntakeMediaSchema = z
  .object({
    text: z.string().trim().max(600).optional(),
    language: z.enum(['auto', 'en', 'hi']).default('auto'),
    city: z.string().trim().max(80).optional(),
    latitude: z.coerce.number().min(-90).max(90).optional(),
    longitude: z.coerce.number().min(-180).max(180).optional(),
    photo: z.string().max(15_000_000).optional(),
    audio: z.string().max(8_000_000).optional(),
    audioMime: z
      .enum([
        'audio/webm',
        'audio/ogg',
        'audio/mp4',
        'audio/m4a',
        'audio/x-m4a',
        'audio/mpeg',
        'audio/wav',
      ])
      .optional(),
  })
  .refine(
    (value) => Boolean(value.text || value.photo || value.audio),
    'Add a description, a photo or a voice note',
  );

export type AiIntakeMediaDto = z.infer<typeof AiIntakeMediaSchema>;

export const AiJobSpecSchema = z.object({
  text: z.string().trim().min(3).max(600),
  professionSlug: z.string().trim().max(80).optional(),
  answers: z.array(z.string().trim().max(200)).max(5).optional(),
  city: z.string().trim().max(80).optional(),
});

export type AiJobSpecDto = z.infer<typeof AiJobSpecSchema>;

export const AiIntakeResultSchema = z.object({
  professionSlug: z.string().nullable(),
  confidenceBand: z.enum(['LOW', 'MEDIUM', 'HIGH']),
  summary: z.string().min(1).max(240),
  urgency: z.enum(['NORMAL', 'URGENT', 'EMERGENCY']),
  questions: z.array(z.string().min(1).max(140)).max(2),
});

export type AiIntakeResult = z.infer<typeof AiIntakeResultSchema>;
