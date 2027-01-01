import { z } from 'zod';

export const updateReminderSettingsRequestSchema = z.object({
  slackRemindersEnabled: z.boolean(),
});

export const sendTestReminderRequestSchema = z.object({
  employeeId: z.string().uuid('Invalid employee ID format'),
});

export const reminderSettingsResponseSchema = z.object({
  slackRemindersEnabled: z.boolean(),
  slackConfigured: z.boolean(),
  resendConfigured: z.boolean(),
});

export const testReminderResponseSchema = z.object({
  channel: z.enum(['slack', 'email']),
  fallbackFrom: z.enum(['slack']).nullable(),
  message: z.string(),
});

export const reminderRunSummarySchema = z.object({
  reminderDate: z.string(),
  skippedReason: z.string().nullable(),
  companiesProcessed: z.number().int().nonnegative(),
  employeesChecked: z.number().int().nonnegative(),
  sentSlack: z.number().int().nonnegative(),
  sentEmail: z.number().int().nonnegative(),
  fallbackToEmail: z.number().int().nonnegative(),
  failed: z.number().int().nonnegative(),
});

export type UpdateReminderSettingsRequest = z.infer<typeof updateReminderSettingsRequestSchema>;
export type ReminderSettingsResponse = z.infer<typeof reminderSettingsResponseSchema>;
export type TestReminderResponse = z.infer<typeof testReminderResponseSchema>;
export type ReminderRunSummary = z.infer<typeof reminderRunSummarySchema>;
