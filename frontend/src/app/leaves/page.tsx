import * as React from "react"
import { useForm, Controller } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { toast } from "sonner"
import axios from "axios"
import { format, differenceInDays, parseISO } from "date-fns"
import { IconPlus, IconUpload, IconSearch } from "@tabler/icons-react"
import { type PaginationState, type SortingState } from "@tanstack/react-table"
import { useNavigate, useLocation } from "react-router-dom"
import { LeaveImportModal } from "@/features/leaves/components/import-modal"
import { EmployeeLeaveKpiCard } from "@/features/leaves/components/employee-leave-kpi-card"
import { AdminLeaveKpiCard } from "@/features/leaves/components/admin-leave-kpi-card"
import {
  LeavesFilterPopover,
  type LeavesFilterValues,
} from "@/features/leaves/components/leaves-filter-popover"

import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Field,
  FieldGroup,
  FieldLabel,
  FieldError,
  FieldSet,
} from "@/components/ui/field"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useAuth } from "@/hooks/use-auth"
import {
  type Leave,
} from "@/lib/leaves"
import { useEmployees } from "@/features/employees/hooks/use-employees"
import {
  useLeaves,
  useLeaveSummary,
  useAdminLeaveSummary,
  useCreateLeave,
  useUpdateLeave,
  useDeleteLeave,
  useApproveLeave,
  useRejectLeave,
  useBulkUpdateLeaveStatus,
  useBulkDeleteLeaves,
} from "@/features/leaves/hooks/use-leaves"
import { DatePicker } from "@/components/date-picker"
import { DateRangePicker } from "@/components/date-range-picker"
import { LeaveTable } from "@/components/leave-table"
import { LeaveAdjustmentTable } from "@/components/leave-adjustment-table"
import { BulkActionBar } from "@/components/bulk-action-bar"
import {
  useLeaveAdjustments,
  useDeleteLeaveAdjustment,
} from "@/features/leave-adjustments/hooks/use-leave-adjustments"
import { AddAdjustmentModal } from "@/features/leave-adjustments/components/add-adjustment-modal"
import type { LeaveAdjustment } from "@/lib/leave-adjustments"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs"
import { leaveFormSchema, type LeaveFormInput } from "@/features/leaves/leaves.schema"
import {
  Combobox,
  ComboboxInput,
  ComboboxContent,
  ComboboxList,
  ComboboxItem,
  ComboboxEmpty,
} from "@/components/ui/combobox"

const getErrorMessage = (error: unknown, fallback: string): string => {
  if (axios.isAxiosError(error) && error.response?.data?.error?.message) {
    return error.response.data.error.message
  }
  if (error instanceof Error) {
    return error.message
  }
  return fallback
}

const calculateDays = (from: Date | null | undefined, to: Date | null | undefined): number => {
  if (!from || !to) return 0
  return Math.max(1, differenceInDays(to, from) + 1)
}

export default function LeavesPage() {
  const auth = useAuth()
  const isAdmin = auth.status === "authenticated" && auth.user?.role === "admin"
  const isEmployee = auth.status === "authenticated" && !isAdmin
  const defaultYear = String(new Date().getFullYear())
  const availableYears = React.useMemo(
    () => Array.from({ length: 6 }, (_, i) => new Date().getFullYear() - i),
    []
  )

  // Filter states
  const [currentFilter, setCurrentFilter] = React.useState<string>("all")
  const [selectedEmployeeId, setSelectedEmployeeId] = React.useState<string>("")
  const [selectedMonth, setSelectedMonth] = React.useState<string>("all")
  const [selectedYear, setSelectedYear] = React.useState<string>(defaultYear)
  const [searchTerm, setSearchTerm] = React.useState("")
  const [debouncedSearchTerm, setDebouncedSearchTerm] = React.useState("")

  // Debounce search
  React.useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearchTerm(searchTerm), 400)
    return () => clearTimeout(timer)
  }, [searchTerm])

  // Table states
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

  const selectedIds = React.useMemo(() => {
    return Object.keys(rowSelection).filter((key) => rowSelection[key])
  }, [rowSelection])

  // Reset page index and selection on filter changes
  React.useEffect(() => {
    setPagination((prev) => ({ ...prev, pageIndex: 0 }))
    setRowSelection({})
  }, [currentFilter, selectedEmployeeId, selectedMonth, selectedYear, debouncedSearchTerm])

  // Dialog / Modal States
  const [isApplyOpen, setIsApplyOpen] = React.useState(false)
  const [isImportOpen, setIsImportOpen] = React.useState(false)
  const [isAddAdjustmentOpen, setIsAddAdjustmentOpen] = React.useState(false)
  const [editLeaveId, setEditLeaveId] = React.useState<string | null>(null)

  // Confirm Actions States
  const [leaveToDelete, setLeaveToDelete] = React.useState<Leave | null>(null)
  const [leaveToApprove, setLeaveToApprove] = React.useState<Leave | null>(null)
  const [leaveToReject, setLeaveToReject] = React.useState<Leave | null>(null)

  const {
    handleSubmit,
    control,
    setValue,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<LeaveFormInput>({
    resolver: zodResolver(leaveFormSchema),
    defaultValues: {
      type: "half",
      singleDate: new Date().toISOString().split("T")[0],
      dateRange: null,
      reason: "",
    },
  })

  const watchType = watch("type")
  const watchDateRange = watch("dateRange")

  const calculatedDaysDisplay = React.useMemo(() => {
    if (watchType === "half") return 0.5
    return calculateDays(watchDateRange?.from, watchDateRange?.to)
  }, [watchType, watchDateRange])

  // --- React Query Hooks ---
  const { data: employeesData, error: employeesError } = useEmployees("active", { enabled: isAdmin })
  const employees = React.useMemo(() => employeesData ?? [], [employeesData])

  // Employee options  for the combobox filter dropdown
  const employeeOptions : { value: string; label: string }[] = React.useMemo(
    () => [
      { value: "", label: "All Employees" },
      ...employees.map((emp: { id: string; firstName: string; lastName: string }) => ({
        value: emp.id,
        label: `${emp.firstName} ${emp.lastName}`
      }))
    ],
    [employees]
  )

  const leavesParams = React.useMemo(() => ({
    status: currentFilter === "all" ? null : currentFilter,
    employeeId: selectedEmployeeId === "" ? null : selectedEmployeeId,
    month: selectedMonth === "all" ? null : Number(selectedMonth),
    year: selectedYear === "all" ? null : Number(selectedYear),
    search: debouncedSearchTerm || null,
    sortBy: sorting[0]?.id as any || null,
    sortOrder: sorting[0] ? (sorting[0].desc ? "desc" : "asc") as "asc" | "desc" : null,
    limit: pagination.pageSize,
    offset: pagination.pageIndex * pagination.pageSize,
  }), [currentFilter, selectedEmployeeId, selectedMonth, selectedYear, debouncedSearchTerm, sorting, pagination])

  const { data: leavesData, isLoading: isLeavesLoading, isFetching: isLeavesFetching, error: leavesError } = useLeaves(leavesParams)
  const leaves = React.useMemo(() => leavesData?.leaves ?? [], [leavesData])
  const totalCount = leavesData?.total ?? 0
  const isLoading = isLeavesLoading

  // --- Routing & Tab State ---
  const navigate = useNavigate()
  const location = useLocation()
  const isAdjustmentRoute =
    location.pathname.startsWith("/leave/adjustments") ||
    location.pathname.startsWith("/leaves/adjustments")
  const activeTab = isAdjustmentRoute ? "adjustments" : "leaves"

  // --- Employee & Admin KPI Summary Queries ---
  const kpiYear =
    selectedYear === "all" ? new Date().getFullYear() : Number(selectedYear)

  const { data: leaveSummary, isLoading: isKpiLoading } = useLeaveSummary(
    kpiYear,
    { enabled: isEmployee && activeTab === "leaves" }
  )

  const adminKpiParams = React.useMemo(
    () => ({
      year: kpiYear,
      month: selectedMonth === "all" ? null : Number(selectedMonth),
      employeeId: selectedEmployeeId === "" ? null : selectedEmployeeId,
    }),
    [kpiYear, selectedMonth, selectedEmployeeId]
  )

  const { data: adminLeaveSummary, isLoading: isAdminKpiLoading } =
    useAdminLeaveSummary(adminKpiParams, {
      enabled: isAdmin && activeTab === "leaves",
    })

  const selectedEmployeeName = React.useMemo(() => {
    if (!selectedEmployeeId) return null
    const match = employees.find(
      (emp: { id: string; firstName: string; lastName: string }) =>
        emp.id === selectedEmployeeId
    )
    return match ? `${match.firstName} ${match.lastName}` : null
  }, [employees, selectedEmployeeId])

  const filterValues: LeavesFilterValues = React.useMemo(
    () => ({
      status: currentFilter,
      employeeId: selectedEmployeeId,
      month: selectedMonth,
      year: selectedYear,
    }),
    [currentFilter, selectedEmployeeId, selectedMonth, selectedYear]
  )

  const handleApplyFilters = (next: LeavesFilterValues) => {
    setCurrentFilter(next.status)
    setSelectedEmployeeId(next.employeeId)
    setSelectedMonth(next.month)
    setSelectedYear(next.year)
  }

  const handleClearFilters = () => {
    setCurrentFilter("all")
    setSelectedEmployeeId("")
    setSelectedMonth("all")
    setSelectedYear(defaultYear)
  }

  const handleTabChange = (value: string) => {
    if (value === "adjustments") {
      navigate("/leave/adjustments")
    } else {
      navigate("/leave")
    }
  }

  // --- Leave Adjustment Tab States ---
  const [adjustmentEmployeeId, setAdjustmentEmployeeId] = React.useState<string>("")
  const [adjustmentYear, setAdjustmentYear] = React.useState<string>(String(new Date().getFullYear()))

  const adjustmentEmployeeOptions = React.useMemo(
    () => [
      { value: "", label: "All Employees" },
      ...employees.map((emp: { id: string; firstName: string; lastName: string }) => ({
        value: emp.id,
        label: `${emp.firstName} ${emp.lastName}`,
      })),
    ],
    [employees]
  )

  const {
    data: adjustmentsData,
    isLoading: isAdjustmentsLoading,
  } = useLeaveAdjustments(
    {
      employeeId: isAdmin ? (adjustmentEmployeeId || null) : null,
      year: adjustmentYear ? Number(adjustmentYear) : null,
    },
    { enabled: activeTab === "adjustments" }
  )
  const adjustments = adjustmentsData ?? []

  const [editingAdjustment, setEditingAdjustment] = React.useState<LeaveAdjustment | null>(null)
  const [adjustmentToDelete, setAdjustmentToDelete] = React.useState<LeaveAdjustment | null>(null)

  const deleteAdjustmentMutation = useDeleteLeaveAdjustment()

  const createLeaveMutation = useCreateLeave()
  const updateLeaveMutation = useUpdateLeave()
  const deleteLeaveMutation = useDeleteLeave()
  const approveLeaveMutation = useApproveLeave()
  const rejectLeaveMutation = useRejectLeave()
  const bulkUpdateLeaveStatusMutation = useBulkUpdateLeaveStatus()
  const bulkDeleteLeavesMutation = useBulkDeleteLeaves()

  const isActionLoading =
    deleteLeaveMutation.isPending ||
    approveLeaveMutation.isPending ||
    rejectLeaveMutation.isPending ||
    bulkUpdateLeaveStatusMutation.isPending ||
    bulkDeleteLeavesMutation.isPending

  // --- Error Toast Effects ---
  React.useEffect(() => {
    if (leavesError) {
      console.error("Failed to load leave requests:", leavesError)
      toast.error("Failed to load leave requests")
    }
  }, [leavesError])

  React.useEffect(() => {
    if (employeesError) {
      console.error("Failed to load employees list:", employeesError)
    }
  }, [employeesError])

  const handleOpenApply = () => {
    setEditLeaveId(null)
    reset({
      type: "half",
      singleDate: new Date().toISOString().split("T")[0],
      dateRange: null,
      reason: "",
    })
    setIsApplyOpen(true)
  }

  const handleOpenEdit = (leave: Leave) => {
    setEditLeaveId(leave.id)
    const isHalf = leave.totalDays === 0.5
    reset({
      type: isHalf ? "half" : "full",
      singleDate: isHalf ? leave.fromDate : "",
      dateRange: isHalf
        ? null
        : {
          from: parseISO(leave.fromDate),
          to: parseISO(leave.toDate),
        },
      reason: leave.reason || "",
    })
    setIsApplyOpen(true)
  }

  const onFormSubmit = async (data: LeaveFormInput) => {
    try {
      const isHalf = data.type === "half"
      const fromDate = isHalf ? data.singleDate! : format(data.dateRange!.from!, "yyyy-MM-dd")
      const toDate = isHalf ? data.singleDate! : format(data.dateRange!.to!, "yyyy-MM-dd")
      const totalDays = isHalf ? 0.5 : calculateDays(data.dateRange!.from, data.dateRange!.to)

      const payload = {
        fromDate,
        toDate,
        totalDays,
        reason: data.reason || null,
      }

      if (editLeaveId) {
        await updateLeaveMutation.mutateAsync({ id: editLeaveId, payload })
        toast.success("Leave request updated successfully!")
      } else {
        await createLeaveMutation.mutateAsync(payload)
        toast.success("Leave request submitted successfully!")
      }
      setIsApplyOpen(false)
    } catch (error) {
      console.error(error)
      toast.error(getErrorMessage(error, "Failed to submit leave request"))
    }
  }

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

  const handleConfirmBulkApprove = async () => {
    try {
      await bulkUpdateLeaveStatusMutation.mutateAsync({ ids: selectedIds, status: "approved" })
      toast.success(`Successfully approved ${selectedIds.length} leave requests!`)
      setRowSelection({})
      setIsBulkApproveOpen(false)
    } catch (error) {
      console.error(error)
      toast.error(getErrorMessage(error, "Failed to bulk approve leave requests"))
    }
  }

  const handleConfirmBulkReject = async () => {
    try {
      await bulkUpdateLeaveStatusMutation.mutateAsync({ ids: selectedIds, status: "rejected" })
      toast.success(`Successfully rejected ${selectedIds.length} leave requests!`)
      setRowSelection({})
      setIsBulkRejectOpen(false)
    } catch (error) {
      console.error(error)
      toast.error(getErrorMessage(error, "Failed to bulk reject leave requests"))
    }
  }

  const handleConfirmBulkDelete = async () => {
    try {
      await bulkDeleteLeavesMutation.mutateAsync(selectedIds)
      toast.success(`Successfully deleted ${selectedIds.length} leave requests!`)
      setRowSelection({})
      setIsBulkDeleteOpen(false)
    } catch (error) {
      console.error(error)
      toast.error(getErrorMessage(error, "Failed to bulk delete leave requests"))
    }
  }

  const handleOpenAddAdjustment = () => {
    setEditingAdjustment(null)
    setIsAddAdjustmentOpen(true)
  }

  const handleOpenEditAdjustment = (adj: LeaveAdjustment) => {
    setEditingAdjustment(adj)
    setIsAddAdjustmentOpen(true)
  }

  const handleConfirmDeleteAdjustment = async () => {
    if (!adjustmentToDelete) return
    try {
      await deleteAdjustmentMutation.mutateAsync(adjustmentToDelete.adjustmentId)
      toast.success("Leave adjustment deleted successfully!")
      setAdjustmentToDelete(null)
    } catch (error) {
      console.error(error)
      toast.error(getErrorMessage(error, "Failed to delete leave adjustment"))
    }
  }

  return (
    <div className="flex flex-1 flex-col min-w-0 w-full overflow-hidden">
      {/* Header Panel */}
      <div className="flex flex-row items-center justify-between gap-4 px-4 lg:px-6 py-4 md:py-6">
        <div className="flex flex-col gap-1 min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="text-2xl font-bold tracking-tight text-foreground">Leaves</h2>
          </div>
          <p className="hidden sm:block text-sm text-muted-foreground">
            {activeTab === "adjustments"
              ? isAdmin
                ? "View monthly leave adjustments, credits, and deductions for employees."
                : "View your monthly leave adjustments, credits, and deductions."
              : isAdmin
              ? "Review, approve, and manage leave requests submitted by employees."
              : "Apply for leaves, track your request status, and cancel pending applications."}
          </p>
        </div>
        {activeTab === "leaves" && (
          isAdmin ? (
            <div className="flex items-center gap-2 shrink-0">
              <Button onClick={() => setIsImportOpen(true)} variant="outline">
                <IconUpload className="size-4 mr-1" />
                <span>Import Leaves</span>
              </Button>
            </div>
          ) : (
            <div className="flex items-center gap-2 shrink-0">
              <Button onClick={handleOpenApply}>
                <IconPlus className="size-4 mr-1" />
                <span>Apply Leave</span>
              </Button>
            </div>
          )
        )}
        {activeTab === "adjustments" && isAdmin && (
          <div className="flex items-center gap-2 shrink-0">
            <Button onClick={handleOpenAddAdjustment}>
              <IconPlus className="size-4 mr-1" />
              <span>Add Leave Adjustment</span>
            </Button>
          </div>
        )}
      </div>

      {/* Role-scoped KPI Summary Card */}
      {isEmployee && activeTab === "leaves" && (
        <div className="px-4 lg:px-6 pb-4">
          <EmployeeLeaveKpiCard
            summary={leaveSummary}
            isLoading={isKpiLoading}
          />
        </div>
      )}
      {isAdmin && activeTab === "leaves" && (
        <div className="px-4 lg:px-6 pb-4">
          <AdminLeaveKpiCard
            summary={adminLeaveSummary}
            selectedEmployeeName={selectedEmployeeName}
            isLoading={isAdminKpiLoading}
          />
        </div>
      )}

      {/* Tabs Container */}
      <Tabs value={activeTab} onValueChange={handleTabChange} className="flex flex-1 flex-col min-w-0 w-full gap-0">
        {activeTab === "adjustments" && (
          <div className="px-4 lg:px-6">
            <TabsList className="w-full md:w-fit">
              <TabsTrigger value="leaves">Leave</TabsTrigger>
              <TabsTrigger value="adjustments">Leave Adjustment</TabsTrigger>
            </TabsList>
          </div>
        )}

        {/* Tab 1: Leave Requests */}
        <TabsContent value="leaves" className="flex flex-col gap-4 min-w-0 w-full">
          {/* Leaves Table Grid with Integrated Responsive Toolbar */}
          <div className="flex-1 pb-6 min-w-0 w-full overflow-hidden">
            {isLoading ? (
              <div className="flex flex-col gap-4 px-4 lg:px-6">
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                  <TabsList className="w-full md:w-fit">
                    <TabsTrigger value="leaves">Leave</TabsTrigger>
                    <TabsTrigger value="adjustments">Leave Adjustment</TabsTrigger>
                  </TabsList>
                  <div className="flex items-center gap-2 md:justify-end">
                    <div className="relative flex-1 md:w-64 md:flex-none">
                      <IconSearch className="absolute left-2.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                      <Input
                        placeholder="Search leaves..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="pl-8 h-9"
                      />
                    </div>
                    <LeavesFilterPopover
                      value={filterValues}
                      defaultYear={defaultYear}
                      years={availableYears}
                      isAdmin={isAdmin}
                      employeeOptions={employeeOptions}
                      onApply={handleApplyFilters}
                      onClear={handleClearFilters}
                    />
                  </div>
                </div>
                <div className="flex h-32 items-center justify-center text-muted-foreground gap-2">
                  <span className="animate-pulse">Loading leave requests...</span>
                </div>
              </div>
            ) : (
              <div className={isLeavesFetching ? "opacity-60 pointer-events-none transition-opacity duration-200" : "transition-opacity duration-200"}>
                <LeaveTable
                  data={leaves}
                  totalCount={totalCount}
                  pagination={pagination}
                  onPaginationChange={setPagination}
                  sorting={sorting}
                  onSortingChange={setSorting}
                  isAdmin={isAdmin}
                  onEdit={handleOpenEdit}
                  onDelete={setLeaveToDelete}
                  onApprove={setLeaveToApprove}
                  onReject={setLeaveToReject}
                  rowSelection={rowSelection}
                  onRowSelectionChange={setRowSelection}
                  toolbarStart={
                    <div className="flex flex-1 flex-col gap-3 lg:flex-row lg:items-center lg:justify-between min-w-0">
                      <TabsList className="w-full md:w-fit shrink-0">
                        <TabsTrigger value="leaves">Leave</TabsTrigger>
                        <TabsTrigger value="adjustments">Leave Adjustment</TabsTrigger>
                      </TabsList>
                      <div className="flex items-center gap-2 md:justify-end lg:ml-auto">
                        <div className="relative flex-1 md:w-64 md:flex-none">
                          <IconSearch className="absolute left-2.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                          <Input
                            placeholder="Search leaves..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="pl-8 h-9"
                          />
                        </div>
                        <LeavesFilterPopover
                          value={filterValues}
                          defaultYear={defaultYear}
                          years={availableYears}
                          isAdmin={isAdmin}
                          employeeOptions={employeeOptions}
                          onApply={handleApplyFilters}
                          onClear={handleClearFilters}
                        />
                      </div>
                    </div>
                  }
                />
              </div>
            )}
          </div>
        </TabsContent>

        {/* Tab 2: Leave Adjustments */}
        <TabsContent value="adjustments" className="flex flex-col gap-4 min-w-0 w-full mt-4">
          {/* Filters Bar */}
          <div className="flex flex-col md:flex-row md:flex-wrap md:items-center justify-left gap-4 px-4 lg:px-6">
            {/* Employee Filter Combobox for Admins */}
            {isAdmin && (
              <div className="w-full md:w-64">
                <Combobox
                  items={adjustmentEmployeeOptions}
                  value={adjustmentEmployeeId}
                  onValueChange={(val) => setAdjustmentEmployeeId(val ? val : "")}
                  itemToStringLabel={(item) =>
                    adjustmentEmployeeOptions.find((o) => o.value === item)?.label ?? ""
                  }
                >
                  <ComboboxInput placeholder="All Employees" />
                  <ComboboxContent>
                    <ComboboxList>
                      {(item: { value: string; label: string }) => (
                        <ComboboxItem key={item.value} value={item.value}>
                          {item.label}
                        </ComboboxItem>
                      )}
                    </ComboboxList>
                    <ComboboxEmpty>No employees found.</ComboboxEmpty>
                  </ComboboxContent>
                </Combobox>
              </div>
            )}

            {/* Year Filter */}
            <div className="w-full md:w-32">
              <Select value={adjustmentYear} onValueChange={setAdjustmentYear}>
                <SelectTrigger id="adjustment-year-filter" className="w-full">
                  <SelectValue placeholder="Year" />
                </SelectTrigger>
                <SelectContent side="bottom">
                  {Array.from({ length: 6 }, (_, i) => new Date().getFullYear() - i).map((yr) => (
                    <SelectItem key={yr} value={String(yr)}>
                      {yr}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Adjustments Table */}
          <div className="flex-1 pb-6 min-w-0 w-full overflow-hidden">
            <LeaveAdjustmentTable
              data={adjustments}
              isLoading={isAdjustmentsLoading}
              showEmployeeColumn={isAdmin && !adjustmentEmployeeId}
              onEdit={handleOpenEditAdjustment}
              onDelete={(adj) => setAdjustmentToDelete(adj)}
            />
          </div>
        </TabsContent>
      </Tabs>

      {/* Apply / Edit Leave Dialog (Employees only) */}
      <Dialog open={isApplyOpen} onOpenChange={setIsApplyOpen}>
        <DialogContent className="sm:max-w-md">
          <form onSubmit={handleSubmit(onFormSubmit)} noValidate>
            <DialogHeader>
              <DialogTitle>{editLeaveId ? "Edit Leave Request" : "Apply for Leave"}</DialogTitle>
              <DialogDescription>
                {editLeaveId
                  ? "Make updates to your pending leave request dates or details."
                  : "Submit a new request for leave approval."}
              </DialogDescription>
            </DialogHeader>

            <FieldGroup className="py-4">
              <FieldSet>
                {/* Leave Type Select */}
                <Field>
                  <FieldLabel htmlFor="leave-type">Leave Type</FieldLabel>
                  <Controller
                    control={control}
                    name="type"
                    render={({ field }) => (
                      <Select
                        value={field.value}
                        onValueChange={(val) => {
                          setValue("type", val as "half" | "full")
                          if (val === "half") {
                            setValue("dateRange", null)
                            setValue("singleDate", new Date().toISOString().split("T")[0])
                          } else {
                            setValue("singleDate", "")
                            setValue("dateRange", null)
                          }
                        }}
                      >
                        <SelectTrigger id="leave-type">
                          <SelectValue placeholder="Select type..." />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="half">Half Day</SelectItem>
                          <SelectItem value="full">Full Day</SelectItem>
                        </SelectContent>
                      </Select>
                    )}
                  />
                </Field>

                {/* Date pickers depending on selection */}
                {watchType === "half" ? (
                  <Controller
                    control={control}
                    name="singleDate"
                    render={({ field }) => (
                      <DatePicker
                        id="single-date"
                        label="Date"
                        placeholder="Pick a date"
                        value={field.value}
                        onChange={(_date, dateStr) => field.onChange(dateStr)}
                        error={errors.singleDate?.message}
                        required
                      />
                    )}
                  />
                ) : (
                  <Field>
                    <FieldLabel htmlFor="date-range">Date Range</FieldLabel>
                    <Controller
                      control={control}
                      name="dateRange"
                      render={({ field }) => (
                        <DateRangePicker
                          value={field.value as any}
                          onChange={(range) => field.onChange(range)}
                        />
                      )}
                    />
                    {errors.dateRange && <FieldError>{errors.dateRange.message}</FieldError>}
                  </Field>
                )}

                {/* Real-time Days Calculation Display */}
                {calculatedDaysDisplay > 0 && (
                  <div className="flex items-center justify-between text-sm py-1.5 px-3 rounded-md bg-muted/40 border">
                    <span className="text-muted-foreground font-medium">Calculated Duration:</span>
                    <Badge variant="secondary" className="font-semibold text-foreground">
                      {calculatedDaysDisplay} {calculatedDaysDisplay === 1 ? "Day" : "Days"}
                    </Badge>
                  </div>
                )}

                {/* Reason Textarea */}
                <Field>
                  <FieldLabel htmlFor="reason">Reason for Leave</FieldLabel>
                  <Controller
                    control={control}
                    name="reason"
                    render={({ field }) => (
                      <textarea
                        id="reason"
                        placeholder="Please describe the reason for your leave application..."
                        rows={3}
                        className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                        value={field.value ?? ""}
                        onChange={field.onChange}
                      />
                    )}
                  />
                  {errors.reason && <FieldError>{errors.reason.message}</FieldError>}
                </Field>
              </FieldSet>
            </FieldGroup>

            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={() => setIsApplyOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? "Submitting..." : editLeaveId ? "Save Changes" : "Apply Leave"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Leave Confirmation (Employees only) */}
      <Dialog open={!!leaveToDelete} onOpenChange={(open) => !open && setLeaveToDelete(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Cancel Leave Request</DialogTitle>
            <DialogDescription>
              Are you sure you want to cancel and delete this leave request? This request is currently pending and has not been processed. This action cannot be undone.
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
              {isActionLoading ? "Processing..." : "Delete Request"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Approve Confirmation Modal (Admins only) */}
      <Dialog open={!!leaveToApprove} onOpenChange={(open) => !open && setLeaveToApprove(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Approve Leave Request</DialogTitle>
            <DialogDescription>
              Are you sure you want to **approve** the leave request submitted by <strong>{leaveToApprove?.firstName} {leaveToApprove?.lastName}</strong> for {leaveToApprove?.totalDays} days?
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
              {isActionLoading ? "Processing..." : "Approve Leave"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reject Confirmation Modal (Admins only) */}
      <Dialog open={!!leaveToReject} onOpenChange={(open) => !open && setLeaveToReject(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Reject Leave Request</DialogTitle>
            <DialogDescription>
              Are you sure you want to **reject** the leave request submitted by <strong>{leaveToReject?.firstName} {leaveToReject?.lastName}</strong>?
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
              {isActionLoading ? "Processing..." : "Reject Leave"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Floating Bulk Action Bar */}
      <BulkActionBar
        show={isAdmin && selectedIds.length > 0}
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

      {/* Bulk Approve Confirmation Modal */}
      <Dialog open={isBulkApproveOpen} onOpenChange={(open) => !open && setIsBulkApproveOpen(false)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Bulk Approve Leave Requests</DialogTitle>
            <DialogDescription>
              Are you sure you want to **approve** all the <strong>{selectedIds.length}</strong> selected leave requests? This action will immediately approve all selected applications.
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

      {/* Bulk Reject Confirmation Modal */}
      <Dialog open={isBulkRejectOpen} onOpenChange={(open) => !open && setIsBulkRejectOpen(false)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Bulk Reject Leave Requests</DialogTitle>
            <DialogDescription>
              Are you sure you want to **reject** all the <strong>{selectedIds.length}</strong> selected leave requests? This action will immediately reject all selected applications.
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

      {/* Bulk Delete Confirmation Modal */}
      <Dialog open={isBulkDeleteOpen} onOpenChange={(open) => !open && setIsBulkDeleteOpen(false)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Bulk Delete Leave Requests</DialogTitle>
            <DialogDescription>
              Are you sure you want to **delete** all the <strong>{selectedIds.length}</strong> selected leave requests? This action will immediately delete all selected applications of any status. This action cannot be undone.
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

      {/* Leave Import Modal (Admin only) */}
      {isAdmin && (
        <LeaveImportModal open={isImportOpen} onOpenChange={setIsImportOpen} />
      )}

      {/* Add / Edit Leave Adjustment Modal (Admin only) */}
      {isAdmin && (
        <AddAdjustmentModal
          open={isAddAdjustmentOpen}
          onOpenChange={(open) => {
            setIsAddAdjustmentOpen(open)
            if (!open) {
              setEditingAdjustment(null)
            }
          }}
          employees={employees}
          adjustment={editingAdjustment}
          currentYear={Number(adjustmentYear)}
        />
      )}

      {/* Delete Leave Adjustment Confirmation Modal */}
      <Dialog
        open={Boolean(adjustmentToDelete)}
        onOpenChange={(open) => !open && setAdjustmentToDelete(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete Leave Adjustment</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this leave adjustment
              {adjustmentToDelete
                ? ` of ${adjustmentToDelete.adjustmentDays > 0 ? "+" : ""}${adjustmentToDelete.adjustmentDays} days for ${adjustmentToDelete.employeeName || "the employee"}`
                : ""}
              ? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setAdjustmentToDelete(null)}
              disabled={deleteAdjustmentMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleConfirmDeleteAdjustment}
              disabled={deleteAdjustmentMutation.isPending}
            >
              {deleteAdjustmentMutation.isPending ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
