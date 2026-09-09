import * as React from "react"
import { useForm, Controller } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { toast } from "sonner"
import { DatePicker } from "@/components/date-picker"
import {
  IconPlus,
  IconKey,
  IconCopy,
  IconCopyCheck,
  IconLoader,
} from "@tabler/icons-react"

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
  Field,
  FieldGroup,
  FieldLabel,
  FieldError,
  FieldSet,
  FieldDescription,
} from "@/components/ui/field"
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"

import { type Employee, getNextEmployeeId } from "@/lib/employees"
import { EmployeeTable } from "@/components/employee-table"
import { inviteEmployeeSchema, updateEmployeeSchema } from "@/features/employees/employees.schema"
import {
  useEmployees,
  useEmployeeDetails,
  useInviteEmployee,
  useResendEmployeeInvite,
  useUpdateEmployee,
  useUpdateEmployeeStatus,
  useDeleteEmployee,
} from "@/features/employees/hooks/use-employees"
import { useSalaryComponents } from "@/features/finance/hooks/use-salary-components"
import { useDebounce } from "@/hooks/use-debounce"
import { type PaginationState, type SortingState } from "@tanstack/react-table"

function generateTemporaryPassword() {
  const lowercase = "abcdefghijklmnopqrstuvwxyz"
  const uppercase = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
  const numbers = "0123456789"
  const symbols = "!@#$%^&*"
  const allChars = lowercase + uppercase + numbers + symbols
  
  let password = ""
  password += lowercase.charAt(Math.floor(Math.random() * lowercase.length))
  password += uppercase.charAt(Math.floor(Math.random() * uppercase.length))
  password += numbers.charAt(Math.floor(Math.random() * numbers.length))
  password += symbols.charAt(Math.floor(Math.random() * symbols.length))
  
  for (let i = 0; i < 6; i++) {
    password += allChars.charAt(Math.floor(Math.random() * allChars.length))
  }
  
  return password.split("").sort(() => 0.5 - Math.random()).join("")
}

export default function EmployeesPage() {
  const [isInviteOpen, setIsInviteOpen] = React.useState(false)
  const [tempPassword, setTempPassword] = React.useState("")
  const [copied, setCopied] = React.useState(false)
  const [currentFilter, setCurrentFilter] = React.useState("all")

  // --- Table Search, Pagination & Sorting States ---
  const [searchTerm, setSearchTerm] = React.useState("")
  const debouncedSearchTerm = useDebounce(searchTerm, 400)

  const [pagination, setPagination] = React.useState<PaginationState>({
    pageIndex: 0,
    pageSize: 10,
  })

  const [sorting, setSorting] = React.useState<SortingState>([])

  // --- Edit Mode States ---
  const [editEmployeeId, setEditEmployeeId] = React.useState<string | null>(null)
  const [suggestedEmployeeId, setSuggestedEmployeeId] = React.useState<number | null>(null)

  // --- Delete Mode States ---
  const [employeeToDelete, setEmployeeToDelete] = React.useState<Employee | null>(null)

  // --- Resend Invite Mode States ---
  const [employeeToResendInvite, setEmployeeToResendInvite] = React.useState<Employee | null>(null)

  // --- Status Toggle Mode States ---
  const [employeeToToggleStatus, setEmployeeToToggleStatus] = React.useState<{
    employee: Employee
    nextStatus: "active" | "inactive"
  } | null>(null)

  // --- Salary Components allocation local states ---
  const [allocatedComponents, setAllocatedComponents] = React.useState<Array<{
    componentId: string
    name: string
    category?: "addition" | "deduction"
    schedule?: "every_month" | "annual"
    amount: number
  }>>([])
  const [selectedComponentId, setSelectedComponentId] = React.useState("")
  const [componentAmount, setComponentAmount] = React.useState("")
  const [allocationError, setAllocationError] = React.useState("")


  // --- React Query Hook for Listing ---
  const { data: employeesPageData, isLoading: isEmployeesLoading, isFetching: isEmployeesFetching, error: employeesError } = useEmployees({
    status: currentFilter === "all" ? undefined : (currentFilter as "active" | "inactive"),
    search: debouncedSearchTerm || undefined,
    sortBy: sorting[0]?.id as any || undefined,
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

  // Reset page index on filter or search changes
  React.useEffect(() => {
    setPagination((prev) => ({ ...prev, pageIndex: 0 }))
  }, [currentFilter, debouncedSearchTerm])

  const { data: employeeDetails, isLoading: isDetailsLoading, error: detailsError } = useEmployeeDetails(editEmployeeId)
  const isModalLoading = !!editEmployeeId && isDetailsLoading

  const { data: salaryComponentsData, error: salaryComponentsError } = useSalaryComponents({ enabled: isInviteOpen })
  const availableComponents = React.useMemo(() => {
    const list = salaryComponentsData ?? []
    return list.filter((c) => c.isActive)
  }, [salaryComponentsData])

  const selectedComponentDetails = React.useMemo(() => {
    if (!selectedComponentId) return null
    return availableComponents.find((c) => c.id === selectedComponentId) || null
  }, [selectedComponentId, availableComponents])

  const inviteEmployeeMutation = useInviteEmployee()
  const resendInviteMutation = useResendEmployeeInvite()
  const updateEmployeeMutation = useUpdateEmployee()
  const updateEmployeeStatusMutation = useUpdateEmployeeStatus()
  const deleteEmployeeMutation = useDeleteEmployee()
  const isDeleting = deleteEmployeeMutation.isPending

  const {
    register,
    handleSubmit,
    setValue,
    reset,
    control,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm<any>({
    resolver: (values, context, options) => {
      const schema = editEmployeeId ? updateEmployeeSchema : inviteEmployeeSchema
      return zodResolver(schema)(values, context, options)
    },
    defaultValues: {
      joiningDate: new Date().toISOString().split("T")[0],
      components: [],
    },
  })

  // --- Error Toast Effects ---
  React.useEffect(() => {
    if (employeesError) {
      console.error("Failed to load employees list:", employeesError)
      toast.error("Failed to load employees list")
    }
  }, [employeesError])

  React.useEffect(() => {
    if (salaryComponentsError) {
      console.error("Failed to load salary components:", salaryComponentsError)
    }
  }, [salaryComponentsError])

  React.useEffect(() => {
    if (detailsError) {
      console.error("Failed to load employee details:", detailsError)
      toast.error("Failed to load employee details")
      setIsInviteOpen(false)
      setEditEmployeeId(null)
    }
  }, [detailsError])

  // --- Fetch detailed employee updates ---
  React.useEffect(() => {
    if (editEmployeeId && employeeDetails) {
      const mappedComponents = employeeDetails.components
        ? employeeDetails.components.map((c: any) => {
            const catalogItem = availableComponents.find((comp) => comp.id === c.componentId)
            return {
              componentId: c.componentId,
              name: c.name || catalogItem?.name || "Component",
              category: (c.category || catalogItem?.category || "addition") as "addition" | "deduction",
              schedule: (c.schedule || catalogItem?.schedule || "every_month") as "every_month" | "annual",
              amount: c.amount,
            }
          })
        : []

      reset({
        email: employeeDetails.email,
        firstName: employeeDetails.firstName,
        lastName: employeeDetails.lastName,
        designation: employeeDetails.designation || "",
        joiningDate: employeeDetails.joiningDate ? employeeDetails.joiningDate.split("T")[0] : "",
        password: "",
        employeeId: employeeDetails.employeeId !== null && employeeDetails.employeeId !== undefined ? String(employeeDetails.employeeId) : "",
        panCard: employeeDetails.panCard || "",
        bankAccountNo: employeeDetails.bankAccountNo || "",
        components: mappedComponents.map((c: any) => ({ componentId: c.componentId, amount: c.amount })),
      })
      setAllocatedComponents(mappedComponents)
    }
  }, [editEmployeeId, employeeDetails, availableComponents, reset])

  const handleOpenInvite = () => {
    setEditEmployeeId(null)
    setSuggestedEmployeeId(null)
    getNextEmployeeId()
      .then((res) => setSuggestedEmployeeId(res.nextEmployeeId))
      .catch(() => setSuggestedEmployeeId(null))

    const pw = generateTemporaryPassword()
    setTempPassword(pw)
    setCopied(false)
    setAllocatedComponents([])
    setSelectedComponentId("")
    setComponentAmount("")
    setAllocationError("")
    reset({
      email: "",
      firstName: "",
      lastName: "",
      designation: "",
      joiningDate: new Date().toISOString().split("T")[0],
      password: pw,
      employeeId: "",
      panCard: "",
      bankAccountNo: "",
      components: [],
    })
    setIsInviteOpen(true)
  }

  const handleOpenEdit = (employee: Employee) => {
    console.log("Editing employee:", employee, employee.id)
    setSuggestedEmployeeId(null)
    setEditEmployeeId(employee.id)
    setCopied(false)
    setAllocatedComponents([])
    setSelectedComponentId("")
    setComponentAmount("")
    setAllocationError("")
    
    // Prefill immediately to avoid visual lag
    reset({
      email: employee.email,
      firstName: employee.firstName,
      lastName: employee.lastName,
      designation: employee.designation || "",
      joiningDate: employee.joiningDate ? employee.joiningDate.split("T")[0] : "",
      password: "",
      employeeId: employee.employeeId !== null && employee.employeeId !== undefined ? String(employee.employeeId) : "",
      panCard: employee.panCard || "",
      bankAccountNo: employee.bankAccountNo || "",
      components: [],
    })
    
    setIsInviteOpen(true)
  }

  const handleRegeneratePassword = () => {
    const pw = generateTemporaryPassword()
    setTempPassword(pw)
    setCopied(false)
    setValue("password", pw, { shouldValidate: true })
  }

  const handleCopyPassword = () => {
    navigator.clipboard.writeText(tempPassword)
    setCopied(true)
    toast.success("Password copied to clipboard")
    setTimeout(() => setCopied(false), 2000)
  }

  const handleAddAllocatedComponent = () => {
    setAllocationError("")
    if (!selectedComponentId) {
      setAllocationError("Please select a salary component.")
      return
    }
    const amountVal = parseFloat(componentAmount)
    if (isNaN(amountVal) || amountVal <= 0) {
      setAllocationError("Please enter a valid amount greater than 0.")
      return
    }

    // Prevent duplicates
    const isDuplicate = allocatedComponents.some((c) => c.componentId === selectedComponentId)
    if (isDuplicate) {
      setAllocationError("This salary component is already added.")
      return
    }

    const componentDetails = availableComponents.find((c) => c.id === selectedComponentId)
    if (!componentDetails) return

    const newComponent = {
      componentId: selectedComponentId,
      name: componentDetails.name,
      category: componentDetails.category,
      schedule: componentDetails.schedule,
      amount: amountVal,
    }
    const updated = [...allocatedComponents, newComponent]
    setAllocatedComponents(updated)
    setValue(
      "components",
      updated.map((c) => ({ componentId: c.componentId, amount: c.amount })),
      { shouldValidate: true }
    )
    clearErrors("components")
    setSelectedComponentId("")
    setComponentAmount("")
  }

  const handleRemoveAllocatedComponent = (compId: string) => {
    const updated = allocatedComponents.filter((c) => c.componentId !== compId)
    setAllocatedComponents(updated)
    setValue(
      "components",
      updated.map((c) => ({ componentId: c.componentId, amount: c.amount })),
      { shouldValidate: true }
    )
  }

  const onFormSubmit = async (data: any) => {
    const isEditMode = Boolean(editEmployeeId)

    try {
      const rawId = data.employeeId !== undefined && data.employeeId !== null ? String(data.employeeId).trim() : ""
      const parsedEmployeeId = rawId !== "" ? parseInt(rawId, 10) : null

      const payload: any = {
        firstName: data.firstName,
        lastName: data.lastName,
        designation: data.designation,
        joiningDate: data.joiningDate,
        employeeId: parsedEmployeeId,
        panCard: data.panCard,
        bankAccountNo: data.bankAccountNo,
        components: allocatedComponents.map((c) => ({
          componentId: c.componentId,
          amount: c.amount,
        })),
      }

      if (isEditMode && editEmployeeId) {
        await updateEmployeeMutation.mutateAsync({ id: editEmployeeId, payload })
        toast.success("Employee updated successfully!")
      } else {
        await inviteEmployeeMutation.mutateAsync({
          ...payload,
          email: data.email,
          password: data.password,
        })
        toast.success("Employee invited successfully!")
      }

      setIsInviteOpen(false)
      setEditEmployeeId(null)
    } catch (error: any) {
      console.error(error)
      const message = error?.response?.data?.message || (error instanceof Error ? error.message : "Failed to save employee details")
      toast.error(message)
    }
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
      const message = error?.response?.data?.message || (error instanceof Error ? error.message : "Failed to update employee status")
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
              <SelectTrigger
                className="flex w-fit @4xl/main:hidden"
                size="sm"
              >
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
            <div className={`min-w-0 ${isEmployeesFetching ? "opacity-60 pointer-events-none transition-opacity duration-200" : "transition-opacity duration-200"}`}>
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
            <div className={`min-w-0 ${isEmployeesFetching ? "opacity-60 pointer-events-none transition-opacity duration-200" : "transition-opacity duration-200"}`}>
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
            <div className={`min-w-0 ${isEmployeesFetching ? "opacity-60 pointer-events-none transition-opacity duration-200" : "transition-opacity duration-200"}`}>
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
              />
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Invite/Edit Employee Modal */}
      <Dialog open={isInviteOpen} onOpenChange={setIsInviteOpen}>
        <DialogContent className="sm:max-w-xl max-h-[90vh] flex flex-col p-0 overflow-hidden">
          <form onSubmit={handleSubmit(onFormSubmit)} noValidate className="flex flex-col flex-1 overflow-hidden">
            <DialogHeader className="p-6 border-b flex-none">
              <DialogTitle>{editEmployeeId ? "Edit Employee" : "Invite Employee"}</DialogTitle>
              <DialogDescription>
                {editEmployeeId 
                  ? "Update employee details and salary components." 
                  : "Send an invitation to join WorkHub. The new employee will receive email credentials."}
              </DialogDescription>
            </DialogHeader>

            <div className="p-6 overflow-y-auto flex-1 min-h-0">
              {isModalLoading ? (
                <div className="flex h-64 flex-col items-center justify-center gap-2 text-muted-foreground">
                  <IconLoader className="animate-spin text-primary size-8" />
                  <span>Loading employee details...</span>
                </div>
              ) : (
                <FieldGroup className="py-0">
                  <FieldSet>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Field>
                        <FieldLabel htmlFor="invite-firstName">First Name</FieldLabel>
                        <Input id="invite-firstName" placeholder="John" {...register("firstName")} />
                        {errors.firstName && <FieldError>{String(errors.firstName.message)}</FieldError>}
                      </Field>
                      <Field>
                        <FieldLabel htmlFor="invite-lastName">Last Name</FieldLabel>
                        <Input id="invite-lastName" placeholder="Doe" {...register("lastName")} />
                        {errors.lastName && <FieldError>{String(errors.lastName.message)}</FieldError>}
                      </Field>
                    </div>

                    <Field>
                      <FieldLabel htmlFor="invite-email">Email Address</FieldLabel>
                      <Input
                        id="invite-email"
                        type="email"
                        placeholder="john.doe@company.com"
                        readOnly={!!editEmployeeId}
                        className={editEmployeeId ? "bg-muted/30" : ""}
                        {...register("email")}
                      />
                      {errors.email && <FieldError>{String(errors.email.message)}</FieldError>}
                    </Field>

                   

{/* NEW: Three Fields Below Email */}
<div className="grid gap-4 sm:grid-cols-3">
  <Field>
    <FieldLabel htmlFor="invite-employeeId">
      Id
      <span className="ml-1 text-xs text-muted-foreground font-normal">
        (Optional)
      </span>
    </FieldLabel>
    <Input
      id="invite-employeeId"
      type="number"
      min={1}
      placeholder={
        editEmployeeId
          ? "e.g. 102"
          : suggestedEmployeeId
            ? `Auto: #${suggestedEmployeeId}`
            : "Auto-generated"
      }
      {...register("employeeId")}
    />
    {errors.employeeId ? (
      <FieldError>{String(errors.employeeId.message)}</FieldError>
    ) : !editEmployeeId && suggestedEmployeeId ? (
      <FieldDescription>
        Auto-assigns #{suggestedEmployeeId} if left blank
      </FieldDescription>
    ) : null}
  </Field>

  <Field>
    <FieldLabel htmlFor="invite-panCard">PAN Card</FieldLabel>
    <Input
      id="invite-panCard"
      placeholder="AAAAA1234A"
      maxLength={10}
      {...register("panCard")}
    />
    {errors.panCard && <FieldError>{String(errors.panCard.message)}</FieldError>}
  </Field>

  <Field>
    <FieldLabel htmlFor="invite-bankAccountNo">Bank Account No.</FieldLabel>
    <Input
      id="invite-bankAccountNo"
      placeholder="1234567890123456"
      {...register("bankAccountNo")}
    />
    {errors.bankAccountNo && <FieldError>{String(errors.bankAccountNo.message)}</FieldError>}
  </Field>
</div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <Field>
                        <FieldLabel htmlFor="invite-designation">Designation</FieldLabel>
                        <Input
                          id="invite-designation"
                          placeholder="Software Engineer"
                          {...register("designation")}
                        />
                        {errors.designation && <FieldError>{String(errors.designation.message)}</FieldError>}
                      </Field>
                      <Controller
                        control={control}
                        name="joiningDate"
                        render={({ field }) => (
                          <DatePicker
                            id="invite-joiningDate"
                            label="Joining Date"
                            placeholder="Select joining date"
                            value={field.value}
                            onChange={(_date, dateStr) => field.onChange(dateStr)}
                            error={errors.joiningDate?.message ? String(errors.joiningDate.message) : undefined}
                            required
                          />
                        )}
                      />
                    </div>

                    {!editEmployeeId && (
                      <div className="grid gap-4">
                        <Field>
                          <FieldLabel htmlFor="invite-password">Temporary Password</FieldLabel>
                          <div className="relative flex items-center">
                            <Input
                              id="invite-password"
                              type="text"
                              readOnly
                              className="pr-20 font-mono text-sm bg-muted/30"
                              {...register("password")}
                            />
                            <div className="absolute right-1 flex items-center gap-1">
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-xs"
                                onClick={handleCopyPassword}
                                title="Copy Password"
                              >
                                {copied ? (
                                  <IconCopyCheck className="size-3.5 text-green-600 dark:text-green-400" />
                                ) : (
                                  <IconCopy className="size-3.5 text-muted-foreground" />
                                )}
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-xs"
                                onClick={handleRegeneratePassword}
                                title="Regenerate Password"
                              >
                                <IconKey className="size-3.5 text-muted-foreground" />
                              </Button>
                            </div>
                          </div>
                          {errors.password && <FieldError>{String(errors.password.message)}</FieldError>}
                        </Field>
                      </div>
                    )}

                    {/* --- Salary Components Allocation Section --- */}
                    <div className="border-t pt-4 mt-2 flex flex-col gap-4">
                      <h4 className="text-sm font-semibold text-foreground">
                        Salary Components <span className="text-destructive">*</span>
                      </h4>
                      
                      <div className="grid gap-4 sm:grid-cols-3 items-end">
                        <Field className="sm:col-span-2">
                          <FieldLabel htmlFor="alloc-component">Select Component</FieldLabel>
                          <Select value={selectedComponentId} onValueChange={setSelectedComponentId}>
                            <SelectTrigger id="alloc-component">
                              <SelectValue placeholder="Choose component..." />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectGroup>
                                {availableComponents.map((comp) => {
                                  const frequency = comp.schedule === "annual" ? "Annual" : "Monthly"
                                  const type = comp.category === "addition" ? "Addition" : "Deduction"
                                  return (
                                    <SelectItem key={comp.id} value={comp.id}>
                                      {comp.name} ({frequency} · {type})
                                    </SelectItem>
                                  )
                                })}
                              </SelectGroup>
                            </SelectContent>
                          </Select>
                        </Field>
                        
                        <Field>
                          <FieldLabel htmlFor="alloc-amount">
                            {selectedComponentDetails ? (
                              <span>
                                Amount ({selectedComponentDetails.schedule === "annual" ? "Annual" : "Monthly"}{" "}
                                {selectedComponentDetails.category === "addition" ? "Addition" : "Deduction"})
                              </span>
                            ) : (
                              <span>Amount (INR)</span>
                            )}
                          </FieldLabel>
                          <div className="flex gap-2">
                            <Input
                              id="alloc-amount"
                              type="number"
                              placeholder={
                                selectedComponentDetails
                                  ? `Enter ${selectedComponentDetails.schedule === "annual" ? "annual" : "monthly"} ${selectedComponentDetails.category === "addition" ? "addition" : "deduction"} amount`
                                  : "Enter amount"
                              }
                              value={componentAmount}
                              onChange={(e) => setComponentAmount(e.target.value)}
                            />
                            <Button type="button" variant="secondary" onClick={handleAddAllocatedComponent}>
                              Add
                            </Button>
                          </div>
                        </Field>
                      </div>

                      {selectedComponentDetails && (
                        <div className="flex flex-wrap items-center gap-2 text-xs bg-muted/40 rounded-md px-3 py-2 border">
                          <span className="text-muted-foreground">Component:</span>
                          <span className="font-medium text-foreground">{selectedComponentDetails.name}</span>
                          <span className="text-muted-foreground/50">•</span>
                          <span className="text-muted-foreground">Frequency:</span>
                          <Badge variant="outline" className="text-[11px] h-5 px-1.5 font-normal">
                            {selectedComponentDetails.schedule === "annual" ? "Annual" : "Monthly"}
                          </Badge>
                          <span className="text-muted-foreground/50">•</span>
                          <span className="text-muted-foreground">Type:</span>
                          <Badge
                            variant="secondary"
                            className={
                              selectedComponentDetails.category === "addition"
                                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 text-[11px] h-5 px-1.5 font-normal"
                                : "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20 text-[11px] h-5 px-1.5 font-normal"
                            }
                          >
                            {selectedComponentDetails.category === "addition" ? "Addition" : "Deduction"}
                          </Badge>
                        </div>
                      )}
                      
                      {allocationError && <FieldError>{allocationError}</FieldError>}

                      <div className={`border rounded-md overflow-hidden bg-muted/10 max-h-48 overflow-y-auto ${errors.components ? "border-destructive/60 ring-1 ring-destructive/30" : ""}`}>
                        <Table>
                          <TableHeader className="bg-muted">
                            <TableRow>
                              <TableHead className="py-2 text-xs font-semibold">Component</TableHead>
                              <TableHead className="py-2 text-xs font-semibold">Frequency</TableHead>
                              <TableHead className="py-2 text-xs font-semibold">Type</TableHead>
                              <TableHead className="py-2 text-xs font-semibold text-right">Amount</TableHead>
                              <TableHead className="py-2 text-xs font-semibold text-right w-16">Action</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {allocatedComponents.length ? (
                              allocatedComponents.map((item) => {
                                const catalogItem = availableComponents.find((c) => c.id === item.componentId)
                                const category = item.category || catalogItem?.category || "addition"
                                const schedule = item.schedule || catalogItem?.schedule || "every_month"
                                const frequencyLabel = schedule === "annual" ? "Annual" : "Monthly"
                                const typeLabel = category === "deduction" ? "Deduction" : "Addition"
                                const isAddition = category === "addition"

                                return (
                                  <TableRow key={item.componentId}>
                                    <TableCell className="py-2 text-xs font-medium text-foreground">{item.name}</TableCell>
                                    <TableCell className="py-2 text-xs">
                                      <Badge variant="outline" className="text-[11px] h-5 px-1.5 font-normal">
                                        {frequencyLabel}
                                      </Badge>
                                    </TableCell>
                                    <TableCell className="py-2 text-xs">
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
                                    <TableCell className="py-2 text-xs text-right">
                                      <div className="flex flex-col items-end">
                                        <span className="font-semibold font-mono text-foreground">
                                          {new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(Math.round(item.amount))}
                                        </span>
                                        <span className="text-[10px] text-muted-foreground font-sans">
                                          {frequencyLabel} · {typeLabel}
                                        </span>
                                      </div>
                                    </TableCell>
                                    <TableCell className="py-2 text-xs text-right">
                                      <Button
                                        type="button"
                                        variant="ghost"
                                        className="text-destructive hover:bg-destructive/10 h-7 px-2 py-1 text-xs"
                                        onClick={() => handleRemoveAllocatedComponent(item.componentId)}
                                      >
                                        Remove
                                      </Button>
                                    </TableCell>
                                  </TableRow>
                                )
                              })
                            ) : (
                              <TableRow>
                                <TableCell colSpan={5} className="py-4 text-center text-xs text-muted-foreground">
                                  No salary components allocated yet.
                                </TableCell>
                              </TableRow>
                            )}
                          </TableBody>
                        </Table>
                      </div>
                      {errors.components && (
                        <FieldError>
                          {String(errors.components?.message || errors.components?.root?.message || "At least one salary component is required")}
                        </FieldError>
                      )}
                    </div>
                  </FieldSet>
                </FieldGroup>
              )}
            </div>

            <DialogFooter className="p-6 border-t bg-muted/5 flex-none sm:justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setIsInviteOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting || isModalLoading}>
                {isSubmitting 
                  ? editEmployeeId ? "Saving..." : "Inviting..." 
                  : editEmployeeId ? "Save Changes" : "Send Invitation"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Toggle Status Confirmation Modal */}
      <Dialog
        open={!!employeeToToggleStatus}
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
        open={!!employeeToResendInvite}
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
      <Dialog open={!!employeeToDelete} onOpenChange={(open) => !open && setEmployeeToDelete(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete Employee</DialogTitle>
            <DialogDescription>
              Are you sure you want to permanently delete <strong>{employeeToDelete?.firstName} {employeeToDelete?.lastName}</strong>? This action will permanently remove this employee, their login account, salary component assignments, and all associated data. This action cannot be undone.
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
    </div>
  )
}
