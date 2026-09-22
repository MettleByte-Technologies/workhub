import * as React from "react"
import { IconLoader, IconCalendar, IconDownload } from "@tabler/icons-react"
import { toast } from "sonner"
import type { DateRange } from "react-day-picker"
import type { RowSelectionState } from "@tanstack/react-table"

import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { Field, FieldLabel } from "@/components/ui/field"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { DateRangePicker } from "@/components/date-range-picker"
import { ProjectWorkLogTable } from "@/components/project-work-log-table"
import { WorkLogModal } from "@/components/work-log-modal"
import { BulkActionBar } from "@/components/bulk-action-bar"
import { useAuth } from "@/hooks/use-auth"
import { useProjectWorkLogs } from "@/features/projects/hooks/use-projects"
import { useEmployees } from "@/features/employees/hooks/use-employees"
import { useBulkUpdateWorkLogs, useBulkDeleteWorkLogs } from "@/features/work-logs/hooks/use-work-logs"
import { exportProjectWorkLogs } from "@/lib/projects"
import { getErrorMessage } from "@/lib/utils"

interface ProjectLogsTabProps {
  projectId: string
  projectName?: string
}

export function ProjectLogsTab({ projectId, projectName }: ProjectLogsTabProps) {
  const auth = useAuth()
  const isAdmin = auth.status === "authenticated" && auth.user?.role === "admin"

  // Modal State
  const [selectedWorkLogId, setSelectedWorkLogId] = React.useState<string | null>(null)
  const [isWorkLogModalOpen, setIsWorkLogModalOpen] = React.useState(false)

  // Filters State
  const [selectedEmployeeId, setSelectedEmployeeId] = React.useState<string>("all")
  const [dateRange, setDateRange] = React.useState<DateRange | null>(null)

  // Table Row Selection & Bulk Action States
  const [rowSelection, setRowSelection] = React.useState<RowSelectionState>({})
  const selectedIds = React.useMemo(() => Object.keys(rowSelection), [rowSelection])
  const [isBulkApproveOpen, setIsBulkApproveOpen] = React.useState(false)
  const [isBulkRejectOpen, setIsBulkRejectOpen] = React.useState(false)
  const [isBulkDeleteOpen, setIsBulkDeleteOpen] = React.useState(false)

  // Reset row selection when filters change
  React.useEffect(() => {
    setRowSelection({})
  }, [selectedEmployeeId, dateRange])

  // Format dates for backend API
  const fromDate = React.useMemo(() => {
    if (!dateRange?.from) return ""
    const d = dateRange.from
    const year = d.getFullYear()
    const month = String(d.getMonth() + 1).padStart(2, "0")
    const day = String(d.getDate()).padStart(2, "0")
    return `${year}-${month}-${day}`
  }, [dateRange])

  const toDate = React.useMemo(() => {
    if (!dateRange?.to) return ""
    const d = dateRange.to
    const year = d.getFullYear()
    const month = String(d.getMonth() + 1).padStart(2, "0")
    const day = String(d.getDate()).padStart(2, "0")
    return `${year}-${month}-${day}`
  }, [dateRange])

  // --- React Query Hooks ---
  const { data: employeesData } = useEmployees("active")
  const employees = React.useMemo(() => employeesData ?? [], [employeesData])

  const queryParams = React.useMemo(() => ({
    employeeId: selectedEmployeeId === "all" ? null : selectedEmployeeId,
    fromDate: fromDate || null,
    toDate: toDate || null,
    limit: 100,
    offset: 0,
  }), [selectedEmployeeId, fromDate, toDate])

  const {
    data: workLogsData,
    isLoading,
    error: logsError,
  } = useProjectWorkLogs(projectId, queryParams)

  const projectLogs = React.useMemo(() => workLogsData?.workLogs ?? [], [workLogsData])

  const bulkUpdateWorkLogsMutation = useBulkUpdateWorkLogs()
  const bulkDeleteWorkLogsMutation = useBulkDeleteWorkLogs()
  const isActionLoading = bulkUpdateWorkLogsMutation.isPending || bulkDeleteWorkLogsMutation.isPending

  React.useEffect(() => {
    if (logsError) {
      console.error("Failed to load project work logs:", logsError)
      toast.error("Failed to load project work logs")
    }
  }, [logsError])

  const handleConfirmBulkApprove = async () => {
    if (selectedIds.length === 0) return
    try {
      await bulkUpdateWorkLogsMutation.mutateAsync({ ids: selectedIds, action: "approved" })
      toast.success(`Approved ${selectedIds.length} work logs!`)
      setRowSelection({})
      setIsBulkApproveOpen(false)
    } catch (error) {
      console.error(error)
      toast.error(getErrorMessage(error, "Failed to bulk approve work logs"))
    }
  }

  const handleConfirmBulkReject = async () => {
    if (selectedIds.length === 0) return
    try {
      await bulkUpdateWorkLogsMutation.mutateAsync({ ids: selectedIds, action: "rejected" })
      toast.success(`Rejected ${selectedIds.length} work logs!`)
      setRowSelection({})
      setIsBulkRejectOpen(false)
    } catch (error) {
      console.error(error)
      toast.error(getErrorMessage(error, "Failed to bulk reject work logs"))
    }
  }

  const handleConfirmBulkDelete = async () => {
    if (selectedIds.length === 0) return
    try {
      await bulkDeleteWorkLogsMutation.mutateAsync(selectedIds)
      toast.success(`Deleted ${selectedIds.length} work log${selectedIds.length === 1 ? "" : "s"}!`)
      setRowSelection({})
      setIsBulkDeleteOpen(false)
    } catch (error) {
      console.error(error)
      toast.error(getErrorMessage(error, "Failed to delete work logs"))
    }
  }

  const [isExporting, setIsExporting] = React.useState(false)

  const handleExportLogs = async () => {
    try {
      setIsExporting(true)
      const { blob, filename } = await exportProjectWorkLogs(projectId, {
        employeeId: selectedEmployeeId === "all" ? null : selectedEmployeeId,
        fromDate: fromDate || null,
        toDate: toDate || null,
      })

      const sanitizedProjectName = (projectName || "project")
        .trim()
        .toLowerCase()
        .replace(/\s+/g, "_")
        .replace(/[^a-z0-9_-]/g, "")
        .replace(/_+/g, "_")
      const exportDate = new Date().toISOString().slice(0, 10)
      const defaultFilename = `${sanitizedProjectName}_timesheet_${exportDate}.xlsx`

      const url = window.URL.createObjectURL(blob)
      const link = document.createElement("a")
      link.href = url
      link.setAttribute("download", filename || defaultFilename)
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.URL.revokeObjectURL(url)
      toast.success("Work logs exported successfully!")
    } catch (error) {
      console.error("Failed to export work logs:", error)
      toast.error(getErrorMessage(error, "Failed to export work logs"))
    } finally {
      setIsExporting(false)
    }
  }

  const logCount = workLogsData?.total ?? projectLogs.length

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-0.5">
          <h3 className="text-lg font-semibold text-foreground">Project Work Logs</h3>
          <p className="text-xs text-muted-foreground">
            Track employee work submissions and hours logged against this project.
          </p>
        </div>

        {isAdmin && logCount > 0 && (
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportLogs}
            disabled={isExporting}
            className="h-9 gap-1.5 self-start sm:self-auto cursor-pointer"
          >
            {isExporting ? (
              <IconLoader className="size-4 animate-spin" />
            ) : (
              <IconDownload className="size-4" />
            )}
            <span>Export</span>
          </Button>
        )}
      </div>

      <Separator />

      {/* Filters Row */}
      <div className="flex flex-wrap items-end gap-3 p-4 border rounded-lg bg-card text-card-foreground">
        <Field className="w-full sm:w-56">
          <FieldLabel htmlFor="employee-select">Employee</FieldLabel>
          <Select
            value={selectedEmployeeId}
            onValueChange={setSelectedEmployeeId}
          >
            <SelectTrigger id="employee-select" className="h-9 bg-background">
              <SelectValue placeholder="All Employees" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Employees</SelectItem>
              {employees.map((emp) => (
                <SelectItem key={emp.id} value={emp.id}>
                  {emp.firstName} {emp.lastName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>

        <Field className="w-full sm:w-64">
          <FieldLabel htmlFor="date-range">Date Range</FieldLabel>
          <DateRangePicker
            value={dateRange}
            onChange={(range) => setDateRange(range || null)}
          />
        </Field>

        {(selectedEmployeeId !== "all" || dateRange !== null) && (
          <Button
            variant="ghost"
            onClick={() => {
              setSelectedEmployeeId("all")
              setDateRange(null)
            }}
            className="h-9 text-muted-foreground hover:text-foreground shrink-0"
          >
            Reset Filters
          </Button>
        )}
      </div>

      {isLoading ? (
        <div className="flex h-36 items-center justify-center text-muted-foreground gap-2">
          <IconLoader className="size-5 animate-spin" />
          <span>Fetching project work logs...</span>
        </div>
      ) : projectLogs.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-8 text-center text-muted-foreground border border-dashed rounded-lg bg-muted/20">
          <IconCalendar className="size-10 text-muted-foreground/50 mb-2" />
          <h4 className="font-medium text-foreground text-sm">No Work Logs Recorded</h4>
          <p className="text-xs max-w-xs mt-1">
            No work logs match the selected filters under this project.
          </p>
        </div>
      ) : (
        <ProjectWorkLogTable
          data={projectLogs}
          rowSelection={rowSelection}
          onRowSelectionChange={setRowSelection}
          onView={(log) => {
            setSelectedWorkLogId(log.workLogId)
            setIsWorkLogModalOpen(true)
          }}
        />
      )}

      {/* Floating Bulk Action Bar */}
      <BulkActionBar
        show={selectedIds.length > 0}
        selectedCount={selectedIds.length}
        entityName="log"
      >
        {isAdmin && (
          <>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setIsBulkRejectOpen(true)}
              disabled={isActionLoading}
              className="border-destructive/30 text-destructive hover:bg-destructive/10 h-8 rounded-full"
            >
              Reject Selected
            </Button>
            <Button
              size="sm"
              onClick={() => setIsBulkApproveOpen(true)}
              disabled={isActionLoading}
              className="bg-green-600 hover:bg-green-700 text-white h-8 rounded-full"
            >
              Approve Selected
            </Button>
          </>
        )}
        <Button
          size="sm"
          variant="destructive"
          onClick={() => setIsBulkDeleteOpen(true)}
          disabled={isActionLoading}
          className="h-8 rounded-full"
        >
          Delete Selected
        </Button>
      </BulkActionBar>

      {/* Bulk Approve Dialog */}
      <Dialog open={isBulkApproveOpen} onOpenChange={(open) => !open && setIsBulkApproveOpen(false)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Bulk Approve Work Logs</DialogTitle>
            <DialogDescription>
              Are you sure you want to approve all the <strong>{selectedIds.length}</strong> selected work logs?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsBulkApproveOpen(false)}
              disabled={isActionLoading}
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={handleConfirmBulkApprove}
              disabled={isActionLoading}
              className="bg-green-600 hover:bg-green-700 text-white"
            >
              {isActionLoading ? "Processing..." : "Approve All"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Bulk Reject Dialog */}
      <Dialog open={isBulkRejectOpen} onOpenChange={(open) => !open && setIsBulkRejectOpen(false)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Bulk Reject Work Logs</DialogTitle>
            <DialogDescription>
              Are you sure you want to reject all the <strong>{selectedIds.length}</strong> selected work logs?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsBulkRejectOpen(false)}
              disabled={isActionLoading}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleConfirmBulkReject}
              disabled={isActionLoading}
            >
              {isActionLoading ? "Processing..." : "Reject All"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Bulk Delete Dialog */}
      <Dialog open={isBulkDeleteOpen} onOpenChange={(open) => !open && setIsBulkDeleteOpen(false)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete Selected Work Logs</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete all <strong>{selectedIds.length}</strong> selected work logs? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsBulkDeleteOpen(false)}
              disabled={isActionLoading}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleConfirmBulkDelete}
              disabled={isActionLoading}
            >
              {isActionLoading ? "Deleting..." : "Delete Logs"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Work Log View Modal */}
      <WorkLogModal
        open={isWorkLogModalOpen}
        onOpenChange={setIsWorkLogModalOpen}
        workLogId={selectedWorkLogId}
        mode="view"
        onSuccess={() => {}}
      />
    </div>
  )
}
