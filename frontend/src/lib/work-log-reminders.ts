import { apiClient } from "./api-client"
import {
  reminderSettingsApiResponseSchema,
  testReminderApiResponseSchema,
  type ReminderSettings,
  type SendTestReminderRequest,
  type TestReminderResult,
  type UpdateReminderSettingsRequest,
} from "@/features/work-log-reminders/work-log-reminders.schema"

export async function getReminderSettings(): Promise<ReminderSettings> {
  const res = await apiClient.get<unknown>("/work-log-reminders/settings")
  const parsed = reminderSettingsApiResponseSchema.parse(res.data)
  return parsed.data
}

export async function updateReminderSettings(
  payload: UpdateReminderSettingsRequest
): Promise<ReminderSettings> {
  const res = await apiClient.put<unknown>("/work-log-reminders/settings", payload)
  const parsed = reminderSettingsApiResponseSchema.parse(res.data)
  return parsed.data
}

export async function sendTestReminder(
  payload: SendTestReminderRequest
): Promise<TestReminderResult> {
  const res = await apiClient.post<unknown>("/work-log-reminders/test", payload)
  const parsed = testReminderApiResponseSchema.parse(res.data)
  return parsed.data
}
