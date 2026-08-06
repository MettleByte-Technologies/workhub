import * as React from "react"
import axios from "axios"
import { toast } from "sonner"
import { IconPlus } from "@tabler/icons-react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Tabs,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs"
import { useAuth } from "@/hooks/use-auth"
import { DateRangePicker } from "@/components/date-range-picker"
import type { DateRange } from "react-day-picker"
import {
  getWorkLogs,
  deleteWorkLog,
  bulkUpdateWorkLogs,
  type WorkLog,
} from "@/lib/work-logs"
import { getEmployees, type Employee, getEmployeeProfile } from "@/lib/employees"
import { WorkLogTable } from "@/components/work-log-table"
import { WorkLogModal } from "@/components/work-log-modal"

const getErrorMessage = (error: unknown, fallback: string): string => {
  if (axios.isAxiosError(error) && error.response?.data?.error?.message) {
    return error.response.data.error.message
  }
  if (error instanceof Error) {
    return error.message
  }
  return fallback
}

export default function WorkLogsPage() {
  const auth = useAuth()
  const isAdmin = auth.status === "authenticated" && auth.user.role === "admin"

  const [workLogs, setWorkLogs] = React.useState<WorkLog[]>([])
  const [employees, setEmployees] = React.useState<Employee[]>([])
  const [isLoading, setIsLoading] = React.useState(true)

  // Filters State
  const [statusFilter, setStatusFilter] = React.useState<string>("all")
  const [selectedEmployeeId, setSelectedEmployeeId] = React.useState<string>("all")
  const [dateRange, setDateRange] = React.useState<DateRange | null>(null)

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

  // Selection states
  const [rowSelection, setRowSelection] = React.useState<Record<string, boolean>>({})
  const [isBulkApproveOpen, setIsBulkApproveOpen] = React.useState(false)
  const [isBulkRejectOpen, setIsBulkRejectOpen] = React.useState(false)

  // Modals / Dialogs action states
  const [selectedWorkLogId, setSelectedWorkLogId] = React.useState<string | null>(null)
  const [modalMode, setModalMode] = React.useState<"checkout" | "create" | "edit" | "view">("view")
  const [isModalOpen, setIsModalOpen] = React.useState(false)

  const [logToApprove, setLogToApprove] = React.useState<WorkLog | null>(null)
  const [logToReject, setLogToReject] = React.useState<WorkLog | null>(null)
  const [logToDelete, setLogToDelete] = React.useState<WorkLog | null>(null)
  const [isActionLoading, setIsActionLoading] = React.useState(false)

  const selectedIds = React.useMemo(() => {
    return Object.keys(rowSelection).filter((key) => rowSelection[key])
  }, [rowSelection])

  // Clear row selection on filter change
  React.useEffect(() => {
    setRowSelection({})
  }, [statusFilter, selectedEmployeeId, fromDate, toDate])

  const fetchWorkLogs = React.useCallback(async () => {
    setIsLoading(true)
    try {
      let empIdParam: string | null = null
      if (!isAdmin) {
        const profile = await getEmployeeProfile()
        empIdParam = profile.id
      } else {
        empIdParam = selectedEmployeeId === "all" ? null : selectedEmployeeId
      }

      const { logs } = await getWorkLogs({
        employeeId: empIdParam,
        fromDate: fromDate || null,
        toDate: toDate || null,
        status: statusFilter === "all" ? null : statusFilter,
        limit: 100, // Fetch list for display
        offset: 0,
      })
      setWorkLogs(logs)
    } catch (error) {
      console.error(error)
      toast.error(getErrorMessage(error, "Failed to load work logs"))
    } finally {
      setIsLoading(false)
    }
  }, [isAdmin, selectedEmployeeId, fromDate, toDate, statusFilter])

  const fetchEmployeesList = React.useCallback(async () => {
    if (!isAdmin) return
    try {
      const list = await getEmployees()
      setEmployees(list)
    } catch (error) {
      console.error("Failed to load employees list:", error)
    }
  }, [isAdmin])

  React.useEffect(() => {
    fetchWorkLogs()
  }, [fetchWorkLogs])

  React.useEffect(() => {
    fetchEmployeesList()
  }, [fetchEmployeesList])

  // Action Triggers
  const handleOpenCreate = () => {
    setSelectedWorkLogId(null)
    setModalMode("create")
    setIsModalOpen(true)
  }

  const handleOpenView = (log: WorkLog) => {
    setSelectedWorkLogId(log.workLogId)
    setModalMode("view")
    setIsModalOpen(true)
  }

  const handleOpenEdit = (log: WorkLog) => {
    setSelectedWorkLogId(log.workLogId)
    setModalMode("edit")
    setIsModalOpen(true)
  }

  const handleConfirmApprove = async () => {
    if (!logToApprove) return
    setIsActionLoading(true)
    try {
      await bulkUpdateWorkLogs([logToApprove.workLogId], "approved")
      toast.success("Work log approved successfully!")
      setLogToApprove(null)
      fetchWorkLogs()
    } catch (error) {
      console.error(error)
      toast.error(getErrorMessage(error, "Failed to approve work log"))
    } finally {
      setIsActionLoading(false)
    }
  }

  const handleConfirmReject = async () => {
    if (!logToReject) return
    setIsActionLoading(true)
    try {
      await bulkUpdateWorkLogs([logToReject.workLogId], "rejected")
      toast.success("Work log rejected successfully!")
      setLogToReject(null)
      fetchWorkLogs()
    } catch (error) {
      console.error(error)
      toast.error(getErrorMessage(error, "Failed to reject work log"))
    } finally {
      setIsActionLoading(false)
    }
  }

  const handleConfirmDelete = async () => {
    if (!logToDelete) return
    setIsActionLoading(true)
    try {
      await deleteWorkLog(logToDelete.workLogId)
      toast.success("Work log deleted successfully!")
      setLogToDelete(null)
      fetchWorkLogs()
    } catch (error) {
      console.error(error)
      toast.error(getErrorMessage(error, "Failed to delete work log"))
    } finally {
      setIsActionLoading(false)
    }
  }

  const handleConfirmBulkApprove = async () => {
    if (selectedIds.length === 0) return
    setIsActionLoading(true)
    try {
      await bulkUpdateWorkLogs(selectedIds, "approved")
      toast.success(`Approved ${selectedIds.length} work logs!`)
      setRowSelection({})
      setIsBulkApproveOpen(false)
      fetchWorkLogs()
    } catch (error) {
      console.error(error)
      toast.error(getErrorMessage(error, "Failed to bulk approve work logs"))
    } finally {
      setIsActionLoading(false)
    }
  }

  const handleConfirmBulkReject = async () => {
    if (selectedIds.length === 0) return
    setIsActionLoading(true)
    try {
      await bulkUpdateWorkLogs(selectedIds, "rejected")
      toast.success(`Rejected ${selectedIds.length} work logs!`)
      setRowSelection({})
      setIsBulkRejectOpen(false)
      fetchWorkLogs()
    } catch (error) {
      console.error(error)
      toast.error(getErrorMessage(error, "Failed to bulk reject work logs"))
    } finally {
      setIsActionLoading(false)
    }
  }

  return (
    <div className="flex flex-1 flex-col">
      {/* Header Panel */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 px-4 lg:px-6 py-4 md:py-6">
        <div className="flex flex-col gap-1">
          <h2 className="text-2xl font-bold tracking-tight text-foreground">Work Logs</h2>
          <p className="text-sm text-muted-foreground">
            {isAdmin
              ? "Review, approve, and track tasks completed by employees."
              : "Log your daily shift deliverables and review past work summaries."}
          </p>
        </div>
        {!isAdmin && (
          <div className="flex items-center gap-2">
            <Button onClick={handleOpenCreate} className="w-full md:w-auto">
              <IconPlus className="size-4 mr-1" />
              <span>Create New Log</span>
            </Button>
          </div>
        )}
      </div>

      {/* Tabs and Filters Bar */}
      <div className="flex flex-col gap-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 px-4 lg:px-6">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 w-full md:w-auto">
            <Tabs
              value={statusFilter}
              onValueChange={setStatusFilter}
              className="w-full md:w-auto"
            >
              <TabsList>
                <TabsTrigger value="all">All Logs</TabsTrigger>
                <TabsTrigger value="pending">Pending</TabsTrigger>
                <TabsTrigger value="approved">Approved</TabsTrigger>
                <TabsTrigger value="rejected">Rejected</TabsTrigger>
              </TabsList>
            </Tabs>

            {isAdmin && (
              <Select value={selectedEmployeeId} onValueChange={setSelectedEmployeeId}>
                <SelectTrigger id="employee-filter" size="sm" className="w-full sm:w-48">
                  <SelectValue placeholder="All Employees" />
                </SelectTrigger>
                <SelectContent side="bottom">
                  <SelectItem value="all">All Employees</SelectItem>
                  {employees.map((emp) => (
                    <SelectItem key={emp.id} value={emp.id}>
                      {emp.firstName} {emp.lastName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-2 w-full md:w-auto">
            <DateRangePicker
              value={dateRange}
              onChange={(range) => setDateRange(range || null)}
              className="w-full sm:w-64"
            />
            {dateRange && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setDateRange(null)}
                className="text-xs shrink-0"
              >
                Clear Dates
              </Button>
            )}
          </div>
        </div>

        {/* Data Table */}
        <div className="flex-1 pb-6">
          {isLoading ? (
            <div className="flex h-32 items-center justify-center text-muted-foreground gap-2">
              <span className="animate-pulse">Loading work logs...</span>
            </div>
          ) : (
            <WorkLogTable
              data={workLogs}
              isAdmin={isAdmin}
              onView={handleOpenView}
              onEdit={handleOpenEdit}
              onDelete={setLogToDelete}
              onApprove={setLogToApprove}
              onReject={setLogToReject}
              rowSelection={rowSelection}
              onRowSelectionChange={setRowSelection}
            />
          )}
        </div>
      </div>

      {/* View/Edit/Create Work Log Modal */}
      <WorkLogModal
        open={isModalOpen}
        onOpenChange={setIsModalOpen}
        mode={modalMode}
        workLogId={selectedWorkLogId}
        onSuccess={fetchWorkLogs}
      />

      {/* Single Approve Modal */}
      <Dialog open={!!logToApprove} onOpenChange={(open) => !open && setLogToApprove(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Approve Work Log</DialogTitle>
            <DialogDescription>
              Are you sure you want to approve this work log for{" "}
              <strong>
                {logToApprove?.firstName} {logToApprove?.lastName}
              </strong>{" "}
              on {logToApprove?.logDate}?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setLogToApprove(null)}
              disabled={isActionLoading}
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={handleConfirmApprove}
              disabled={isActionLoading}
              className="bg-green-600 hover:bg-green-700 text-white"
            >
              {isActionLoading ? "Processing..." : "Approve"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Single Reject Modal */}
      <Dialog open={!!logToReject} onOpenChange={(open) => !open && setLogToReject(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Reject Work Log</DialogTitle>
            <DialogDescription>
              Are you sure you want to reject this work log for{" "}
              <strong>
                {logToReject?.firstName} {logToReject?.lastName}
              </strong>{" "}
              on {logToReject?.logDate}?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setLogToReject(null)}
              disabled={isActionLoading}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleConfirmReject}
              disabled={isActionLoading}
            >
              {isActionLoading ? "Processing..." : "Reject"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Single Delete Modal */}
      <Dialog open={!!logToDelete} onOpenChange={(open) => !open && setLogToDelete(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete Work Log</DialogTitle>
            <DialogDescription>
              Are you sure you want to permanently delete this work log for date {logToDelete?.logDate}?
              This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setLogToDelete(null)}
              disabled={isActionLoading}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleConfirmDelete}
              disabled={isActionLoading}
            >
              {isActionLoading ? "Processing..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Floating Bulk Action Bar */}
      {isAdmin && selectedIds.length > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center justify-between gap-6 px-6 py-3 rounded-full border bg-background/95 backdrop-blur-md shadow-2xl animate-in fade-in slide-in-from-bottom-4 duration-300">
          <span className="text-sm font-medium text-foreground whitespace-nowrap">
            <strong className="text-primary">{selectedIds.length}</strong>{" "}
            {selectedIds.length === 1 ? "log" : "logs"} selected
          </span>
          <div className="flex items-center gap-2">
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
          </div>
        </div>
      )}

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
    </div>
  )
}
