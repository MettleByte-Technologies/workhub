import * as React from "react"
import { useParams, useNavigate, useLocation } from "react-router-dom"
import { IconArrowLeft, IconLoader, IconLoader2, IconSearch } from "@tabler/icons-react"
import { type PaginationState, type SortingState } from "@tanstack/react-table"
import { toast } from "sonner"
import axios from "axios"

import { Button } from "@/components/ui/button"
import { formatWorkDuration } from "@/lib/utils"
import { Input } from "@/components/ui/input"
import { Separator } from "@/components/ui/separator"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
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
  Combobox,
  ComboboxInput,
  ComboboxContent,
  ComboboxList,
  ComboboxItem,
  ComboboxEmpty,
} from "@/components/ui/combobox"

import { useAuth } from "@/hooks/use-auth"
import { useEmployeeDetails, useEmployeeDashboardStats } from "@/features/employees/hooks/use-employees"
import { LeaveTable } from "@/components/leave-table"
import { BulkActionBar } from "@/components/bulk-action-bar"
import {
  useLeaves,
  useDeleteLeave,
  useApproveLeave,
  useRejectLeave,
  useBulkUpdateLeaveStatus,
  useBulkDeleteLeaves,
} from "@/features/leaves/hooks/use-leaves"
import type { Leave } from "@/lib/leaves"
import { WorkLogTable } from "@/components/work-log-table"
import { WorkLogModal } from "@/components/work-log-modal"
import {
  useWorkLogs,
  useDeleteWorkLog,
  useBulkUpdateWorkLogs,
  useBulkDeleteWorkLogs,
} from "@/features/work-logs/hooks/use-work-logs"
import type { WorkLog } from "@/lib/work-logs"
import { PayrollSlipTable } from "@/features/payroll-slips/components/payroll-slip-table"
import { usePayrollSlips, useDownloadPayrollSlip, useBulkDownloadPayrollSlips, useEmailPayrollSlip, useBulkEmailPayrollSlips } from "@/features/payroll-slips/hooks/use-payroll-slips"
import { MonthYearPicker } from "@/components/month-year-picker"
import { DateRangePicker } from "@/components/date-range-picker"
import type { DateRange } from "react-day-picker"

const getErrorMessage = (error: unknown, fallback: string): string => {
  if (axios.isAxiosError(error) && error.response?.data?.error?.message) {
    return error.response.data.error.message
  }
  if (error instanceof Error) {
    return error.message
  }
  return fallback
}

function formatCurrency(amount: number | null | undefined): string {
  if (amount === null || amount === undefined) return "-"
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Math.round(amount))
}

function formatDate(dateStr: string | null | undefined): string {
  if (!dateStr) return "-"
  try {
    const date = new Date(dateStr)
    return date.toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    })
  } catch {
    return dateStr
  }
}

const leaveStatusOptions = [
  { label: "All Requests", value: "all" },
  { label: "Approved", value: "approved" },
  { label: "Pending", value: "pending" },
  { label: "Rejected", value: "rejected" },
]

const workLogStatusOptions = [
  { label: "All Logs", value: "all" },
  { label: "Approved", value: "approved" },
  { label: "Pending", value: "pending" },
  { label: "Rejected", value: "rejected" },
]

export default function EmployeeProfilePage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const location = useLocation()
  const auth = useAuth()
  const isAdmin = auth.status === "authenticated" && auth.user?.role === "admin"

  // Determine active tab based on current pathname
  const activeTab = React.useMemo(() => {
    const pathname = location.pathname
    if (pathname.endsWith("/leaves")) return "leaves"
    if (pathname.endsWith("/payslips")) return "payslips"
    if (pathname.endsWith("/logs")) return "logs"
    return "profile"
  }, [location.pathname])

  const handleTabChange = (value: string) => {
    if (value === "profile") navigate(`/employees/${id}`)
    else if (value === "leaves") navigate(`/employees/${id}/leaves`)
    else if (value === "payslips") navigate(`/employees/${id}/payslips`)
    else if (value === "logs") navigate(`/employees/${id}/logs`)
  }

  const { data: employee, isLoading, error } = useEmployeeDetails(id || null)

  // Leaves state
  const [leaveStatusFilter, setLeaveStatusFilter] = React.useState<string>("all")
  const [leaveMonth, setLeaveMonth] = React.useState<string>("all")
  const [leaveYear, setLeaveYear] = React.useState<string>(String(new Date().getFullYear()))
  const [leaveSearch, setLeaveSearch] = React.useState("")
  const [debouncedLeaveSearch, setDebouncedLeaveSearch] = React.useState("")

  React.useEffect(() => {
    const timer = setTimeout(() => setDebouncedLeaveSearch(leaveSearch), 400)
    return () => clearTimeout(timer)
  }, [leaveSearch])

  const [pagination, setPagination] = React.useState<PaginationState>({
    pageIndex: 0,
    pageSize: 10,
  })
  const [sorting, setSorting] = React.useState<SortingState>([])
  const [rowSelection, setRowSelection] = React.useState<Record<string, boolean>>({})

  // Reset pagination on filter change
  React.useEffect(() => {
    setPagination((prev) => ({ ...prev, pageIndex: 0 }))
    setRowSelection({})
  }, [leaveStatusFilter, leaveMonth, leaveYear, debouncedLeaveSearch])

  const [leaveToDelete, setLeaveToDelete] = React.useState<Leave | null>(null)
  const [leaveToApprove, setLeaveToApprove] = React.useState<Leave | null>(null)
  const [leaveToReject, setLeaveToReject] = React.useState<Leave | null>(null)
  const [isBulkApproveOpen, setIsBulkApproveOpen] = React.useState(false)
  const [isBulkRejectOpen, setIsBulkRejectOpen] = React.useState(false)
  const [isBulkDeleteOpen, setIsBulkDeleteOpen] = React.useState(false)

  const selectedIds = React.useMemo(() => {
    return Object.keys(rowSelection).filter((key) => rowSelection[key])
  }, [rowSelection])

  // Work Logs state
  const [workLogStatusFilter, setWorkLogStatusFilter] = React.useState<string>("all")
  const [workLogDateRange, setWorkLogDateRange] = React.useState<DateRange | null>(null)
  const [workLogSearch, setWorkLogSearch] = React.useState("")
  const [debouncedWorkLogSearch, setDebouncedWorkLogSearch] = React.useState("")

  React.useEffect(() => {
    const timer = setTimeout(() => setDebouncedWorkLogSearch(workLogSearch), 400)
    return () => clearTimeout(timer)
  }, [workLogSearch])

  const [workLogPagination, setWorkLogPagination] = React.useState<PaginationState>({
    pageIndex: 0,
    pageSize: 10,
  })
  const [workLogSorting, setWorkLogSorting] = React.useState<SortingState>([])
  const [workLogRowSelection, setWorkLogRowSelection] = React.useState<Record<string, boolean>>({})

  React.useEffect(() => {
    setWorkLogPagination((prev) => ({ ...prev, pageIndex: 0 }))
    setWorkLogRowSelection({})
  }, [workLogStatusFilter, workLogDateRange, debouncedWorkLogSearch])

  const [selectedWorkLogId, setSelectedWorkLogId] = React.useState<string | null>(null)
  const [isWorkLogModalOpen, setIsWorkLogModalOpen] = React.useState(false)
  const [workLogToApprove, setWorkLogToApprove] = React.useState<WorkLog | null>(null)
  const [workLogToReject, setWorkLogToReject] = React.useState<WorkLog | null>(null)
  const [workLogToDelete, setWorkLogToDelete] = React.useState<WorkLog | null>(null)
  const [isWorkLogBulkApproveOpen, setIsWorkLogBulkApproveOpen] = React.useState(false)
  const [isWorkLogBulkRejectOpen, setIsWorkLogBulkRejectOpen] = React.useState(false)
  const [isWorkLogBulkDeleteOpen, setIsWorkLogBulkDeleteOpen] = React.useState(false)

  const workLogSelectedIds = React.useMemo(() => {
    return Object.keys(workLogRowSelection).filter((key) => workLogRowSelection[key])
  }, [workLogRowSelection])

  // Payroll Slips state
  const [payrollSlipYear, setPayrollSlipYear] = React.useState<number | null>(null)
  const [payrollSlipMonth, setPayrollSlipMonth] = React.useState<number | null>(null)
  const [payrollSlipSorting, setPayrollSlipSorting] = React.useState<SortingState>([])
  const [payrollSlipPagination, setPayrollSlipPagination] = React.useState<PaginationState>({
    pageIndex: 0,
    pageSize: 10,
  })
  const [payrollSlipRowSelection, setPayrollSlipRowSelection] = React.useState<Record<string, boolean>>({})

  React.useEffect(() => {
    setPayrollSlipPagination((prev) => ({ ...prev, pageIndex: 0 }))
    setPayrollSlipRowSelection({})
  }, [payrollSlipYear, payrollSlipMonth, payrollSlipSorting])

  const payrollSlipSelectedIds = React.useMemo(() => {
    return Object.keys(payrollSlipRowSelection).filter((key) => payrollSlipRowSelection[key])
  }, [payrollSlipRowSelection])

  // Query leaves for this employee
  const leavesParams = React.useMemo(
    () => ({
      status: leaveStatusFilter === "all" ? null : leaveStatusFilter,
      employeeId: id || null,
      month: leaveMonth === "all" ? null : Number(leaveMonth),
      year: leaveYear === "all" ? null : Number(leaveYear),
      search: debouncedLeaveSearch || null,
      sortBy: (sorting[0]?.id as any) || null,
      sortOrder: sorting[0] ? ((sorting[0].desc ? "desc" : "asc") as "asc" | "desc") : null,
      limit: pagination.pageSize,
      offset: pagination.pageIndex * pagination.pageSize,
    }),
    [id, leaveStatusFilter, leaveMonth, leaveYear, debouncedLeaveSearch, sorting, pagination]
  )

  const {
    data: leavesData,
    isLoading: isLeavesLoading,
    isFetching: isLeavesFetching,
  } = useLeaves(leavesParams, {
    enabled: !!id && activeTab === "leaves",
  })

  // Query work logs for this employee
  const workLogFromDate = React.useMemo(() => {
    if (!workLogDateRange?.from) return null
    const d = workLogDateRange.from
    const year = d.getFullYear()
    const month = String(d.getMonth() + 1).padStart(2, "0")
    const day = String(d.getDate()).padStart(2, "0")
    return `${year}-${month}-${day}`
  }, [workLogDateRange])

  const workLogToDate = React.useMemo(() => {
    if (!workLogDateRange?.to) return null
    const d = workLogDateRange.to
    const year = d.getFullYear()
    const month = String(d.getMonth() + 1).padStart(2, "0")
    const day = String(d.getDate()).padStart(2, "0")
    return `${year}-${month}-${day}`
  }, [workLogDateRange])

  const workLogsParams = React.useMemo(
    () => ({
      employeeId: id || null,
      status: workLogStatusFilter === "all" ? null : workLogStatusFilter,
      fromDate: workLogFromDate,
      toDate: workLogToDate,
      search: debouncedWorkLogSearch || null,
      sortBy: (workLogSorting[0]?.id as any) || null,
      sortOrder: workLogSorting[0] ? ((workLogSorting[0].desc ? "desc" : "asc") as "asc" | "desc") : null,
      limit: workLogPagination.pageSize,
      offset: workLogPagination.pageIndex * workLogPagination.pageSize,
    }),
    [id, workLogStatusFilter, workLogFromDate, workLogToDate, debouncedWorkLogSearch, workLogSorting, workLogPagination]
  )

  const {
    data: workLogsData,
    isLoading: isWorkLogsLoading,
    isFetching: isWorkLogsFetching,
  } = useWorkLogs(workLogsParams, {
    enabled: !!id && activeTab === "logs",
  })

  const workLogs = React.useMemo(() => workLogsData?.logs ?? [], [workLogsData])
  const totalWorkLogsCount = workLogsData?.total ?? 0

  // Query payroll slips for this employee
  const payrollSlipsParams = React.useMemo(() => ({
    employeeId: id || undefined,
    year: payrollSlipYear || undefined,
    month: payrollSlipMonth || undefined,
    limit: payrollSlipPagination.pageSize,
    offset: payrollSlipPagination.pageIndex * payrollSlipPagination.pageSize,
  }), [id, payrollSlipYear, payrollSlipMonth, payrollSlipPagination])

  const {
    data: payrollSlipsData,
    isLoading: isPayrollSlipsLoading,
  } = usePayrollSlips(payrollSlipsParams, {
    enabled: !!id && activeTab === "payslips",
  })
  
  const payrollSlips = React.useMemo(() => payrollSlipsData?.slips ?? [], [payrollSlipsData])
  const totalPayrollSlipsCount = payrollSlipsData?.total ?? 0

  const downloadSlipMutation = useDownloadPayrollSlip()
  const bulkDownloadSlipsMutation = useBulkDownloadPayrollSlips()
  const emailSlipMutation = useEmailPayrollSlip()
  const bulkEmailSlipsMutation = useBulkEmailPayrollSlips()

  const handleDownloadPayrollSlip = (slip: any) => {
    downloadSlipMutation.mutate(slip.id)
  }

  const handleEmailPayrollSlip = (slip: any) => {
    emailSlipMutation.mutate(slip.id, {
      onSuccess: () => toast.success(`Payslip for ${slip.year}-${slip.month} emailed successfully.`),
      onError: () => toast.error("Failed to email payslip."),
    });
  }

  const handleBulkDownloadPayrollSlips = () => {
    if (payrollSlipSelectedIds.length > 0) {
      bulkDownloadSlipsMutation.mutate(payrollSlipSelectedIds)
    }
  }

  const handleBulkEmailPayrollSlips = () => {
    if (payrollSlipSelectedIds.length > 0) {
      bulkEmailSlipsMutation.mutate(payrollSlipSelectedIds, {
        onSuccess: (data) => {
          if (data.data.failed > 0) {
            toast.warning(`Emailed ${data.data.sent} payslips. Failed to email ${data.data.failed}.`);
          } else {
            toast.success(`Emailed ${data.data.sent} payslips successfully.`);
          }
        },
        onError: () => toast.error("Failed to bulk email payslips."),
      });
    }
  }

  // Quick stats query from backend stored procedure
  const { data: dashboardStats, isLoading: isStatsLoading } = useEmployeeDashboardStats(id || null)

  const leaves = React.useMemo(() => leavesData?.leaves ?? [], [leavesData])
  const totalLeavesCount = leavesData?.total ?? 0

  const deleteLeaveMutation = useDeleteLeave()
  const approveLeaveMutation = useApproveLeave()
  const rejectLeaveMutation = useRejectLeave()
  const bulkUpdateLeaveStatusMutation = useBulkUpdateLeaveStatus()
  const bulkDeleteLeavesMutation = useBulkDeleteLeaves()

  const deleteWorkLogMutation = useDeleteWorkLog()
  const bulkUpdateWorkLogsMutation = useBulkUpdateWorkLogs()
  const bulkDeleteWorkLogsMutation = useBulkDeleteWorkLogs()

  const isActionLoading =
    deleteLeaveMutation.isPending ||
    approveLeaveMutation.isPending ||
    rejectLeaveMutation.isPending ||
    bulkUpdateLeaveStatusMutation.isPending ||
    bulkDeleteLeavesMutation.isPending ||
    deleteWorkLogMutation.isPending ||
    bulkUpdateWorkLogsMutation.isPending ||
    bulkDeleteWorkLogsMutation.isPending

  const handleConfirmDelete = async () => {
    if (!leaveToDelete) return
    try {
      await deleteLeaveMutation.mutateAsync(leaveToDelete.id)
      toast.success("Leave request deleted successfully!")
      setLeaveToDelete(null)
    } catch (error) {
      console.error(error)
      toast.error(getErrorMessage(error, "Failed to delete leave request"))
    }
  }

  const handleConfirmApprove = async () => {
    if (!leaveToApprove) return
    try {
      await approveLeaveMutation.mutateAsync(leaveToApprove.id)
      toast.success("Leave request approved successfully!")
      setLeaveToApprove(null)
    } catch (error) {
      console.error(error)
      toast.error(getErrorMessage(error, "Failed to approve leave request"))
    }
  }

  const handleConfirmReject = async () => {
    if (!leaveToReject) return
    try {
      await rejectLeaveMutation.mutateAsync(leaveToReject.id)
      toast.success("Leave request rejected successfully!")
      setLeaveToReject(null)
    } catch (error) {
      console.error(error)
      toast.error(getErrorMessage(error, "Failed to reject leave request"))
    }
  }

  const handleBulkApprove = async () => {
    if (selectedIds.length === 0) return
    try {
      await bulkUpdateLeaveStatusMutation.mutateAsync({
        ids: selectedIds,
        status: "approved",
      })
      toast.success(`${selectedIds.length} leave requests approved!`)
      setRowSelection({})
      setIsBulkApproveOpen(false)
    } catch (error) {
      console.error(error)
      toast.error(getErrorMessage(error, "Failed to approve selected leaves"))
    }
  }

  const handleBulkReject = async () => {
    if (selectedIds.length === 0) return
    try {
      await bulkUpdateLeaveStatusMutation.mutateAsync({
        ids: selectedIds,
        status: "rejected",
      })
      toast.success(`${selectedIds.length} leave requests rejected!`)
      setRowSelection({})
      setIsBulkRejectOpen(false)
    } catch (error) {
      console.error(error)
      toast.error(getErrorMessage(error, "Failed to reject selected leaves"))
    }
  }

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return
    try {
      await bulkDeleteLeavesMutation.mutateAsync(selectedIds)
      toast.success(`${selectedIds.length} leave requests deleted!`)
      setRowSelection({})
      setIsBulkDeleteOpen(false)
    } catch (error) {
      console.error(error)
      toast.error(getErrorMessage(error, "Failed to delete selected leaves"))
    }
  }

  // Work Log action handlers
  const handleConfirmApproveWorkLog = async () => {
    if (!workLogToApprove) return
    try {
      await bulkUpdateWorkLogsMutation.mutateAsync({
        ids: [workLogToApprove.workLogId],
        action: "approved",
      })
      toast.success("Work log approved successfully!")
      setWorkLogToApprove(null)
    } catch (error) {
      console.error(error)
      toast.error(getErrorMessage(error, "Failed to approve work log"))
    }
  }

  const handleConfirmRejectWorkLog = async () => {
    if (!workLogToReject) return
    try {
      await bulkUpdateWorkLogsMutation.mutateAsync({
        ids: [workLogToReject.workLogId],
        action: "rejected",
      })
      toast.success("Work log rejected successfully!")
      setWorkLogToReject(null)
    } catch (error) {
      console.error(error)
      toast.error(getErrorMessage(error, "Failed to reject work log"))
    }
  }

  const handleConfirmDeleteWorkLog = async () => {
    if (!workLogToDelete) return
    try {
      await deleteWorkLogMutation.mutateAsync(workLogToDelete.workLogId)
      toast.success("Work log deleted successfully!")
      setWorkLogToDelete(null)
    } catch (error) {
      console.error(error)
      toast.error(getErrorMessage(error, "Failed to delete work log"))
    }
  }

  const handleBulkApproveWorkLogs = async () => {
    if (workLogSelectedIds.length === 0) return
    try {
      await bulkUpdateWorkLogsMutation.mutateAsync({
        ids: workLogSelectedIds,
        action: "approved",
      })
      toast.success(`${workLogSelectedIds.length} work logs approved!`)
      setWorkLogRowSelection({})
      setIsWorkLogBulkApproveOpen(false)
    } catch (error) {
      console.error(error)
      toast.error(getErrorMessage(error, "Failed to approve selected work logs"))
    }
  }

  const handleBulkRejectWorkLogs = async () => {
    if (workLogSelectedIds.length === 0) return
    try {
      await bulkUpdateWorkLogsMutation.mutateAsync({
        ids: workLogSelectedIds,
        action: "rejected",
      })
      toast.success(`${workLogSelectedIds.length} work logs rejected!`)
      setWorkLogRowSelection({})
      setIsWorkLogBulkRejectOpen(false)
    } catch (error) {
      console.error(error)
      toast.error(getErrorMessage(error, "Failed to reject selected work logs"))
    }
  }

  const handleBulkDeleteWorkLogs = async () => {
    if (workLogSelectedIds.length === 0) return
    try {
      await bulkDeleteWorkLogsMutation.mutateAsync(workLogSelectedIds)
      toast.success(`${workLogSelectedIds.length} work log${workLogSelectedIds.length === 1 ? "" : "s"} deleted!`)
      setWorkLogRowSelection({})
      setIsWorkLogBulkDeleteOpen(false)
    } catch (error) {
      console.error(error)
      toast.error(getErrorMessage(error, "Failed to delete selected work logs"))
    }
  }

  if (isLoading) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center min-h-[60vh] gap-3 text-muted-foreground">
        <IconLoader className="size-7 animate-spin text-primary" />
        <p className="text-sm font-medium">Loading employee profile...</p>
      </div>
    )
  }

  if (error || !employee) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center min-h-[60vh] gap-4 p-6">
        <div className="text-center">
          <h3 className="text-lg font-bold text-foreground">Employee Not Found</h3>
          <p className="text-sm text-muted-foreground mt-1">
            The requested employee profile could not be found or may have been removed.
          </p>
        </div>
        <Button variant="outline" onClick={() => navigate("/employees")}>
          <IconArrowLeft className="size-4 mr-2" />
          Back to Employees
        </Button>
      </div>
    )
  }

  const initials = `${employee.firstName?.[0] || ""}${employee.lastName?.[0] || ""}`.toUpperCase()
  const isActive = employee.status === "active"

  // Quick stats calculation
  const salaryComponents = employee.components || []
  let calculatedMonthlyGross = 0
  let calculatedMonthlyDeductions = 0
  salaryComponents.forEach((c: any) => {
    if (c.is_informations) return
    const amt = Number(c.amount) || 0
    if (c.category === "addition" && c.schedule === "every_month") {
      calculatedMonthlyGross += amt
    } else if (c.category === "deduction" && c.schedule === "every_month") {
      calculatedMonthlyDeductions += amt
    }
  })
  const calculatedMonthlyPay = Math.max(0, calculatedMonthlyGross - calculatedMonthlyDeductions)

  return (
    <div className="flex flex-1 flex-col min-w-0 p-4 lg:p-6 gap-6 max-w-6xl mx-auto w-full">
      {/* 1. Header Section */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b">
        <div className="flex items-center gap-4">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate("/employees")}
            className="rounded-full shrink-0"
            title="Back to Employees"
          >
            <IconArrowLeft className="size-5" />
          </Button>

          <div className="flex items-center gap-3.5">
            <Avatar className="size-12 sm:size-14 border border-border">
              {employee.photoUrl ? (
                <AvatarImage src={employee.photoUrl} alt={`${employee.firstName} ${employee.lastName}`} />
              ) : null}
              <AvatarFallback className="text-base font-semibold bg-muted text-foreground">
                {initials}
              </AvatarFallback>
            </Avatar>

            <div className="flex flex-col">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                  {employee.firstName} {employee.lastName}
                </h1>
                {employee.employeeId !== null && employee.employeeId !== undefined && (
                  <Badge variant="outline" className="text-xs font-mono font-normal">
                    #{employee.employeeId}
                  </Badge>
                )}
                <Badge
                  variant="outline"
                  className={
                    isActive
                      ? "px-2 text-emerald-600 dark:text-emerald-400 border-emerald-500/30 bg-emerald-500/10 text-xs font-medium"
                      : "px-2 text-muted-foreground border-muted-foreground/30 bg-muted/40 text-xs font-medium"
                  }
                >
                  {isActive ? "Active" : "Inactive"}
                </Badge>
              </div>

              <p className="text-sm text-muted-foreground mt-0.5">
                {employee.designation || "No designation specified"}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Quick Stats Section */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 rounded-xl bg-card border shadow-xs">
          <span className="text-xs font-medium text-muted-foreground block">Leaves</span>
          <div className="text-2xl font-bold tracking-tight text-foreground mt-1">
            {isStatsLoading
              ? "-"
              : `${dashboardStats?.leavesUsedYtd ?? 0}/${dashboardStats?.leavesProvided ?? 0} used`}
          </div>
          <span className="text-xs text-muted-foreground mt-0.5 block">
            {isStatsLoading
              ? "Calculating..."
              : `${dashboardStats?.leavesRemaining ?? 0} days remaining`}
          </span>
        </div>

        <div className="p-4 rounded-xl bg-card border shadow-xs">
          <span className="text-xs font-medium text-muted-foreground block">Active Tasks</span>
          <div className="text-2xl font-bold tracking-tight text-foreground mt-1">
            {isStatsLoading ? "-" : (dashboardStats?.activeTasks ?? 0)}
          </div>
          <span className="text-xs text-muted-foreground mt-0.5 block">Tasks in progress</span>
        </div>

        <div className="p-4 rounded-xl bg-card border shadow-xs">
          <span className="text-xs font-medium text-muted-foreground block">Projects</span>
          <div className="text-2xl font-bold tracking-tight text-foreground mt-1">
            {isStatsLoading ? "-" : (dashboardStats?.assignedProjects ?? 0)}
          </div>
          <span className="text-xs text-muted-foreground mt-0.5 block">Assigned projects</span>
        </div>
      </div>

      {/* 3. Main Content: Column Layout (Tabs on Top, Content Below) */}
      <div className="flex flex-col gap-6">
        <Tabs value={activeTab} onValueChange={handleTabChange} className="w-full flex-col gap-6">
          <div className="border-b">
            <TabsList variant="line" className="h-10">
              <TabsTrigger value="profile">Profile</TabsTrigger>
              <TabsTrigger value="leaves">Leaves</TabsTrigger>
              <TabsTrigger value="payslips">Payslips</TabsTrigger>
              <TabsTrigger value="logs">Work Logs</TabsTrigger>
            </TabsList>
          </div>

          {/* Profile Tab Details */}
          {activeTab === "profile" && (
            <div className="flex flex-col gap-6">
              {/* Personal Information Card */}
              <div className="bg-card flex flex-col gap-4">
                <div className="flex items-center justify-between pb-3">
                  <h2 className="text-base font-semibold text-foreground">Personal Information</h2>
                  <Badge variant="outline" className="text-xs font-normal">
                    {employee.onboardingCompleted ? "Onboarding Completed" : "Onboarding Pending"}
                  </Badge>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-y-4 gap-x-6 text-sm">
                  <div>
                    <span className="text-xs text-muted-foreground block">First Name</span>
                    <span className="font-medium text-foreground mt-0.5 block">{employee.firstName || "-"}</span>
                  </div>

                  <div>
                    <span className="text-xs text-muted-foreground block">Last Name</span>
                    <span className="font-medium text-foreground mt-0.5 block">{employee.lastName || "-"}</span>
                  </div>

                  <div>
                    <span className="text-xs text-muted-foreground block">Email Address</span>
                    <span className="font-medium text-foreground mt-0.5 block">{employee.email || "-"}</span>
                  </div>

                  <div>
                    <span className="text-xs text-muted-foreground block">Phone Number</span>
                    <span className="font-medium text-foreground mt-0.5 block">{employee.phoneNumber || "Not provided"}</span>
                  </div>

                  <div>
                    <span className="text-xs text-muted-foreground block">Date of Birth</span>
                    <span className="font-medium text-foreground mt-0.5 block">{formatDate(employee.dateOfBirth)}</span>
                  </div>

                  <div>
                    <span className="text-xs text-muted-foreground block">Joining Date</span>
                    <span className="font-medium text-foreground mt-0.5 block">{formatDate(employee.joiningDate)}</span>
                  </div>

                  <div>
                    <span className="text-xs text-muted-foreground block">Designation</span>
                    <span className="font-medium text-foreground mt-0.5 block">{employee.designation || "-"}</span>
                  </div>

                  <div>
                    <span className="text-xs text-muted-foreground block">Employee ID</span>
                    <span className="font-medium font-mono text-foreground mt-0.5 block">
                      {employee.employeeId !== null && employee.employeeId !== undefined
                        ? `#${employee.employeeId}`
                        : "-"}
                    </span>
                  </div>

                  <div>
                    <span className="text-xs text-muted-foreground block">PAN Card</span>
                    <span className="font-medium font-mono text-foreground mt-0.5 block">{employee.panCard || "-"}</span>
                  </div>
                </div>
              </div>
              
              <Separator/>
              {/* Banking & Payout Details Card */}
              <div className="bg-card flex flex-col gap-4">
                <div className="pb-3">
                  <h2 className="text-base font-semibold text-foreground">Banking & Payout Details</h2>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-y-4 gap-x-6 text-sm">
                  <div>
                    <span className="text-xs text-muted-foreground block">Bank Account Number</span>
                    <span className="font-medium font-mono text-foreground mt-0.5 block">
                      {employee.bankAccountNo ? employee.bankAccountNo : "Not configured"}
                    </span>
                  </div>

                  <div>
                    <span className="text-xs text-muted-foreground block">IFSC Code / Routing No.</span>
                    <span className="font-medium font-mono text-foreground mt-0.5 block">
                      {employee.ifscCode || "Not provided"}
                    </span>
                  </div>

                  <div>
                    <span className="text-xs text-muted-foreground block">Bank Customer Ref No.</span>
                    <span className="font-medium text-foreground mt-0.5 block">
                      {employee.bankCustomerRefNo || "Not provided"}
                    </span>
                  </div>

                  <div>
                    <span className="text-xs text-muted-foreground block">Beneficiary Name</span>
                    <span className="font-medium text-foreground mt-0.5 block">
                      {employee.beneficiaryName || `${employee.firstName} ${employee.lastName}`}
                    </span>
                  </div>

                  <div>
                    <span className="text-xs text-muted-foreground block">Beneficiary Email</span>
                    <span className="font-medium text-foreground mt-0.5 block">
                      {employee.beneficiaryEmail || employee.email || "-"}
                    </span>
                  </div>

                  <div>
                    <span className="text-xs text-muted-foreground block">Beneficiary Mobile</span>
                    <span className="font-medium text-foreground mt-0.5 block">
                      {employee.beneficiaryMobile || employee.phoneNumber || "-"}
                    </span>
                  </div>
                </div>
              </div>
              <Separator/>
              {/* Salary & Compensation Structure Card */}
              <div className="bg-card flex flex-col gap-4">
                <div className="flex items-center justify-between pb-3">
                  <h2 className="text-base font-semibold text-foreground">Salary & Compensation</h2>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">Annual CTC:</span>
                    <span className="font-bold font-mono text-sm text-foreground">
                      {formatCurrency(employee.salary)}
                    </span>
                  </div>
                </div>

                {/* Summary boxes */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-lg bg-muted/40 border">
                  <div className="flex flex-col">
                    <span className="text-xs text-muted-foreground">Monthly Take-Home (Full Attendance)</span>
                    <span className="text-lg font-bold font-mono text-foreground mt-0.5">
                      {formatCurrency(calculatedMonthlyPay)}
                    </span>
                  </div>
                  <div className="flex flex-col sm:border-l sm:pl-3 border-t sm:border-t-0 pt-2 sm:pt-0">
                    <span className="text-xs text-muted-foreground">Annual Compensation</span>
                    <span className="text-lg font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-0.5">
                      {formatCurrency(employee.salary)}
                    </span>
                  </div>
                </div>

                {/* Components breakdown table */}
                <div className="border rounded-lg overflow-hidden mt-1">
                  <Table>
                    <TableHeader className="bg-muted/50">
                      <TableRow>
                        <TableHead className="py-2.5 text-xs font-semibold">Component</TableHead>
                        <TableHead className="py-2.5 text-xs font-semibold">Schedule</TableHead>
                        <TableHead className="py-2.5 text-xs font-semibold">Category</TableHead>
                        <TableHead className="py-2.5 text-xs font-semibold text-right">Amount</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {salaryComponents.length > 0 ? (
                        salaryComponents.map((comp: any) => {
                          const isAddition = comp.category === "addition"
                          const scheduleLabel = comp.schedule === "annual" ? "Annual" : "Monthly"
                          const typeLabel = isAddition ? "Addition" : "Deduction"

                          return (
                            <TableRow key={comp.componentId}>
                              <TableCell className="py-2.5 text-xs font-medium text-foreground">
                                {comp.name}
                              </TableCell>
                              <TableCell className="py-2.5 text-xs">
                                <Badge variant="outline" className="text-[11px] h-5 px-1.5 font-normal">
                                  {scheduleLabel}
                                </Badge>
                              </TableCell>
                              <TableCell className="py-2.5 text-xs">
                                <Badge
                                  variant="secondary"
                                  className={
                                    isAddition
                                      ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 text-[11px] h-5 px-1.5 font-normal"
                                      : "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20 text-[11px] h-5 px-1.5 font-normal"
                                  }
                                >
                                  {typeLabel}
                                </Badge>
                              </TableCell>
                              <TableCell className="py-2.5 text-xs font-mono font-medium text-right text-foreground">
                                {formatCurrency(comp.amount)}
                              </TableCell>
                            </TableRow>
                          )
                        })
                      ) : (
                        <TableRow>
                          <TableCell colSpan={4} className="py-4 text-center text-xs text-muted-foreground">
                            No salary components configured for this employee.
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </div>
              </div>
            </div>
          )}

          {/* Leaves Tab */}
          {activeTab === "leaves" && (
            <div className="flex flex-col gap-4">
              {/* Filters Bar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3">
                  <Combobox
                    items={leaveStatusOptions}
                    value={leaveStatusFilter}
                    onValueChange={(selected) => setLeaveStatusFilter(selected ?? "all")}
                    itemToStringLabel={(item) =>
                      leaveStatusOptions.find((o) => o.value === item)?.label ?? ""
                    }
                  >
                    <ComboboxInput placeholder="Select status..." className="w-36" />
                    <ComboboxContent>
                      <ComboboxList>
                        {(status: { label: string; value: string }) => (
                          <ComboboxItem key={status.value} value={status.value}>
                            {status.label}
                          </ComboboxItem>
                        )}
                      </ComboboxList>
                      <ComboboxEmpty>No status found.</ComboboxEmpty>
                    </ComboboxContent>
                  </Combobox>

                  {/* Month Filter */}
                  <div className="w-36">
                    <Select value={leaveMonth} onValueChange={setLeaveMonth}>
                      <SelectTrigger id="leave-month-filter" className="w-full">
                        <SelectValue placeholder="All Months" />
                      </SelectTrigger>
                      <SelectContent side="bottom">
                        <SelectItem value="all">All Months</SelectItem>
                        <SelectItem value="1">January</SelectItem>
                        <SelectItem value="2">February</SelectItem>
                        <SelectItem value="3">March</SelectItem>
                        <SelectItem value="4">April</SelectItem>
                        <SelectItem value="5">May</SelectItem>
                        <SelectItem value="6">June</SelectItem>
                        <SelectItem value="7">July</SelectItem>
                        <SelectItem value="8">August</SelectItem>
                        <SelectItem value="9">September</SelectItem>
                        <SelectItem value="10">October</SelectItem>
                        <SelectItem value="11">November</SelectItem>
                        <SelectItem value="12">December</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Year Filter */}
                  <div className="w-28">
                    <Select value={leaveYear} onValueChange={setLeaveYear}>
                      <SelectTrigger id="leave-year-filter" className="w-full">
                        <SelectValue placeholder="Year" />
                      </SelectTrigger>
                      <SelectContent side="bottom">
                        <SelectItem value="all">All Years</SelectItem>
                        {Array.from({ length: 6 }, (_, i) => new Date().getFullYear() - i).map((yr) => (
                          <SelectItem key={yr} value={String(yr)}>
                            {yr}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* Search */}
                <div className="relative w-full sm:w-64 sm:ml-auto">
                  <IconSearch className="absolute left-2.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                  <Input
                    placeholder="Search reason..."
                    value={leaveSearch}
                    onChange={(e) => setLeaveSearch(e.target.value)}
                    className="pl-8 h-9"
                  />
                </div>
              </div>

              {/* Leave Table */}
              <div className="pb-6 min-w-0 w-full overflow-hidden">
                {isLeavesLoading ? (
                  <div className="flex h-32 items-center justify-center text-muted-foreground gap-2">
                    <IconLoader className="size-4 animate-spin" />
                    <span className="text-sm">Loading leave records...</span>
                  </div>
                ) : (
                  <div className={isLeavesFetching ? "opacity-60 pointer-events-none transition-opacity duration-200" : "transition-opacity duration-200"}>
                    <LeaveTable
                      data={leaves}
                      totalCount={totalLeavesCount}
                      pagination={pagination}
                      onPaginationChange={setPagination}
                      sorting={sorting}
                      onSortingChange={setSorting}
                      isAdmin={isAdmin}
                      showEmployeeColumn={false}
                      disablePadding={true}
                      hideViewOptions={true}
                      onDelete={setLeaveToDelete}
                      onApprove={setLeaveToApprove}
                      onReject={setLeaveToReject}
                      rowSelection={rowSelection}
                      onRowSelectionChange={setRowSelection}
                    />
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Payslips Tab */}
          {activeTab === "payslips" && (
            <div className="flex flex-col gap-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <MonthYearPicker
                    value={
                      payrollSlipYear && payrollSlipMonth
                        ? new Date(payrollSlipYear, payrollSlipMonth - 1)
                        : undefined
                    }
                    onChange={(date) => {
                      if (date) {
                        setPayrollSlipYear(date.getFullYear());
                        setPayrollSlipMonth(date.getMonth() + 1);
                      } else {
                        setPayrollSlipYear(null);
                        setPayrollSlipMonth(null);
                      }
                    }}
                    placeholder="Filter by month"
                  />
                  {(payrollSlipYear || payrollSlipMonth) && (
                    <Button
                      variant="ghost"
                      onClick={() => {
                        setPayrollSlipYear(null);
                        setPayrollSlipMonth(null);
                      }}
                      className="h-9 px-2 text-muted-foreground"
                    >
                      Clear
                    </Button>
                  )}
                </div>
              </div>

              {isPayrollSlipsLoading ? (
                <div className="flex justify-center p-8">Loading payslips...</div>
              ) : (
                <PayrollSlipTable
                  data={payrollSlips}
                  totalCount={totalPayrollSlipsCount}
                  pagination={payrollSlipPagination}
                  onPaginationChange={setPayrollSlipPagination}
                  sorting={payrollSlipSorting}
                  onSortingChange={setPayrollSlipSorting}
                  isAdmin={isAdmin}
                  onDownload={handleDownloadPayrollSlip}
                  onEmail={handleEmailPayrollSlip}
                  rowSelection={payrollSlipRowSelection}
                  onRowSelectionChange={setPayrollSlipRowSelection}
                />
              )}
            </div>
          )}

          {/* Work Logs Tab */}
          {activeTab === "logs" && (
            <div className="flex flex-col gap-4">
              {/* Filters Bar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3">
                  <Combobox
                    items={workLogStatusOptions}
                    value={workLogStatusFilter}
                    onValueChange={(selected) => setWorkLogStatusFilter(selected ?? "all")}
                    itemToStringLabel={(item) =>
                      workLogStatusOptions.find((o) => o.value === item)?.label ?? ""
                    }
                  >
                    <ComboboxInput placeholder="Select status..." className="w-36" />
                    <ComboboxContent>
                      <ComboboxList>
                        {(status: { label: string; value: string }) => (
                          <ComboboxItem key={status.value} value={status.value}>
                            {status.label}
                          </ComboboxItem>
                        )}
                      </ComboboxList>
                      <ComboboxEmpty>No status found.</ComboboxEmpty>
                    </ComboboxContent>
                  </Combobox>

                  {/* Date Range Picker */}
                  <div className="w-60">
                    <DateRangePicker
                      value={workLogDateRange}
                      onChange={(range) => setWorkLogDateRange(range || null)}
                    />
                  </div>
                </div>

                {/* Search */}
                <div className="relative w-full sm:w-64 sm:ml-auto">
                  <IconSearch className="absolute left-2.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                  <Input
                    placeholder="Search summary..."
                    value={workLogSearch}
                    onChange={(e) => setWorkLogSearch(e.target.value)}
                    className="pl-8 h-9"
                  />
                </div>
              </div>

              {/* Work Logs Table */}
              <div className="pb-6 min-w-0 w-full overflow-hidden">
                {isWorkLogsLoading ? (
                  <div className="flex h-32 items-center justify-center text-muted-foreground gap-2">
                    <IconLoader className="size-4 animate-spin" />
                    <span className="text-sm">Loading work logs...</span>
                  </div>
                ) : (
                  <div className={isWorkLogsFetching ? "opacity-60 pointer-events-none transition-opacity duration-200" : "transition-opacity duration-200"}>
                    <WorkLogTable
                      data={workLogs}
                      totalCount={totalWorkLogsCount}
                      pagination={workLogPagination}
                      onPaginationChange={setWorkLogPagination}
                      sorting={workLogSorting}
                      onSortingChange={setWorkLogSorting}
                      isAdmin={isAdmin}
                      showEmployeeColumn={false}
                      disablePadding={true}
                      hideViewOptions={true}
                      onView={(log) => {
                        setSelectedWorkLogId(log.workLogId)
                        setIsWorkLogModalOpen(true)
                      }}
                      onApprove={(log) => setWorkLogToApprove(log)}
                      onReject={(log) => setWorkLogToReject(log)}
                      onDelete={(log) => setWorkLogToDelete(log)}
                      rowSelection={workLogRowSelection}
                      onRowSelectionChange={setWorkLogRowSelection}
                    />
                  </div>
                )}
              </div>
            </div>
          )}
        </Tabs>
      </div>

      {/* Delete Confirmation Modal (Leaves) */}
      <Dialog open={!!leaveToDelete} onOpenChange={(open) => !open && setLeaveToDelete(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Cancel Leave Request</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this leave request? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setLeaveToDelete(null)}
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

      {/* Approve Confirmation Modal (Leaves) */}
      <Dialog open={!!leaveToApprove} onOpenChange={(open) => !open && setLeaveToApprove(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Approve Leave Request</DialogTitle>
            <DialogDescription>
              Are you sure you want to approve the leave request for {leaveToApprove?.totalDays} days?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setLeaveToApprove(null)}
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

      {/* Reject Confirmation Modal (Leaves) */}
      <Dialog open={!!leaveToReject} onOpenChange={(open) => !open && setLeaveToReject(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Reject Leave Request</DialogTitle>
            <DialogDescription>
              Are you sure you want to reject this leave request?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setLeaveToReject(null)}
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

      {/* Floating Bulk Action Bar (Leaves) */}
      <BulkActionBar
        show={isAdmin && activeTab === "leaves" && selectedIds.length > 0}
        selectedCount={selectedIds.length}
        entityName="request"
      >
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

      {/* Bulk Approve Confirmation Modal (Leaves) */}
      <Dialog open={isBulkApproveOpen} onOpenChange={(open) => !open && setIsBulkApproveOpen(false)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Bulk Approve Leave Requests</DialogTitle>
            <DialogDescription>
              Are you sure you want to approve all the <strong>{selectedIds.length}</strong> selected leave requests?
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
              onClick={handleBulkApprove}
              disabled={isActionLoading}
              className="bg-green-600 hover:bg-green-700 text-white"
            >
              {isActionLoading ? "Processing..." : "Approve All"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Bulk Reject Confirmation Modal (Leaves) */}
      <Dialog open={isBulkRejectOpen} onOpenChange={(open) => !open && setIsBulkRejectOpen(false)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Bulk Reject Leave Requests</DialogTitle>
            <DialogDescription>
              Are you sure you want to reject all the <strong>{selectedIds.length}</strong> selected leave requests?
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
              onClick={handleBulkReject}
              disabled={isActionLoading}
            >
              {isActionLoading ? "Processing..." : "Reject All"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Bulk Delete Confirmation Modal (Leaves) */}
      <Dialog open={isBulkDeleteOpen} onOpenChange={(open) => !open && setIsBulkDeleteOpen(false)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Bulk Delete Leave Requests</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete all the <strong>{selectedIds.length}</strong> selected leave requests?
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
              onClick={handleBulkDelete}
              disabled={isActionLoading}
            >
              {isActionLoading ? "Processing..." : "Delete All"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Work Log View Details Modal */}
      {selectedWorkLogId && (
        <WorkLogModal
          open={isWorkLogModalOpen}
          onOpenChange={setIsWorkLogModalOpen}
          mode="view"
          workLogId={selectedWorkLogId}
          onSuccess={() => {}}
        />
      )}

      {/* Approve Confirmation Modal (Work Log) */}
      <Dialog open={!!workLogToApprove} onOpenChange={(open) => !open && setWorkLogToApprove(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Approve Work Log</DialogTitle>
            <DialogDescription>
              Are you sure you want to approve this work log for {formatWorkDuration(workLogToApprove?.workedHours)} on {workLogToApprove?.logDate}?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setWorkLogToApprove(null)}
              disabled={isActionLoading}
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={handleConfirmApproveWorkLog}
              disabled={isActionLoading}
              className="bg-green-600 hover:bg-green-700 text-white"
            >
              {isActionLoading ? "Processing..." : "Approve"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reject Confirmation Modal (Work Log) */}
      <Dialog open={!!workLogToReject} onOpenChange={(open) => !open && setWorkLogToReject(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Reject Work Log</DialogTitle>
            <DialogDescription>
              Are you sure you want to reject this work log?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setWorkLogToReject(null)}
              disabled={isActionLoading}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleConfirmRejectWorkLog}
              disabled={isActionLoading}
            >
              {isActionLoading ? "Processing..." : "Reject"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Modal (Work Log) */}
      <Dialog open={!!workLogToDelete} onOpenChange={(open) => !open && setWorkLogToDelete(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete Work Log</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this work log? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setWorkLogToDelete(null)}
              disabled={isActionLoading}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleConfirmDeleteWorkLog}
              disabled={isActionLoading}
            >
              {isActionLoading ? "Processing..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Floating Bulk Action Bar (Work Logs) */}
      <BulkActionBar
        show={activeTab === "logs" && workLogSelectedIds.length > 0}
        selectedCount={workLogSelectedIds.length}
        entityName="work log"
      >
        {isAdmin && (
          <>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setIsWorkLogBulkRejectOpen(true)}
              disabled={isActionLoading}
              className="border-destructive/30 text-destructive hover:bg-destructive/10 h-8 rounded-full"
            >
              Reject Selected
            </Button>
            <Button
              size="sm"
              onClick={() => setIsWorkLogBulkApproveOpen(true)}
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
          onClick={() => setIsWorkLogBulkDeleteOpen(true)}
          disabled={isActionLoading}
          className="h-8 rounded-full"
        >
          Delete Selected
        </Button>
      </BulkActionBar>

      {/* Floating Bulk Action Bar (Payroll Slips) */}
      <BulkActionBar
        show={activeTab === "payslips" && payrollSlipSelectedIds.length > 0}
        selectedCount={payrollSlipSelectedIds.length}
        entityName="payslip"
      >
        <Button
          size="sm"
          variant="outline"
          onClick={handleBulkEmailPayrollSlips}
          disabled={bulkEmailSlipsMutation.isPending}
          className="h-8 rounded-full"
        >
          {bulkEmailSlipsMutation.isPending ? (
            <><IconLoader2 className="mr-2 size-4 animate-spin" /> Mailing...</>
          ) : (
            "Mail Selected"
          )}
        </Button>
        <Button
          size="sm"
          onClick={handleBulkDownloadPayrollSlips}
          disabled={bulkDownloadSlipsMutation.isPending}
          className="bg-primary hover:bg-primary/90 text-white h-8 rounded-full"
        >
          {bulkDownloadSlipsMutation.isPending ? (
            <><IconLoader2 className="mr-2 size-4 animate-spin" /> Downloading...</>
          ) : (
            "Download Selected"
          )}
        </Button>
      </BulkActionBar>

      {/* Bulk Approve Confirmation Modal (Work Logs) */}
      <Dialog open={isWorkLogBulkApproveOpen} onOpenChange={(open) => !open && setIsWorkLogBulkApproveOpen(false)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Bulk Approve Work Logs</DialogTitle>
            <DialogDescription>
              Are you sure you want to approve all the <strong>{workLogSelectedIds.length}</strong> selected work logs?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsWorkLogBulkApproveOpen(false)}
              disabled={isActionLoading}
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={handleBulkApproveWorkLogs}
              disabled={isActionLoading}
              className="bg-green-600 hover:bg-green-700 text-white"
            >
              {isActionLoading ? "Processing..." : "Approve All"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Bulk Reject Confirmation Modal (Work Logs) */}
      <Dialog open={isWorkLogBulkRejectOpen} onOpenChange={(open) => !open && setIsWorkLogBulkRejectOpen(false)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Bulk Reject Work Logs</DialogTitle>
            <DialogDescription>
              Are you sure you want to reject all the <strong>{workLogSelectedIds.length}</strong> selected work logs?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsWorkLogBulkRejectOpen(false)}
              disabled={isActionLoading}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleBulkRejectWorkLogs}
              disabled={isActionLoading}
            >
              {isActionLoading ? "Processing..." : "Reject All"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Bulk Delete Confirmation Modal (Work Logs) */}
      <Dialog open={isWorkLogBulkDeleteOpen} onOpenChange={(open) => !open && setIsWorkLogBulkDeleteOpen(false)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete Selected Work Logs</DialogTitle>
            <DialogDescription>
              Are you sure you want to permanently delete all <strong>{workLogSelectedIds.length}</strong> selected work log{workLogSelectedIds.length === 1 ? "" : "s"}? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsWorkLogBulkDeleteOpen(false)}
              disabled={isActionLoading}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleBulkDeleteWorkLogs}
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
