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

import { type Employee } from "@/lib/employees"
import { EmployeeTable } from "@/components/employee-table"
import { inviteEmployeeSchema, updateEmployeeSchema } from "@/features/employees/employees.schema"
import {
  useEmployees,
  useEmployeeDetails,
  useInviteEmployee,
  useUpdateEmployee,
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

  // --- Delete Mode States ---
  const [employeeToDelete, setEmployeeToDelete] = React.useState<Employee | null>(null)

  // --- Salary Components allocation local states ---
  const [allocatedComponents, setAllocatedComponents] = React.useState<Array<{
    componentId: string
    name: string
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

  const inviteEmployeeMutation = useInviteEmployee()
  const updateEmployeeMutation = useUpdateEmployee()
  const deleteEmployeeMutation = useDeleteEmployee()
  const isDeleting = deleteEmployeeMutation.isPending

  const {
    register,
    handleSubmit,
    setValue,
    reset,
    control,
    formState: { errors, isSubmitting },
  } = useForm<any>({
    resolver: (values, context, options) => {
      const schema = editEmployeeId ? updateEmployeeSchema : inviteEmployeeSchema
      return zodResolver(schema)(values, context, options)
    },
    defaultValues: {
      joiningDate: new Date().toISOString().split("T")[0],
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
      reset({
        email: employeeDetails.email,
        firstName: employeeDetails.firstName,
        lastName: employeeDetails.lastName,
        designation: employeeDetails.designation || "",
        joiningDate: employeeDetails.joiningDate ? employeeDetails.joiningDate.split("T")[0] : "",
        password: "",
      })
      if (employeeDetails.components) {
        setAllocatedComponents(
          employeeDetails.components.map((c: any) => ({
            componentId: c.componentId,
            name: c.name,
            amount: c.amount,
          }))
        )
      }
    }
  }, [editEmployeeId, employeeDetails, reset])

  const handleOpenInvite = () => {
    setEditEmployeeId(null)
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
      employeeId: "",                             // NEW
    panCard: "",                                // NEW
    bankAccountNo: "",     
    })
    setIsInviteOpen(true)
  }

  const handleOpenEdit = (employee: Employee) => {
    console.log("Editing employee:", employee, employee.id)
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
      // ADD THESE THREE LINES
    employeeId: employee.employeeId || "",
    panCard: employee.panCard || "",
    bankAccountNo: employee.bankAccountNo || "",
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

    setAllocatedComponents((prev) => [
      ...prev,
      {
        componentId: selectedComponentId,
        name: componentDetails.name,
        amount: amountVal,
      },
    ])
    setSelectedComponentId("")
    setComponentAmount("")
  }

  const handleRemoveAllocatedComponent = (compId: string) => {
    setAllocatedComponents((prev) => prev.filter((c) => c.componentId !== compId))
  }

  const onFormSubmit = async (data: any) => {
    const isEditMode = Boolean(editEmployeeId)

    try {
      const payload: any = {
        firstName: data.firstName,
        lastName: data.lastName,
        designation: data.designation,
        joiningDate: data.joiningDate,
        employeeId: data.employeeId,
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
    } catch (error) {
      console.error(error)
      toast.error(error instanceof Error ? error.message : "Failed to save employee details")
    }
  }

  const handleConfirmDelete = async () => {
    if (!employeeToDelete) return
    try {
      await deleteEmployeeMutation.mutateAsync(employeeToDelete.id)
      toast.success("Employee removed successfully!")
      setEmployeeToDelete(null)
    } catch (error) {
      console.error(error)
      toast.error(error instanceof Error ? error.message : "Failed to remove employee")
    }
  }

  return (
    <div className="flex flex-1 flex-col">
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
        className="w-full flex-col justify-start gap-6"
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

        <TabsContent value="all" className="flex flex-col gap-4">
          {isLoading ? (
            <div className="flex h-32 items-center justify-center text-muted-foreground">
              Loading employees...
            </div>
          ) : (
            <div className={isEmployeesFetching ? "opacity-60 pointer-events-none transition-opacity duration-200" : "transition-opacity duration-200"}>
              <EmployeeTable
                data={employees}
                totalCount={totalCount}
                pagination={pagination}
                onPaginationChange={setPagination}
                sorting={sorting}
                onSortingChange={setSorting}
                onEdit={handleOpenEdit}
                onDelete={setEmployeeToDelete}
              />
            </div>
          )}
        </TabsContent>
        <TabsContent value="active" className="flex flex-col gap-4">
          {isLoading ? (
            <div className="flex h-32 items-center justify-center text-muted-foreground">
              Loading employees...
            </div>
          ) : (
            <div className={isEmployeesFetching ? "opacity-60 pointer-events-none transition-opacity duration-200" : "transition-opacity duration-200"}>
              <EmployeeTable
                data={employees}
                totalCount={totalCount}
                pagination={pagination}
                onPaginationChange={setPagination}
                sorting={sorting}
                onSortingChange={setSorting}
                onEdit={handleOpenEdit}
                onDelete={setEmployeeToDelete}
              />
            </div>
          )}
        </TabsContent>
        <TabsContent value="inactive" className="flex flex-col gap-4">
          {isLoading ? (
            <div className="flex h-32 items-center justify-center text-muted-foreground">
              Loading employees...
            </div>
          ) : (
            <div className={isEmployeesFetching ? "opacity-60 pointer-events-none transition-opacity duration-200" : "transition-opacity duration-200"}>
              <EmployeeTable
                data={employees}
                totalCount={totalCount}
                pagination={pagination}
                onPaginationChange={setPagination}
                sorting={sorting}
                onSortingChange={setSorting}
                onEdit={handleOpenEdit}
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
    <FieldLabel htmlFor="invite-employeeId">Employee ID</FieldLabel>
    <Input
      id="invite-employeeId"
      placeholder="EMP001"
      {...register("employeeId")}
    />
    {errors.employeeId && <FieldError>{String(errors.employeeId.message)}</FieldError>}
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
                      <h4 className="text-sm font-semibold text-foreground">Allocate Salary Components</h4>
                      
                      <div className="grid gap-4 sm:grid-cols-3 items-end">
                        <Field className="sm:col-span-2">
                          <FieldLabel htmlFor="alloc-component">Select Component</FieldLabel>
                          <Select value={selectedComponentId} onValueChange={setSelectedComponentId}>
                            <SelectTrigger id="alloc-component">
                              <SelectValue placeholder="Choose component..." />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectGroup>
                                {availableComponents.map((comp) => (
                                  <SelectItem key={comp.id} value={comp.id}>
                                    {comp.name} ({comp.category === 'addition' ? 'Earning' : 'Deduction'})
                                  </SelectItem>
                                ))}
                              </SelectGroup>
                            </SelectContent>
                          </Select>
                        </Field>
                        
                        <Field>
                          <FieldLabel htmlFor="alloc-amount">Amount (INR)</FieldLabel>
                          <div className="flex gap-2">
                            <Input
                              id="alloc-amount"
                              type="number"
                              placeholder="200"
                              value={componentAmount}
                              onChange={(e) => setComponentAmount(e.target.value)}
                            />
                            <Button type="button" variant="secondary" onClick={handleAddAllocatedComponent}>
                              Add
                            </Button>
                          </div>
                        </Field>
                      </div>
                      
                      {allocationError && <FieldError>{allocationError}</FieldError>}

                      <div className="border rounded-md overflow-hidden bg-muted/10 max-h-40 overflow-y-auto">
                        <Table>
                          <TableHeader className="bg-muted">
                            <TableRow>
                              <TableHead className="py-2 text-xs font-semibold">Component</TableHead>
                              <TableHead className="py-2 text-xs font-semibold text-right">Amount</TableHead>
                              <TableHead className="py-2 text-xs font-semibold text-right">Action</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {allocatedComponents.length ? (
                              allocatedComponents.map((item) => (
                                <TableRow key={item.componentId}>
                                  <TableCell className="py-2 text-xs font-medium text-foreground">{item.name}</TableCell>
                                  <TableCell className="py-2 text-xs font-mono text-right font-semibold">
                                    {new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(item.amount)}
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
                              ))
                            ) : (
                              <TableRow>
                                <TableCell colSpan={3} className="py-4 text-center text-xs text-muted-foreground">
                                  No salary components allocated yet.
                                </TableCell>
                              </TableRow>
                            )}
                          </TableBody>
                        </Table>
                      </div>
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

      {/* Delete Employee Confirmation Modal */}
      <Dialog open={!!employeeToDelete} onOpenChange={(open) => !open && setEmployeeToDelete(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Remove Employee</DialogTitle>
            <DialogDescription>
              Are you sure you want to remove <strong>{employeeToDelete?.firstName} {employeeToDelete?.lastName}</strong>? This action will soft-delete their profile, salary component assignments, and deactivate their login account. This cannot be undone.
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
              {isDeleting ? "Removing..." : "Remove Employee"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
