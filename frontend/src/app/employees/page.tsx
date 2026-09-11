import * as React from "react"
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
import { Input } from "@/components/ui/input"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

import { type Employee } from "@/lib/employees"
import { EmployeeTable } from "@/components/employee-table"
import { EmployeeModal } from "@/features/employees/components/employee-modal"
import { BulkActionBar } from "@/components/bulk-action-bar"
import {
  useEmployees,
  useResendEmployeeInvite,
  useUpdateEmployeeStatus,
  useDeleteEmployee,
  useBulkDeleteEmployees,
} from "@/features/employees/hooks/use-employees"
import { useAuth } from "@/hooks/use-auth"
import { useDebounce } from "@/hooks/use-debounce"
import { type PaginationState, type SortingState } from "@tanstack/react-table"

export default function EmployeesPage() {
  const auth = useAuth()
  const isAdmin = auth.status === "authenticated" && auth.user?.role === "admin"

  const [isEmployeeModalOpen, setIsEmployeeModalOpen] = React.useState(false)
  const [editEmployeeId, setEditEmployeeId] = React.useState<string | null>(null)
  const [selectedEmployee, setSelectedEmployee] = React.useState<Employee | null>(null)
  const [currentFilter, setCurrentFilter] = React.useState("all")

  // --- Selection & Bulk Actions States ---
  const [rowSelection, setRowSelection] = React.useState<Record<string, boolean>>({})
  const [isBulkDeleteOpen, setIsBulkDeleteOpen] = React.useState(false)

  const selectedIds = React.useMemo(() => {
    return Object.keys(rowSelection).filter((key) => rowSelection[key])
  }, [rowSelection])

  // --- Table Search, Pagination & Sorting States ---
  const [searchTerm, setSearchTerm] = React.useState("")
  const debouncedSearchTerm = useDebounce(searchTerm, 400)

  const [pagination, setPagination] = React.useState<PaginationState>({
    pageIndex: 0,
    pageSize: 10,
  })

  const [sorting, setSorting] = React.useState<SortingState>([])

  // --- Delete Mode States ---
  const [employeeToDelete, setEmployeeToDelete] = React.useState<Employee | null>(null)

  // --- Resend Invite Mode States ---
  const [employeeToResendInvite, setEmployeeToResendInvite] = React.useState<Employee | null>(null)

  // --- Status Toggle Mode States ---
  const [employeeToToggleStatus, setEmployeeToToggleStatus] = React.useState<{
    employee: Employee
    nextStatus: "active" | "inactive"
  } | null>(null)

  // --- React Query Hook for Listing ---
  const {
    data: employeesPageData,
    isLoading: isEmployeesLoading,
    isFetching: isEmployeesFetching,
    error: employeesError,
  } = useEmployees({
    status: currentFilter === "all" ? undefined : (currentFilter as "active" | "inactive"),
    search: debouncedSearchTerm || undefined,
    sortBy: (sorting[0]?.id as any) || undefined,
    sortOrder: sorting[0] ? (sorting[0].desc ? "desc" : "asc") : undefined,
    limit: pagination.pageSize,
    offset: pagination.pageIndex * pagination.pageSize,
  })

  const employees = React.useMemo(() => {
    if (Array.isArray(employeesPageData)) {
      return employeesPageData
    }
    return employeesPageData?.employees ?? []
  }, [employeesPageData])

  const totalCount = React.useMemo(() => {
    if (Array.isArray(employeesPageData)) {
      return employeesPageData.length
    }
    return employeesPageData?.total ?? 0
  }, [employeesPageData])

  const isLoading = isEmployeesLoading

  // Reset page index and selection on filter, search or sorting changes
  React.useEffect(() => {
    setPagination((prev) => ({ ...prev, pageIndex: 0 }))
    setRowSelection({})
  }, [currentFilter, debouncedSearchTerm, sorting])

  const resendInviteMutation = useResendEmployeeInvite()
  const updateEmployeeStatusMutation = useUpdateEmployeeStatus()
  const deleteEmployeeMutation = useDeleteEmployee()
  const bulkDeleteEmployeesMutation = useBulkDeleteEmployees()

  const isDeleting = deleteEmployeeMutation.isPending
  const isBulkDeleting = bulkDeleteEmployeesMutation.isPending

  // --- Error Toast Effects ---
  React.useEffect(() => {
    if (employeesError) {
      console.error("Failed to load employees list:", employeesError)
      toast.error("Failed to load employees list")
    }
  }, [employeesError])

  const handleOpenInvite = () => {
    setEditEmployeeId(null)
    setSelectedEmployee(null)
    setIsEmployeeModalOpen(true)
  }

  const handleOpenEdit = (employee: Employee) => {
    setEditEmployeeId(employee.id)
    setSelectedEmployee(employee)
    setIsEmployeeModalOpen(true)
  }

  const handleToggleStatus = (employee: Employee, nextStatus: "active" | "inactive") => {
    setEmployeeToToggleStatus({ employee, nextStatus })
  }

  const handleConfirmStatusChange = async () => {
    if (!employeeToToggleStatus) return
    const { employee, nextStatus } = employeeToToggleStatus
    try {
      await updateEmployeeStatusMutation.mutateAsync({
        id: employee.id,
        status: nextStatus,
      })
      toast.success(
        nextStatus === "inactive"
          ? `${employee.firstName} ${employee.lastName} marked as inactive.`
          : `${employee.firstName} ${employee.lastName} marked as active.`
      )
      setEmployeeToToggleStatus(null)
    } catch (error: any) {
      console.error(error)
      const message =
        error?.response?.data?.message ||
        (error instanceof Error ? error.message : "Failed to update employee status")
      toast.error(message)
    }
  }

  const handleConfirmResendInvite = async () => {
    if (!employeeToResendInvite) return
    try {
      await resendInviteMutation.mutateAsync({ id: employeeToResendInvite.id })
      toast.success(`Invitation email resent to ${employeeToResendInvite.email} successfully!`)
      setEmployeeToResendInvite(null)
    } catch (error: any) {
      console.error(error)
      const message =
        error?.response?.data?.message ||
        (error instanceof Error ? error.message : "Failed to resend invitation")
      toast.error(message)
    }
  }

  const handleConfirmDelete = async () => {
    if (!employeeToDelete) return
    try {
      await deleteEmployeeMutation.mutateAsync(employeeToDelete.id)
      toast.success("Employee permanently deleted successfully!")
      setEmployeeToDelete(null)
    } catch (error) {
      console.error(error)
      toast.error(error instanceof Error ? error.message : "Failed to delete employee")
    }
  }

  const handleConfirmBulkDelete = async () => {
    if (selectedIds.length === 0) return
    try {
      await bulkDeleteEmployeesMutation.mutateAsync(selectedIds)
      toast.success(
        `Successfully deleted ${selectedIds.length} employee${selectedIds.length === 1 ? "" : "s"}!`
      )
      setRowSelection({})
      setIsBulkDeleteOpen(false)
    } catch (error) {
      console.error(error)
      toast.error(error instanceof Error ? error.message : "Failed to bulk delete employees")
    }
  }

  return (
    <div className="flex flex-1 flex-col min-w-0">
      {/* Tab/Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 px-4 lg:px-6 py-4 md:py-6">
        <div className="flex flex-col gap-1">
          <h2 className="text-2xl font-bold tracking-tight text-foreground">Employees</h2>
          <p className="text-sm text-muted-foreground">
            Invite, view, and manage employee accounts and details.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button onClick={handleOpenInvite} className="w-full md:w-auto">
            <IconPlus />
            <span>Invite Employee</span>
          </Button>
        </div>
      </div>

      {/* Tabs and Data Table */}
      <Tabs
        value={currentFilter}
        onValueChange={setCurrentFilter}
        className="w-full flex-col justify-start gap-6 min-w-0"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-4 lg:px-6">
          <div className="flex items-center gap-4">
            <Select value={currentFilter} onValueChange={setCurrentFilter}>
              <SelectTrigger className="flex w-fit @4xl/main:hidden" size="sm">
                <SelectValue placeholder="Select a view" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="all">All Employees</SelectItem>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="inactive">Inactive</SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>

            <TabsList className="hidden @4xl/main:flex">
              <TabsTrigger value="all">All Employees</TabsTrigger>
              <TabsTrigger value="active">Active</TabsTrigger>
              <TabsTrigger value="inactive">Inactive</TabsTrigger>
            </TabsList>
          </div>

          <Input
            placeholder="Search employees..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="max-w-xs h-9 bg-background"
          />
        </div>

        <TabsContent value="all" className="flex flex-col gap-4 min-w-0">
          {isLoading ? (
            <div className="flex h-32 items-center justify-center text-muted-foreground">
              Loading employees...
            </div>
          ) : (
            <div
              className={`min-w-0 ${
                isEmployeesFetching
                  ? "opacity-60 pointer-events-none transition-opacity duration-200"
                  : "transition-opacity duration-200"
              }`}
            >
              <EmployeeTable
                data={employees}
                totalCount={totalCount}
                pagination={pagination}
                onPaginationChange={setPagination}
                sorting={sorting}
                onSortingChange={setSorting}
                onEdit={handleOpenEdit}
                onResendInvite={setEmployeeToResendInvite}
                onToggleStatus={handleToggleStatus}
                onDelete={setEmployeeToDelete}
                rowSelection={rowSelection}
                onRowSelectionChange={setRowSelection}
              />
            </div>
          )}
        </TabsContent>
        <TabsContent value="active" className="flex flex-col gap-4 min-w-0">
          {isLoading ? (
            <div className="flex h-32 items-center justify-center text-muted-foreground">
              Loading employees...
            </div>
          ) : (
            <div
              className={`min-w-0 ${
                isEmployeesFetching
                  ? "opacity-60 pointer-events-none transition-opacity duration-200"
                  : "transition-opacity duration-200"
              }`}
            >
              <EmployeeTable
                data={employees}
                totalCount={totalCount}
                pagination={pagination}
                onPaginationChange={setPagination}
                sorting={sorting}
                onSortingChange={setSorting}
                onEdit={handleOpenEdit}
                onResendInvite={setEmployeeToResendInvite}
                onToggleStatus={handleToggleStatus}
                onDelete={setEmployeeToDelete}
                rowSelection={rowSelection}
                onRowSelectionChange={setRowSelection}
              />
            </div>
          )}
        </TabsContent>
        <TabsContent value="inactive" className="flex flex-col gap-4 min-w-0">
          {isLoading ? (
            <div className="flex h-32 items-center justify-center text-muted-foreground">
              Loading employees...
            </div>
          ) : (
            <div
              className={`min-w-0 ${
                isEmployeesFetching
                  ? "opacity-60 pointer-events-none transition-opacity duration-200"
                  : "transition-opacity duration-200"
              }`}
            >
              <EmployeeTable
                data={employees}
                totalCount={totalCount}
                pagination={pagination}
                onPaginationChange={setPagination}
                sorting={sorting}
                onSortingChange={setSorting}
                onEdit={handleOpenEdit}
                onResendInvite={setEmployeeToResendInvite}
                onToggleStatus={handleToggleStatus}
                onDelete={setEmployeeToDelete}
                rowSelection={rowSelection}
                onRowSelectionChange={setRowSelection}
              />
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Multi-Step Invite / Edit Employee Modal Component */}
      <EmployeeModal
        open={isEmployeeModalOpen}
        onOpenChange={setIsEmployeeModalOpen}
        editEmployeeId={editEmployeeId}
        initialEmployee={selectedEmployee}
      />

      {/* Toggle Status Confirmation Modal */}
      <Dialog
        open={Boolean(employeeToToggleStatus)}
        onOpenChange={(open) => !open && setEmployeeToToggleStatus(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {employeeToToggleStatus?.nextStatus === "inactive"
                ? "Mark Employee as Inactive"
                : "Mark Employee as Active"}
            </DialogTitle>
            <DialogDescription>
              {employeeToToggleStatus?.nextStatus === "inactive" ? (
                <>
                  Are you sure you want to mark{" "}
                  <strong>
                    {employeeToToggleStatus?.employee.firstName}{" "}
                    {employeeToToggleStatus?.employee.lastName}
                  </strong>{" "}
                  as <strong>Inactive</strong>? Their employee data and records will remain in the database, but their login account will be disabled.
                </>
              ) : (
                <>
                  Are you sure you want to mark{" "}
                  <strong>
                    {employeeToToggleStatus?.employee.firstName}{" "}
                    {employeeToToggleStatus?.employee.lastName}
                  </strong>{" "}
                  as <strong>Active</strong>? Their login account will be restored.
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="sm:justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setEmployeeToToggleStatus(null)}
              disabled={updateEmployeeStatusMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant={employeeToToggleStatus?.nextStatus === "inactive" ? "secondary" : "default"}
              onClick={handleConfirmStatusChange}
              disabled={updateEmployeeStatusMutation.isPending}
            >
              {updateEmployeeStatusMutation.isPending
                ? "Updating..."
                : employeeToToggleStatus?.nextStatus === "inactive"
                ? "Mark as Inactive"
                : "Mark as Active"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Resend Invite Confirmation Modal */}
      <Dialog
        open={Boolean(employeeToResendInvite)}
        onOpenChange={(open) => !open && setEmployeeToResendInvite(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Resend Employee Invitation</DialogTitle>
            <DialogDescription>
              Are you sure you want to resend the invitation to{" "}
              <strong>
                {employeeToResendInvite?.firstName} {employeeToResendInvite?.lastName}
              </strong>{" "}
              ({employeeToResendInvite?.email})? A new temporary password will be generated and emailed to them.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="sm:justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setEmployeeToResendInvite(null)}
              disabled={resendInviteMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={handleConfirmResendInvite}
              disabled={resendInviteMutation.isPending}
            >
              {resendInviteMutation.isPending ? "Sending..." : "Resend Invitation"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Employee Confirmation Modal */}
      <Dialog open={Boolean(employeeToDelete)} onOpenChange={(open) => !open && setEmployeeToDelete(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete Employee</DialogTitle>
            <DialogDescription>
              Are you sure you want to permanently delete{" "}
              <strong>
                {employeeToDelete?.firstName} {employeeToDelete?.lastName}
              </strong>
              ? This action will permanently remove this employee, their login account, salary component assignments, and all associated data. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="sm:justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setEmployeeToDelete(null)}
              disabled={isDeleting}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleConfirmDelete}
              disabled={isDeleting}
            >
              {isDeleting ? "Deleting..." : "Permanently Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Floating Bulk Action Bar */}
      <BulkActionBar
        show={isAdmin && selectedIds.length > 0}
        selectedCount={selectedIds.length}
        entityName="employee"
      >
        <Button
          size="sm"
          variant="destructive"
          onClick={() => setIsBulkDeleteOpen(true)}
          disabled={isBulkDeleting}
          className="h-8 rounded-full"
        >
          Delete Selected
        </Button>
      </BulkActionBar>

      {/* Bulk Delete Employees Confirmation Modal */}
      <Dialog open={isBulkDeleteOpen} onOpenChange={(open) => !open && setIsBulkDeleteOpen(false)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Bulk Delete Employees</DialogTitle>
            <DialogDescription>
              Are you sure you want to permanently delete all <strong>{selectedIds.length}</strong> selected employee{selectedIds.length === 1 ? "" : "s"}? This action will permanently remove their employee records, login accounts, and all associated data. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="sm:justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsBulkDeleteOpen(false)}
              disabled={isBulkDeleting}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleConfirmBulkDelete}
              disabled={isBulkDeleting}
            >
              {isBulkDeleting ? "Deleting..." : "Permanently Delete All"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
