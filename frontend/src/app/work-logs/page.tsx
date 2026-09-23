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
import { Input } from "@/components/ui/input"
import { useAuth } from "@/hooks/use-auth"
import { DateRangePicker } from "@/components/date-range-picker"
import type { DateRange } from "react-day-picker"
import {
  type WorkLog,
} from "@/lib/work-logs"
import { useEmployees } from "@/features/employees/hooks/use-employees"
import { WorkLogTable } from "@/components/work-log-table"
import { WorkLogModal } from "@/components/work-log-modal"
import { BulkActionBar } from "@/components/bulk-action-bar"
import {
  useWorkLogs,
  useDeleteWorkLog,
  useBulkUpdateWorkLogs,
  useBulkDeleteWorkLogs,
} from "@/features/work-logs/hooks/use-work-logs"
import { useDebounce } from "@/hooks/use-debounce"
import { type PaginationState, type SortingState } from "@tanstack/react-table"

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
  const isAdmin = auth.status === "authenticated" && auth.user?.role === "admin"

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

  // Table Search, Pagination & Sorting States
  const [searchTerm, setSearchTerm] = React.useState("")
  const debouncedSearchTerm = useDebounce(searchTerm, 400)

  const [pagination, setPagination] = React.useState<PaginationState>({
    pageIndex: 0,
    pageSize: 10,
  })

  const [sorting, setSorting] = React.useState<SortingState>([])

  // Selection states
  const [rowSelection, setRowSelection] = React.useState<Record<string, boolean>>({})
  const [isBulkApproveOpen, setIsBulkApproveOpen] = React.useState(false)
  const [isBulkRejectOpen, setIsBulkRejectOpen] = React.useState(false)
  const [isBulkDeleteOpen, setIsBulkDeleteOpen] = React.useState(false)

  // Modals / Dialogs action states
  const [selectedWorkLogId, setSelectedWorkLogId] = React.useState<string | null>(null)
  const [modalMode, setModalMode] = React.useState<"checkout" | "create" | "edit" | "view">("view")
  const [isModalOpen, setIsModalOpen] = React.useState(false)

  const [logToApprove, setLogToApprove] = React.useState<WorkLog | null>(null)
  const [logToReject, setLogToReject] = React.useState<WorkLog | null>(null)
  const [logToDelete, setLogToDelete] = React.useState<WorkLog | null>(null)

  const selectedIds = React.useMemo(() => {
    return Object.keys(rowSelection).filter((key) => rowSelection[key])
  }, [rowSelection])

  // Clear row selection on filter/sort change
  React.useEffect(() => {
    setRowSelection({})
  }, [statusFilter, selectedEmployeeId, fromDate, toDate, debouncedSearchTerm, sorting])

  // Reset page index on filter or search changes
  React.useEffect(() => {
    setPagination((prev) => ({ ...prev, pageIndex: 0 }))
  }, [statusFilter, selectedEmployeeId, fromDate, toDate, debouncedSearchTerm])

  // --- React Query Hooks ---
  const { data: employeesData, error: employeesError } = useEmployees("active", { enabled: isAdmin })
  const employees = React.useMemo(() => employeesData ?? [], [employeesData])

  const empIdParam = React.useMemo(() => {
    if (!isAdmin) {
      return auth.profile?.employeeId || null
    }
    return selectedEmployeeId === "all" ? null : selectedEmployeeId
  }, [isAdmin, selectedEmployeeId, auth.profile])

  const workLogsParams = React.useMemo(() => ({
    employeeId: empIdParam,
    fromDate: fromDate || null,
    toDate: toDate || null,
    status: statusFilter === "all" ? null : statusFilter,
    search: debouncedSearchTerm || null,
    sortBy: sorting[0]?.id as any || null,
    sortOrder: sorting[0] ? (sorting[0].desc ? "desc" : "asc") as "asc" | "desc" : null,
    limit: pagination.pageSize,
    offset: pagination.pageIndex * pagination.pageSize,
  }), [empIdParam, fromDate, toDate, statusFilter, debouncedSearchTerm, sorting, pagination])

  const { data: workLogsData, isLoading: isLogsLoading, isFetching: isLogsFetching, refetch: refetchLogs, error: logsError } = useWorkLogs(
    workLogsParams,
    { enabled: isAdmin || !!auth.profile?.employeeId }
  )
  const workLogs = React.useMemo(() => workLogsData?.logs ?? [], [workLogsData])
  const totalCount = workLogsData?.total ?? 0
  const isLoading = isLogsLoading

  const deleteWorkLogMutation = useDeleteWorkLog()
  const bulkUpdateWorkLogsMutation = useBulkUpdateWorkLogs()
  const bulkDeleteWorkLogsMutation = useBulkDeleteWorkLogs()
  const isActionLoading = deleteWorkLogMutation.isPending || bulkUpdateWorkLogsMutation.isPending || bulkDeleteWorkLogsMutation.isPending

  // --- Error Toast Effects ---
  React.useEffect(() => {
    if (logsError) {
      console.error("Failed to load work logs:", logsError)
      toast.error("Failed to load work logs")
    }
  }, [logsError])

  React.useEffect(() => {
    if (employeesError) {
      console.error("Failed to load employees list:", employeesError)
    }
  }, [employeesError])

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
    try {
      await bulkUpdateWorkLogsMutation.mutateAsync({ ids: [logToApprove.workLogId], action: "approved" })
      toast.success("Work log approved successfully!")
      setLogToApprove(null)
    } catch (error) {
      console.error(error)
      toast.error(getErrorMessage(error, "Failed to approve work log"))
    }
  }

  const handleConfirmReject = async () => {
    if (!logToReject) return
    try {
      await bulkUpdateWorkLogsMutation.mutateAsync({ ids: [logToReject.workLogId], action: "rejected" })
      toast.success("Work log rejected successfully!")
      setLogToReject(null)
    } catch (error) {
      console.error(error)
      toast.error(getErrorMessage(error, "Failed to reject work log"))
    }
  }

  const handleConfirmDelete = async () => {
    if (!logToDelete) return
    try {
      await deleteWorkLogMutation.mutateAsync(logToDelete.workLogId)
      toast.success("Work log deleted successfully!")
      setLogToDelete(null)
    } catch (error) {
      console.error(error)
      toast.error(getErrorMessage(error, "Failed to delete work log"))
    }
  }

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
      toast.error(getErrorMessage(error, "Failed to bulk delete work logs"))
    }
  }

  return (
    <div className="flex flex-1 flex-col min-w-0 w-full overflow-hidden">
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
      <div className="flex flex-col gap-4 min-w-0 w-full">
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
            <Input
              placeholder="Search summary..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full sm:w-48 h-9 bg-background"
            />
            <DateRangePicker
              value={dateRange}
              onChange={(range) => setDateRange(range || null)}
              className="w-full sm:w-60"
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
        <div className="flex-1 pb-6 min-w-0 w-full overflow-hidden">
          {isLoading ? (
            <div className="flex h-32 items-center justify-center text-muted-foreground gap-2">
              <span className="animate-pulse">Loading work logs...</span>
            </div>
          ) : (
            <div className={isLogsFetching ? "opacity-60 pointer-events-none transition-opacity duration-200 min-w-0 w-full overflow-hidden" : "transition-opacity duration-200 min-w-0 w-full overflow-hidden"}>
              <WorkLogTable
                data={workLogs}
                totalCount={totalCount}
                pagination={pagination}
                onPaginationChange={setPagination}
                sorting={sorting}
                onSortingChange={setSorting}
                isAdmin={isAdmin}
                onView={handleOpenView}
                onEdit={handleOpenEdit}
                onDelete={setLogToDelete}
                onApprove={setLogToApprove}
                onReject={setLogToReject}
                rowSelection={rowSelection}
                onRowSelectionChange={setRowSelection}
              />
            </div>
          )}
        </div>
      </div>

      {/* View/Edit/Create Work Log Modal */}
      <WorkLogModal
        open={isModalOpen}
        onOpenChange={setIsModalOpen}
        mode={modalMode}
        workLogId={selectedWorkLogId}
        onSuccess={() => refetchLogs()}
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
              {isAdmin && (logToDelete?.firstName || logToDelete?.lastName) ? (
                <>
                  Are you sure you want to permanently delete this work log for{" "}
                  <strong>
                    {logToDelete.firstName} {logToDelete.lastName}
                  </strong>{" "}
                  on {logToDelete.logDate}? This action cannot be undone.
                </>
              ) : (
                <>
                  Are you sure you want to permanently delete this work log for date {logToDelete?.logDate}?
                  This action cannot be undone.
                </>
              )}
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
              Are you sure you want to permanently delete all <strong>{selectedIds.length}</strong> selected work log{selectedIds.length === 1 ? "" : "s"}? This action cannot be undone.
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
              {isActionLoading ? "Processing..." : "Delete All"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
