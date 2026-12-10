import { z } from 'zod';

export const SendSmsSchema = z.object({
  phone: z.string().min(10, 'Invalid phone number'),
  message: z.string().min(1, 'Message is required'),
  type: z.enum(['OTP', 'BOOKING', 'REMINDER', 'ALERT']).default('BOOKING'),
});

export const SendWhatsAppSchema = z.object({
  phone: z.string().min(10, 'Invalid phone number'),
  templateName: z.string().min(1, 'Template name is required'),
  params: z.array(z.string()).default([]),
  type: z.enum(['OTP', 'BOOKING', 'REMINDER', 'ALERT']).default('BOOKING'),
});

export const SendPushSchema = z.object({
  userId: z.string().uuid('Invalid user ID'),
  title: z.string().min(1, 'Title is required'),
  body: z.string().min(1, 'Body is required'),
  data: z.record(z.string(), z.string()).optional(),
});

export type SendSmsDto = z.infer<typeof SendSmsSchema>;
export type SendWhatsAppDto = z.infer<typeof SendWhatsAppSchema>;
export type SendPushDto = z.infer<typeof SendPushSchema>;

export interface ChannelSendResult {
  success: boolean;
  channel: string;
  provider?: string;
  providerMessageId?: string;
  error?: string;
}
