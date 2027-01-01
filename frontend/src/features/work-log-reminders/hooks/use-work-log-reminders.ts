import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  getReminderSettings,
  sendTestReminder,
  updateReminderSettings,
} from "@/lib/work-log-reminders"
import type {
  SendTestReminderRequest,
  UpdateReminderSettingsRequest,
} from "@/features/work-log-reminders/work-log-reminders.schema"

export const reminderSettingsKeys = {
  all: ["work-log-reminders"] as const,
  settings: () => [...reminderSettingsKeys.all, "settings"] as const,
}

export function useReminderSettings() {
  return useQuery({
    queryKey: reminderSettingsKeys.settings(),
    queryFn: getReminderSettings,
  })
}

export function useUpdateReminderSettings() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (payload: UpdateReminderSettingsRequest) =>
      updateReminderSettings(payload),
    onSuccess: (updated) => {
      queryClient.setQueryData(reminderSettingsKeys.settings(), updated)
    },
  })
}

export function useSendTestReminder() {
  return useMutation({
    mutationFn: (payload: SendTestReminderRequest) => sendTestReminder(payload),
  })
}
