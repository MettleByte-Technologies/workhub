import { z } from "zod"

export const updateReminderSettingsRequestSchema = z.object({
  slackRemindersEnabled: z.boolean(),
})

export const sendTestReminderRequestSchema = z.object({
  employeeId: z.string().uuid("Invalid employee ID format"),
})

export const reminderSettingsSchema = z.object({
  slackRemindersEnabled: z.boolean(),
  slackConfigured: z.boolean(),
  resendConfigured: z.boolean(),
})

export const reminderSettingsApiResponseSchema = z.object({
  success: z.literal(true),
  data: reminderSettingsSchema,
  message: z.string().optional(),
})

export const testReminderSchema = z.object({
  channel: z.enum(["slack", "email"]),
  fallbackFrom: z.enum(["slack"]).nullable(),
  message: z.string(),
})

export const testReminderApiResponseSchema = z.object({
  success: z.literal(true),
  data: testReminderSchema,
  message: z.string().optional(),
})

export type UpdateReminderSettingsRequest = z.infer<
  typeof updateReminderSettingsRequestSchema
>
export type SendTestReminderRequest = z.infer<
  typeof sendTestReminderRequestSchema
>
export type ReminderSettings = z.infer<typeof reminderSettingsSchema>
export type TestReminderResult = z.infer<typeof testReminderSchema>
