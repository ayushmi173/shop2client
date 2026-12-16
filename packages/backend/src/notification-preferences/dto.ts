import { z } from 'zod';

export const NotificationPreferenceSchema = z.object({
  sms: z.boolean().default(true),
  voiceCalls: z.boolean().default(true),
  whatsapp: z.boolean().default(true),
  push: z.boolean().default(true),
  inApp: z.boolean().default(true),
  marketing: z.boolean().default(false),
});

export type NotificationPreference = z.infer<
  typeof NotificationPreferenceSchema
>;

export const UpdateNotificationPreferenceSchema = z.object({
  sms: z.boolean().optional(),
  voiceCalls: z.boolean().optional(),
  whatsapp: z.boolean().optional(),
  push: z.boolean().optional(),
  inApp: z.boolean().optional(),
  marketing: z.boolean().optional(),
});

export type UpdateNotificationPreference = z.infer<
  typeof UpdateNotificationPreferenceSchema
>;
