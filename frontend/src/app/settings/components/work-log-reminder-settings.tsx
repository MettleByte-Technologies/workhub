import * as React from "react"
import { toast } from "sonner"
import {
  IconBell,
  IconClock,
  IconLoader2,
  IconSend,
} from "@tabler/icons-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { useEmployees } from "@/features/employees/hooks/use-employees"
import {
  useReminderSettings,
  useSendTestReminder,
  useUpdateReminderSettings,
} from "@/features/work-log-reminders/hooks/use-work-log-reminders"
import { getApiErrorMessage } from "@/lib/api-error"

export default function WorkLogReminderSettings() {
  const { data, isLoading, isError, error, refetch } = useReminderSettings()
  const updateMutation = useUpdateReminderSettings()
  const testMutation = useSendTestReminder()

  const [isTestModalOpen, setIsTestModalOpen] = React.useState(false)
  const [selectedEmployeeId, setSelectedEmployeeId] = React.useState("")

  const {
    data: employees = [],
    isLoading: isEmployeesLoading,
    isError: isEmployeesError,
  } = useEmployees("active", { enabled: isTestModalOpen })

  const handleToggleSlack = (checked: boolean) => {
    updateMutation.mutate(
      { slackRemindersEnabled: checked },
      {
        onSuccess: (updated) => {
          toast.success(
            updated.slackRemindersEnabled
              ? "Slack reminders enabled"
              : "Slack reminders disabled (email will be used)"
          )
        },
        onError: (err) => {
          toast.error(getApiErrorMessage(err, "Failed to update reminder settings"))
        },
      }
    )
  }

  const handleOpenTestModal = () => {
    setSelectedEmployeeId("")
    setIsTestModalOpen(true)
  }

  const handleSendTest = () => {
    if (!selectedEmployeeId) return

    testMutation.mutate(
      { employeeId: selectedEmployeeId },
      {
        onSuccess: (result) => {
          setIsTestModalOpen(false)
          if (result.fallbackFrom) {
            toast.warning(result.message)
          } else {
            toast.success(result.message)
          }
        },
        onError: (err) => {
          toast.error(getApiErrorMessage(err, "Failed to send test reminder"))
        },
      }
    )
  }

  if (isLoading) {
    return (
      <div className="mt-4 flex h-40 items-center justify-center gap-2 rounded-lg border border-border/60 bg-card/45 text-sm text-muted-foreground">
        <IconLoader2 className="size-4 animate-spin" />
        <span>Loading reminder settings...</span>
      </div>
    )
  }

  if (isError || !data) {
    return (
      <div className="mt-4 space-y-3 rounded-lg border border-destructive/40 bg-destructive/5 p-6">
        <p className="text-sm font-medium text-destructive">
          {getApiErrorMessage(error, "Failed to load reminder settings")}
        </p>
        <Button type="button" variant="outline" size="sm" onClick={() => refetch()}>
          Retry
        </Button>
      </div>
    )
  }

  return (
    <>
      <div className="mt-4 space-y-6 rounded-lg border border-border/60 bg-card/45 p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h3 className="flex items-center gap-2 text-base font-medium text-foreground">
              <IconBell className="size-4 shrink-0 text-primary" />
              <span>Work Log Reminders</span>
            </h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Automatically remind active employees when their daily work log is missing.
              Email is used by default; Slack DM is optional with automatic email fallback.
            </p>
          </div>

          <Badge variant="secondary" className="w-fit gap-1.5 font-normal">
            <IconClock className="size-3.5" />
            <span>Weekdays at 8:00 PM IST</span>
          </Badge>
        </div>

        <div className="flex items-start justify-between gap-4 border-t border-border/50 pt-5">
          <div className="space-y-1">
            <Label htmlFor="slack-reminders-toggle" className="text-sm font-medium">
              Send reminders via Slack
            </Label>
            <p className="text-xs text-muted-foreground">
              {data.slackConfigured
                ? "When enabled, reminders are sent as Slack DMs first and fall back to email if Slack delivery fails."
                : "Slack bot token is not configured on the server. Add SLACK_BOT_TOKEN to enable Slack reminders."}
            </p>
          </div>

          <Switch
            id="slack-reminders-toggle"
            checked={data.slackRemindersEnabled}
            disabled={!data.slackConfigured || updateMutation.isPending}
            onCheckedChange={handleToggleSlack}
          />
        </div>

        {!data.resendConfigured && (
          <div className="rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-300">
            Resend API key is not configured on the server. Email reminders and fallback will fail until
            RESEND_API_KEY is set.
          </div>
        )}

        <div className="flex flex-col gap-3 border-t border-border/50 pt-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-muted-foreground">
            Send a sample reminder to an employee using the currently active channel settings.
          </p>

          <Button
            type="button"
            variant="outline"
            size="sm"
            className="w-fit gap-1.5"
            onClick={handleOpenTestModal}
          >
            <IconSend className="size-3.5" />
            <span>Send test message</span>
          </Button>
        </div>
      </div>

      <Dialog open={isTestModalOpen} onOpenChange={setIsTestModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Send test reminder</DialogTitle>
            <DialogDescription>
              Choose an active employee to receive a sample work log reminder via{" "}
              {data.slackRemindersEnabled && data.slackConfigured
                ? "Slack (with email fallback)"
                : "email"}
              .
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2 py-2">
            <Label htmlFor="test-reminder-employee">Employee</Label>
            {isEmployeesLoading ? (
              <div className="flex items-center gap-2 text-xs text-muted-foreground py-2">
                <IconLoader2 className="size-3.5 animate-spin" />
                <span>Loading employees...</span>
              </div>
            ) : isEmployeesError ? (
              <p className="text-xs text-destructive">
                Failed to load active employees. Please try again.
              </p>
            ) : employees.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                No active employees found.
              </p>
            ) : (
              <Select
                value={selectedEmployeeId}
                onValueChange={setSelectedEmployeeId}
              >
                <SelectTrigger id="test-reminder-employee" className="w-full">
                  <SelectValue placeholder="Select an employee" />
                </SelectTrigger>
                <SelectContent>
                  {employees.map((emp) => (
                    <SelectItem key={emp.id} value={emp.id}>
                      {emp.firstName} {emp.lastName} ({emp.email})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setIsTestModalOpen(false)}
              disabled={testMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              className="gap-1.5"
              disabled={!selectedEmployeeId || testMutation.isPending || isEmployeesLoading}
              onClick={handleSendTest}
            >
              {testMutation.isPending ? (
                <IconLoader2 className="size-3.5 animate-spin" />
              ) : (
                <IconSend className="size-3.5" />
              )}
              <span>Send test</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
