import * as React from "react"
import { useForm, Controller } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { toast } from "sonner"
import {
  IconChevronLeft,
  IconChevronRight,
  IconEye,
  IconEyeOff,
  IconKey,
  IconCopy,
  IconCopyCheck,
  IconLoader,
  IconPlus,
  IconTrash,
  IconEdit,
  IconCheck,
  IconX,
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
import { DatePicker } from "@/components/date-picker"

import { type Employee, getNextEmployeeId, getEmployeeComponents } from "@/lib/employees"
import {
  inviteEmployeeSchema,
  updateEmployeeSchema,
} from "@/features/employees/employees.schema"
import {
  useEmployeeDetails,
  useInviteEmployee,
  useUpdateEmployee,
  useEmployees,
} from "@/features/employees/hooks/use-employees"
import { useSalaryComponents } from "@/features/finance/hooks/use-salary-components"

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

function formatINR(amount: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Math.round(amount))
}

const STEPS = [
  { id: 1, title: "Personal Information" },
  { id: 2, title: "Role & Access" },
  { id: 3, title: "Compensation" },
]

export interface EmployeeModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  editEmployeeId: string | null
  initialEmployee?: Employee | null
}

export function EmployeeModal({
  open,
  onOpenChange,
  editEmployeeId,
  initialEmployee,
}: EmployeeModalProps) {
  const [currentStep, setCurrentStep] = React.useState(1)
  const [tempPassword, setTempPassword] = React.useState("")
  const [showPassword, setShowPassword] = React.useState(false)
  const [copied, setCopied] = React.useState(false)
  const [suggestedEmployeeId, setSuggestedEmployeeId] = React.useState<number | null>(null)

  // --- Salary Components state ---
  const [allocatedComponents, setAllocatedComponents] = React.useState<
    Array<{
      componentId: string
      name: string
      category?: "addition" | "deduction"
      schedule?: "every_month" | "annual"
      amount: number
      is_informations?: boolean
    }>
  >([])
  const [selectedComponentId, setSelectedComponentId] = React.useState("")
  const [componentAmount, setComponentAmount] = React.useState("")
  const [allocationError, setAllocationError] = React.useState("")

  // --- Copy components from existing employee state (Invite Flow) ---
  const [additionMode, setAdditionMode] = React.useState<"manual" | "copy">("manual")
  const [copySourceEmployeeId, setCopySourceEmployeeId] = React.useState("")
  const [isCopying, setIsCopying] = React.useState(false)

  // --- Inline edit component amount state (Invite Flow) ---
  const [editingComponentId, setEditingComponentId] = React.useState<string | null>(null)
  const [editingAmount, setEditingAmount] = React.useState("")

  const { data: employeesData, isLoading: isEmployeesLoading } = useEmployees(
    { status: "active", limit: 100 },
    { enabled: open }
  )

  const activeEmployees = React.useMemo(() => {
    const list = employeesData?.employees ?? []
    if (editEmployeeId) {
      return list.filter((e) => e.id !== editEmployeeId)
    }
    return list
  }, [employeesData, editEmployeeId])

  const {
    data: employeeDetails,
    isLoading: isDetailsLoading,
    error: detailsError,
  } = useEmployeeDetails(editEmployeeId)

  const isModalLoading = Boolean(editEmployeeId && isDetailsLoading)

  const { data: salaryComponentsData, error: salaryComponentsError } =
    useSalaryComponents({ enabled: open })

  const availableComponents = React.useMemo(() => {
    const list = salaryComponentsData ?? []
    return list.filter((c) => c.isActive)
  }, [salaryComponentsData])

  const selectedComponentDetails = React.useMemo(() => {
    if (!selectedComponentId) return null
    return availableComponents.find((c) => c.id === selectedComponentId) || null
  }, [selectedComponentId, availableComponents])

  // --- Dynamic Salary Calculations (Full Attendance) ---
  const calculatedSalary = React.useMemo(() => {
    let monthlyAdditions = 0
    let monthlyDeductions = 0
    let annualAdditions = 0
    let annualDeductions = 0

    allocatedComponents.forEach((item) => {
      const catalogItem = availableComponents.find((c) => c.id === item.componentId)
      const category = item.category || catalogItem?.category || "addition"
      const schedule = item.schedule || catalogItem?.schedule || "every_month"
      const amt = Number(item.amount) || 0
      const isInformational = item.is_informations ?? (catalogItem as any)?.is_informations

      if (category === "addition") {
        if (schedule === "every_month") {
          if (!isInformational) {
            monthlyAdditions += amt
          }
          annualAdditions += amt * 12
        } else if (schedule === "annual") {
          annualAdditions += amt
        }
      } else if (category === "deduction") {
        if (schedule === "every_month") {
          if (!isInformational) {
            monthlyDeductions += amt
          }
          annualDeductions += amt * 12
        } else if (schedule === "annual") {
          annualDeductions += amt
        }
      }
    })

    const monthlyPay = monthlyAdditions - monthlyDeductions
    const annualPay = annualAdditions - annualDeductions

    return {
      monthlyPay,
      annualPay,
      monthlyAdditions,
      monthlyDeductions,
      annualAdditions,
      annualDeductions,
      hasComponents: allocatedComponents.length > 0,
    }
  }, [allocatedComponents, availableComponents])

  const inviteEmployeeMutation = useInviteEmployee()
  const updateEmployeeMutation = useUpdateEmployee()

  const {
    register,
    handleSubmit,
    setValue,
    reset,
    control,
    trigger,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm<any>({
    resolver: (values, context, options) => {
      const schema = editEmployeeId ? updateEmployeeSchema : inviteEmployeeSchema
      return zodResolver(schema)(values, context, options)
    },
    defaultValues: {
      firstName: "",
      lastName: "",
      email: "",
      phoneNumber: "",
      employeeId: "",
      panCard: "",
      designation: "",
      joiningDate: new Date().toISOString().split("T")[0],
      password: "",
      bankAccountNo: "",
      confirmBankAccountNo: "",
      ifscCode: "",
      bankCustomerRefNo: "",
      components: [],
    },
  })

  // Handle modal open/close and initialization
  React.useEffect(() => {
    if (!open) {
      setCurrentStep(1)
      setShowPassword(false)
      setCopied(false)
      setAllocationError("")
      setAdditionMode("manual")
      setCopySourceEmployeeId("")
      setIsCopying(false)
      setEditingComponentId(null)
      setEditingAmount("")
      return
    }

    setCurrentStep(1)
    setShowPassword(false)
    setCopied(false)
    setSelectedComponentId("")
    setComponentAmount("")
    setAllocationError("")
    setAdditionMode("manual")
    setCopySourceEmployeeId("")
    setIsCopying(false)
    setEditingComponentId(null)
    setEditingAmount("")

    if (editEmployeeId) {
      // If initial employee data is provided, populate immediately to prevent lag
      if (initialEmployee) {
        reset({
          email: initialEmployee.email,
          firstName: initialEmployee.firstName,
          lastName: initialEmployee.lastName,
          designation: initialEmployee.designation || "",
          joiningDate: initialEmployee.joiningDate ? initialEmployee.joiningDate.split("T")[0] : "",
          password: "",
          employeeId:
            initialEmployee.employeeId !== null && initialEmployee.employeeId !== undefined
              ? String(initialEmployee.employeeId)
              : "",
          panCard: initialEmployee.panCard || "",
          phoneNumber: initialEmployee.phoneNumber || "",
          bankAccountNo: initialEmployee.bankAccountNo || "",
          confirmBankAccountNo: initialEmployee.bankAccountNo || "",
          ifscCode: initialEmployee.ifscCode || "",
          bankCustomerRefNo: initialEmployee.bankCustomerRefNo || "",
          components: [],
        })
      }
    } else {
      // Invite flow: fetch next employee ID and generate temporary password
      const pw = generateTemporaryPassword()
      setTempPassword(pw)
      setAllocatedComponents([])
      getNextEmployeeId()
        .then((res) => setSuggestedEmployeeId(res.nextEmployeeId))
        .catch(() => setSuggestedEmployeeId(null))

      reset({
        email: "",
        firstName: "",
        lastName: "",
        phoneNumber: "",
        designation: "",
        joiningDate: new Date().toISOString().split("T")[0],
        password: pw,
        employeeId: "",
        panCard: "",
        bankAccountNo: "",
        confirmBankAccountNo: "",
        ifscCode: "",
        bankCustomerRefNo: "",
        components: [],
      })
    }
  }, [open, editEmployeeId, initialEmployee, reset])

  // Sync detailed employee record when loaded
  React.useEffect(() => {
    if (open && editEmployeeId && employeeDetails) {
      const mappedComponents = employeeDetails.components
        ? employeeDetails.components.map((c: any) => {
            const catalogItem = availableComponents.find((comp) => comp.id === c.componentId)
            return {
              componentId: c.componentId,
              name: c.name || catalogItem?.name || "Component",
              category: (c.category || catalogItem?.category || "addition") as "addition" | "deduction",
              schedule: (c.schedule || catalogItem?.schedule || "every_month") as "every_month" | "annual",
              amount: c.amount,
              is_informations: c.is_informations ?? (catalogItem as any)?.is_informations,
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
        employeeId:
          employeeDetails.employeeId !== null && employeeDetails.employeeId !== undefined
            ? String(employeeDetails.employeeId)
            : "",
        panCard: employeeDetails.panCard || "",
        phoneNumber: employeeDetails.phoneNumber || "",
        bankAccountNo: employeeDetails.bankAccountNo || "",
        confirmBankAccountNo: employeeDetails.bankAccountNo || "",
        ifscCode: employeeDetails.ifscCode || "",
        bankCustomerRefNo: employeeDetails.bankCustomerRefNo || "",
        components: mappedComponents.map((c: any) => ({ componentId: c.componentId, amount: c.amount })),
      })
      setAllocatedComponents(mappedComponents)
    }
  }, [open, editEmployeeId, employeeDetails, availableComponents, reset])

  // Error notifications
  React.useEffect(() => {
    if (detailsError && open) {
      console.error("Failed to load employee details:", detailsError)
      toast.error("Failed to load employee details")
      onOpenChange(false)
    }
  }, [detailsError, open, onOpenChange])

  React.useEffect(() => {
    if (salaryComponentsError && open) {
      console.error("Failed to load salary components:", salaryComponentsError)
    }
  }, [salaryComponentsError, open])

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
      is_informations: (componentDetails as any).is_informations,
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
    if (editingComponentId === compId) {
      setEditingComponentId(null)
      setEditingAmount("")
    }
    const updated = allocatedComponents.filter((c) => c.componentId !== compId)
    setAllocatedComponents(updated)
    setValue(
      "components",
      updated.map((c) => ({ componentId: c.componentId, amount: c.amount })),
      { shouldValidate: true }
    )
  }

  const handleSelectCopyEmployee = async (employeeId: string) => {
    setCopySourceEmployeeId(employeeId)
    setAllocationError("")
    if (!employeeId) return

    setIsCopying(true)
    try {
      const components = await getEmployeeComponents(employeeId)
      if (!components || components.length === 0) {
        setAllocationError("The selected employee does not have any salary components configured.")
        toast.error("No salary components found for this employee")
        return
      }

      const mapped = components.map((comp) => {
        const catalogItem = availableComponents.find((c) => c.id === comp.componentId)
        return {
          componentId: comp.componentId,
          name: comp.componentName || catalogItem?.name || "Component",
          category: (comp.category || catalogItem?.category || "addition") as "addition" | "deduction",
          schedule: (comp.schedule || catalogItem?.schedule || "every_month") as "every_month" | "annual",
          amount: Number(comp.amount) || 0,
          is_informations: (comp as any).is_informations ?? (catalogItem as any)?.is_informations,
        }
      })

      setAllocatedComponents(mapped)
      setValue(
        "components",
        mapped.map((c) => ({ componentId: c.componentId, amount: c.amount })),
        { shouldValidate: true }
      )
      clearErrors("components")
      const targetEmp = activeEmployees.find((e) => e.id === employeeId)
      const empName = targetEmp ? `${targetEmp.firstName} ${targetEmp.lastName}` : "employee"
      toast.success(`Copied ${mapped.length} component${mapped.length === 1 ? "" : "s"} from ${empName}`)
    } catch (err) {
      console.error("Failed to copy components:", err)
      setAllocationError("Failed to fetch salary components for selected employee.")
      toast.error("Failed to load components for selected employee")
    } finally {
      setIsCopying(false)
    }
  }

  const handleStartEditAmount = (compId: string, currentAmt: number) => {
    setEditingComponentId(compId)
    setEditingAmount(String(currentAmt))
  }

  const handleCancelEditAmount = () => {
    setEditingComponentId(null)
    setEditingAmount("")
  }

  const handleSaveEditAmount = (compId: string) => {
    const num = parseFloat(editingAmount)
    if (isNaN(num) || num < 0) {
      toast.error("Please enter a valid amount (0 or greater)")
      return
    }
    const updated = allocatedComponents.map((c) =>
      c.componentId === compId ? { ...c, amount: num } : c
    )
    setAllocatedComponents(updated)
    setValue(
      "components",
      updated.map((c) => ({ componentId: c.componentId, amount: c.amount })),
      { shouldValidate: true }
    )
    setEditingComponentId(null)
    setEditingAmount("")
  }

  const validateStep = async (step: number): Promise<boolean> => {
    if (step === 1) {
      const step1Fields = ["firstName", "lastName", "email", "phoneNumber", "panCard", "employeeId"]
      const result = await trigger(step1Fields as any)
      return result
    }
    if (step === 2) {
      const step2Fields = editEmployeeId ? ["designation", "joiningDate"] : ["designation", "joiningDate", "password"]
      const result = await trigger(step2Fields as any)
      return result
    }
    return true
  }

  const handleNextStep = async (e?: React.SyntheticEvent) => {
    if (e) {
      e.preventDefault()
      e.stopPropagation()
    }
    const isValid = await validateStep(currentStep)
    if (isValid) {
      setCurrentStep((prev) => Math.min(prev + 1, 3))
    }
  }

  const handlePrevStep = (e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault()
      e.stopPropagation()
    }
    setCurrentStep((prev) => Math.max(prev - 1, 1))
  }

  const handleStepClick = async (stepId: number) => {
    if (stepId === currentStep) return
    if (stepId < currentStep) {
      setCurrentStep(stepId)
    } else {
      // Moving forward requires validating all previous steps
      let canProceed = true
      for (let s = currentStep; s < stepId; s++) {
        const valid = await validateStep(s)
        if (!valid) {
          canProceed = false
          break
        }
      }
      if (canProceed) {
        setCurrentStep(stepId)
      }
    }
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
        phoneNumber: data.phoneNumber,
        bankAccountNo: data.bankAccountNo,
        ifscCode: data.ifscCode,
        bankCustomerRefNo: data.bankCustomerRefNo?.trim() || null,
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

      onOpenChange(false)
    } catch (error: any) {
      console.error(error)
      const message =
        error?.response?.data?.message ||
        (error instanceof Error ? error.message : "Failed to save employee details")
      toast.error(message)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[95vw] sm:max-w-2xl md:max-w-3xl max-h-[92dvh] h-auto flex flex-col p-0 overflow-hidden shadow-2xl border">
        <form
          onSubmit={(e) => {
            if (currentStep < 3) {
              e.preventDefault()
              e.stopPropagation()
              handleNextStep(e)
              return
            }
            handleSubmit(onFormSubmit)(e)
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && currentStep < 3) {
              const target = e.target as HTMLElement
              if (target.tagName === "INPUT" && target.id !== "alloc-amount") {
                e.preventDefault()
                handleNextStep(e)
              }
            }
          }}
          noValidate
          className="flex flex-col max-h-[92dvh] overflow-hidden"
        >
          {/* Header */}
          <DialogHeader className="p-4 sm:p-6 pb-2 sm:pb-3 border-b flex-none bg-background">
            <div className="flex flex-col gap-1">
              <DialogTitle className="text-xl font-bold">
                {editEmployeeId ? "Edit Employee" : "Invite Employee"}
              </DialogTitle>
              <DialogDescription className="text-xs sm:text-sm text-muted-foreground">
                {editEmployeeId
                  ? "Update employee details, credentials, and salary components."
                  : "Send an invitation to join WorkHub with configured access and salary structure."}
              </DialogDescription>
            </div>

            {/* Clean Minimal Stepper with Vertical Hierarchy */}
            <div className="mt-3 pt-2 grid grid-cols-3 gap-2 sm:gap-4 relative">
              {STEPS.map((step) => {
                const isCompleted = currentStep > step.id
                const isCurrent = currentStep === step.id

                return (
                  <button
                    key={step.id}
                    type="button"
                    onClick={() => handleStepClick(step.id)}
                    className={`group flex flex-col items-center text-center pb-1 transition-all relative ${
                      isCurrent
                        ? "cursor-default"
                        : isCompleted
                        ? "cursor-pointer hover:opacity-90"
                        : "cursor-pointer opacity-60 hover:opacity-100"
                    }`}
                  >
                    {/* Step Number on Top */}
                    <span
                      className={`flex items-center justify-center size-6 sm:size-7 rounded-full text-xs font-bold transition-all mb-1 ${
                        isCurrent
                          ? "bg-primary text-primary-foreground shadow-xs"
                          : isCompleted
                          ? "bg-primary/20 text-primary font-semibold"
                          : "bg-muted text-muted-foreground font-normal"
                      }`}
                    >
                      {step.id}
                    </span>

                    {/* Step Title directly below */}
                    <span
                      className={`text-xs sm:text-sm tracking-tight transition-colors truncate max-w-full ${
                        isCurrent
                          ? "font-semibold text-foreground"
                          : isCompleted
                          ? "font-medium text-foreground/80"
                          : "font-normal text-muted-foreground"
                      }`}
                    >
                      {step.title}
                    </span>

                    {/* Minimal indicator bar below */}
                    <div
                      className={`w-full max-w-[80px] sm:max-w-[120px] h-0.5 rounded-full mt-1.5 transition-all ${
                        isCurrent
                          ? "bg-primary"
                          : isCompleted
                          ? "bg-primary/30"
                          : "bg-transparent"
                      }`}
                    />
                  </button>
                )
              })}
            </div>
          </DialogHeader>

          {/* Form Content Area */}
          <div className="p-4 sm:p-6 overflow-y-auto flex-1 min-h-0 bg-background">
            {isModalLoading ? (
              <div className="flex h-64 flex-col items-center justify-center gap-2 text-muted-foreground">
                <IconLoader className="animate-spin text-primary size-8" />
                <span>Loading employee details...</span>
              </div>
            ) : (
              <FieldGroup className="py-0 space-y-4">
                {/* STEP 1: Personal Information */}
                {currentStep === 1 && (
                  <FieldSet className="space-y-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Field>
                        <FieldLabel htmlFor="invite-firstName">First Name</FieldLabel>
                        <Input id="invite-firstName" placeholder="John" maxLength={500} {...register("firstName")} />
                        {errors.firstName && <FieldError>{String(errors.firstName.message)}</FieldError>}
                      </Field>
                      <Field>
                        <FieldLabel htmlFor="invite-lastName">Last Name</FieldLabel>
                        <Input id="invite-lastName" placeholder="Doe" maxLength={500} {...register("lastName")} />
                        {errors.lastName && <FieldError>{String(errors.lastName.message)}</FieldError>}
                      </Field>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <Field>
                        <FieldLabel htmlFor="invite-email">Email Address</FieldLabel>
                        <Input
                          id="invite-email"
                          type="email"
                          placeholder="john.doe@company.com"
                          maxLength={500}
                          readOnly={Boolean(editEmployeeId)}
                          className={editEmployeeId ? "bg-muted/30" : ""}
                          {...register("email")}
                        />
                        {errors.email && <FieldError>{String(errors.email.message)}</FieldError>}
                      </Field>

                      <Field>
                        <FieldLabel htmlFor="invite-phoneNumber">Phone Number</FieldLabel>
                        <Input
                          id="invite-phoneNumber"
                          type="tel"
                          placeholder="9876543210"
                          maxLength={10}
                          {...register("phoneNumber")}
                        />
                        {errors.phoneNumber && <FieldError>{String(errors.phoneNumber.message)}</FieldError>}
                      </Field>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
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
                        <FieldLabel htmlFor="invite-employeeId">
                          Employee ID
                          <span className="ml-1 text-xs text-muted-foreground font-normal">(Optional)</span>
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
                    </div>
                  </FieldSet>
                )}

                {/* STEP 2: Role & Access */}
                {currentStep === 2 && (
                  <FieldSet className="space-y-4">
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
                      <div className="pt-2">
                        <Field>
                          <FieldLabel htmlFor="invite-password">Temporary Password</FieldLabel>
                          <div className="relative flex items-center">
                            <Input
                              id="invite-password"
                              type={showPassword ? "text" : "password"}
                              readOnly
                              className="pr-28 font-mono text-sm bg-muted/30"
                              {...register("password")}
                            />
                            <div className="absolute right-1 flex items-center gap-1">
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-xs"
                                onClick={() => setShowPassword((prev) => !prev)}
                                title={showPassword ? "Hide Password" : "Show Password"}
                              >
                                {showPassword ? (
                                  <IconEyeOff className="size-3.5 text-muted-foreground" />
                                ) : (
                                  <IconEye className="size-3.5 text-muted-foreground" />
                                )}
                              </Button>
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
                          <FieldDescription>
                            The temporary password will be sent to the employee's email address upon invitation.
                          </FieldDescription>
                        </Field>
                      </div>
                    )}
                  </FieldSet>
                )}

                {/* STEP 3: Compensation */}
                {currentStep === 3 && (
                  <FieldSet className="space-y-6">
                    {/* Bank Account Details */}
                    <div>
                      <h4 className="text-sm font-semibold text-foreground mb-3">Bank Account Information</h4>
                      <div className="grid gap-4 sm:grid-cols-2">
                        <Field>
                          <FieldLabel htmlFor="invite-bankAccountNo">Bank Account Number</FieldLabel>
                          <Input
                            id="invite-bankAccountNo"
                            placeholder="1234567890123456"
                            maxLength={32}
                            {...register("bankAccountNo")}
                          />
                          {errors.bankAccountNo && <FieldError>{String(errors.bankAccountNo.message)}</FieldError>}
                        </Field>

                        <Field>
                          <FieldLabel htmlFor="invite-confirmBankAccountNo">Confirm Bank Account Number</FieldLabel>
                          <Input
                            id="invite-confirmBankAccountNo"
                            placeholder="1234567890123456"
                            maxLength={32}
                            {...register("confirmBankAccountNo")}
                          />
                          {errors.confirmBankAccountNo && (
                            <FieldError>{String(errors.confirmBankAccountNo.message)}</FieldError>
                          )}
                        </Field>
                      </div>

                      <div className="grid gap-4 sm:grid-cols-2 mt-4">
                        <Field data-invalid={!!errors.ifscCode}>
                          <FieldLabel htmlFor="invite-ifscCode">IFSC Code / Routing Number</FieldLabel>
                          <Input
                            id="invite-ifscCode"
                            placeholder="ICIC0000011"
                            maxLength={11}
                            aria-invalid={!!errors.ifscCode}
                            {...register("ifscCode", {
                              onChange: (e) => {
                                e.target.value = e.target.value.toUpperCase()
                              },
                            })}
                          />
                          {errors.ifscCode && <FieldError>{String(errors.ifscCode.message)}</FieldError>}
                        </Field>

                        <Field data-invalid={!!errors.bankCustomerRefNo}>
                          <FieldLabel htmlFor="invite-bankCustomerRefNo">
                            Customer Ref Number
                            <span className="ml-1 text-xs text-muted-foreground font-normal">(Optional)</span>
                          </FieldLabel>
                          <Input
                            id="invite-bankCustomerRefNo"
                            placeholder="e.g. REF123456"
                            maxLength={15}
                            className="font-mono"
                            aria-invalid={!!errors.bankCustomerRefNo}
                            {...register("bankCustomerRefNo")}
                          />
                          {errors.bankCustomerRefNo ? (
                            <FieldError>{String(errors.bankCustomerRefNo.message)}</FieldError>
                          ) : (
                            <FieldDescription>
                              Max 15 alphanumeric characters (used in IndusInd payouts)
                            </FieldDescription>
                          )}
                        </Field>
                      </div>
                    </div>

                    {/* Salary Components Allocation */}
                    <div className="border-t pt-5 flex flex-col gap-4">
                      <div className="flex items-center justify-between">
                        <h4 className="text-sm font-semibold text-foreground">
                          Salary Components <span className="text-destructive">*</span>
                        </h4>
                        <span className="text-xs text-muted-foreground">
                          {allocatedComponents.length} component{allocatedComponents.length === 1 ? "" : "s"} added
                        </span>
                      </div>

                      {/* Component Selector & Amount Input */}
                      <div className="bg-muted/30 border rounded-lg p-4 space-y-3">
                        <div className="flex items-center gap-1 p-0.5 bg-muted/70 rounded-md border w-fit">
                          <button
                            type="button"
                            onClick={() => {
                              setAdditionMode("manual")
                              setAllocationError("")
                            }}
                            className={`px-3 py-1 rounded text-xs font-medium transition-all ${
                              additionMode === "manual"
                                ? "bg-background text-foreground shadow-xs"
                                : "text-muted-foreground hover:text-foreground"
                            }`}
                          >
                            Manually add
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setAdditionMode("copy")
                              setAllocationError("")
                            }}
                            className={`px-3 py-1 rounded text-xs font-medium transition-all ${
                              additionMode === "copy"
                                ? "bg-background text-foreground shadow-xs"
                                : "text-muted-foreground hover:text-foreground"
                            }`}
                          >
                            Copy from employee
                          </button>
                        </div>

                        {additionMode === "copy" ? (
                          <div className="space-y-3 pt-1">
                            <div className="grid gap-3 sm:grid-cols-12 items-end">
                              <Field className="sm:col-span-12">
                                <FieldLabel htmlFor="copy-employee-select">Select Employee</FieldLabel>
                                <Select
                                  value={copySourceEmployeeId}
                                  onValueChange={handleSelectCopyEmployee}
                                  disabled={isCopying || isEmployeesLoading}
                                >
                                  <SelectTrigger id="copy-employee-select">
                                    <SelectValue
                                      placeholder={
                                        isEmployeesLoading
                                          ? "Loading employees..."
                                          : activeEmployees.length === 0
                                          ? "No other active employees available"
                                          : "Choose an employee to copy salary components from..."
                                      }
                                    />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectGroup>
                                      {activeEmployees.map((emp) => (
                                        <SelectItem key={emp.id} value={emp.id}>
                                          {emp.firstName} {emp.lastName}
                                          {emp.designation ? ` (${emp.designation})` : ""}
                                          {emp.employeeId ? ` · #${emp.employeeId}` : ""}
                                        </SelectItem>
                                      ))}
                                    </SelectGroup>
                                  </SelectContent>
                                </Select>
                              </Field>
                            </div>

                            {isCopying && (
                              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                <IconLoader className="size-3.5 animate-spin text-primary" />
                                <span>Copying salary structure...</span>
                              </div>
                            )}

                            {allocationError && <FieldError>{allocationError}</FieldError>}

                            <FieldDescription>
                              Selecting an employee will automatically load and populate their configured salary components into the table below.
                            </FieldDescription>
                          </div>
                        ) : (
                          /* Manual Add Flow */
                          <div className="space-y-3">
                            <div className="grid gap-3 sm:grid-cols-12 items-end">
                              <Field className="sm:col-span-6">
                                <FieldLabel htmlFor="alloc-component">Select Component</FieldLabel>
                                <Select value={selectedComponentId} onValueChange={setSelectedComponentId}>
                                  <SelectTrigger id="alloc-component">
                                    <SelectValue placeholder="Choose salary component..." />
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

                              <Field className="sm:col-span-4">
                                <FieldLabel htmlFor="alloc-amount">
                                  {selectedComponentDetails ? (
                                    <span>
                                      Amount ({selectedComponentDetails.schedule === "annual" ? "Annual" : "Monthly"})
                                    </span>
                                  ) : (
                                    <span>Amount (₹)</span>
                                  )}
                                </FieldLabel>
                                <Input
                                  id="alloc-amount"
                                  type="number"
                                  placeholder="e.g. 50000"
                                  value={componentAmount}
                                  onChange={(e) => setComponentAmount(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter") {
                                      e.preventDefault()
                                      handleAddAllocatedComponent()
                                    }
                                  }}
                                />
                              </Field>

                              <div className="sm:col-span-2">
                                <Button
                                  type="button"
                                  variant="secondary"
                                  className="w-full"
                                  onClick={handleAddAllocatedComponent}
                                >
                                  <IconPlus className="size-4 mr-1" />
                                  Add
                                </Button>
                              </div>
                            </div>

                            {selectedComponentDetails && (
                              <div className="flex flex-wrap items-center gap-2 text-xs bg-background/80 rounded-md px-3 py-2 border">
                                <span className="text-muted-foreground">Component:</span>
                                <span className="font-medium text-foreground">{selectedComponentDetails.name}</span>
                                <span className="text-muted-foreground/50">•</span>
                                <span className="text-muted-foreground">Schedule:</span>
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
                          </div>
                        )}
                      </div>

                      {/* Allocated Components Table */}
                      <div
                        className={`border rounded-lg overflow-hidden bg-card ${
                          errors.components ? "border-destructive/60 ring-1 ring-destructive/30" : ""
                        }`}
                      >
                        <Table>
                          <TableHeader className="bg-muted/50">
                            <TableRow>
                              <TableHead className="py-2.5 text-xs font-semibold">Component</TableHead>
                              <TableHead className="py-2.5 text-xs font-semibold">Frequency</TableHead>
                              <TableHead className="py-2.5 text-xs font-semibold">Type</TableHead>
                              <TableHead className="py-2.5 text-xs font-semibold text-right">Amount</TableHead>
                              <TableHead className="py-2.5 text-xs font-semibold text-right w-20">Action</TableHead>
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
                                const isEditing = editingComponentId === item.componentId

                                return (
                                  <TableRow key={item.componentId} className="hover:bg-muted/30">
                                    <TableCell className="py-2.5 text-xs font-medium text-foreground">
                                      {item.name}
                                    </TableCell>
                                    <TableCell className="py-2.5 text-xs">
                                      <Badge variant="outline" className="text-[11px] h-5 px-1.5 font-normal">
                                        {frequencyLabel}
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
                                    <TableCell className="py-2.5 text-xs text-right">
                                      {isEditing ? (
                                        <div className="flex flex-col items-end gap-1">
                                          <Input
                                            type="number"
                                            min={0}
                                            step="any"
                                            autoFocus
                                            value={editingAmount}
                                            onChange={(e) => setEditingAmount(e.target.value)}
                                            onKeyDown={(e) => {
                                              if (e.key === "Enter") {
                                                e.preventDefault()
                                                e.stopPropagation()
                                                handleSaveEditAmount(item.componentId)
                                              } else if (e.key === "Escape") {
                                                e.preventDefault()
                                                e.stopPropagation()
                                                handleCancelEditAmount()
                                              }
                                            }}
                                            className="h-7 w-28 text-right font-mono text-xs px-2"
                                          />
                                          <span className="text-[10px] text-muted-foreground font-sans">
                                            {frequencyLabel} · {typeLabel}
                                          </span>
                                        </div>
                                      ) : (
                                        <div className="flex flex-col items-end">
                                          <span className="font-semibold font-mono text-foreground">
                                            {formatINR(item.amount)}
                                          </span>
                                          <span className="text-[10px] text-muted-foreground font-sans">
                                            {frequencyLabel} · {typeLabel}
                                          </span>
                                        </div>
                                      )}
                                    </TableCell>
                                    <TableCell className="py-2.5 text-xs text-right">
                                      {isEditing ? (
                                        <div className="flex items-center justify-end gap-1">
                                          <Button
                                            type="button"
                                            variant="ghost"
                                            size="icon-xs"
                                            className="text-emerald-600 hover:bg-emerald-500/10 hover:text-emerald-700"
                                            onClick={() => handleSaveEditAmount(item.componentId)}
                                            title="Save amount"
                                          >
                                            <IconCheck className="size-3.5" />
                                          </Button>
                                          <Button
                                            type="button"
                                            variant="ghost"
                                            size="icon-xs"
                                            className="text-muted-foreground hover:bg-muted hover:text-foreground"
                                            onClick={handleCancelEditAmount}
                                            title="Cancel"
                                          >
                                            <IconX className="size-3.5" />
                                          </Button>
                                        </div>
                                      ) : (
                                        <div className="flex items-center justify-end gap-1">
                                          <Button
                                            type="button"
                                            variant="ghost"
                                            size="icon-xs"
                                            className="text-muted-foreground hover:bg-muted hover:text-foreground"
                                            onClick={() => handleStartEditAmount(item.componentId, item.amount)}
                                            title="Edit amount"
                                          >
                                            <IconEdit className="size-3.5" />
                                          </Button>
                                          <Button
                                            type="button"
                                            variant="ghost"
                                            size="icon-xs"
                                            className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                                            onClick={() => handleRemoveAllocatedComponent(item.componentId)}
                                            title="Remove component"
                                          >
                                            <IconTrash className="size-3.5" />
                                          </Button>
                                        </div>
                                      )}
                                    </TableCell>
                                  </TableRow>
                                )
                              })
                            ) : (
                              <TableRow>
                                <TableCell colSpan={5} className="py-6 text-center text-xs text-muted-foreground">
                                  No salary components allocated yet. Select and add components above.
                                </TableCell>
                              </TableRow>
                            )}
                          </TableBody>
                        </Table>
                      </div>

                      {/* Informational Salary Summary (Monthly Pay & Annual Pay with Full Attendance) */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 sm:p-4 rounded-lg bg-muted/40 border">
                        <div className="flex flex-col gap-1">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                              Monthly Pay
                            </span>
                            <Badge variant="outline" className="text-[10px] h-4 px-1.5 font-normal text-muted-foreground">
                              Full Attendance
                            </Badge>
                          </div>
                          <div className="text-xl sm:text-2xl font-bold font-mono text-foreground tracking-tight">
                            {formatINR(calculatedSalary.monthlyPay)}
                          </div>
                          <div className="text-[11px] text-muted-foreground">
                            {calculatedSalary.monthlyDeductions > 0 ? (
                              <span>
                                Gross: {formatINR(calculatedSalary.monthlyAdditions)} · Deductions: {formatINR(calculatedSalary.monthlyDeductions)}
                              </span>
                            ) : (
                              <span>Expected pay per month with full attendance</span>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-col gap-1 sm:border-l sm:pl-4 border-t sm:border-t-0 pt-3 sm:pt-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                              Annual Pay
                            </span>
                            <Badge variant="secondary" className="text-[10px] h-4 px-1.5 font-normal bg-primary/10 text-primary border-primary/20">
                              Annualized CTC
                            </Badge>
                          </div>
                          <div className="text-xl sm:text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400 tracking-tight">
                            {formatINR(calculatedSalary.annualPay)}
                          </div>
                          <div className="text-[11px] text-muted-foreground">
                            {calculatedSalary.annualDeductions > 0 ? (
                              <span>
                                Gross: {formatINR(calculatedSalary.annualAdditions)} · Deductions: {formatINR(calculatedSalary.annualDeductions)}
                              </span>
                            ) : (
                              <span>Total expected annual compensation</span>
                            )}
                          </div>
                        </div>
                      </div>

                      {errors.components && (
                        <FieldError>
                          {String(
                            errors.components?.message ||
                              errors.components?.root?.message ||
                              "At least one salary component is required"
                          )}
                        </FieldError>
                      )}
                    </div>
                  </FieldSet>
                )}
              </FieldGroup>
            )}
          </div>

          {/* Footer with Step Navigation */}
          <DialogFooter className="p-3.5 sm:p-5 border-t bg-muted/10 flex-none flex-row justify-between items-center gap-2">
            <div>
              {currentStep > 1 ? (
                <Button
                  key="modal-back-btn"
                  type="button"
                  variant="outline"
                  onClick={handlePrevStep}
                  disabled={isSubmitting}
                >
                  <IconChevronLeft className="size-4 mr-1" />
                  Back
                </Button>
              ) : (
                <Button
                  key="modal-cancel-btn"
                  type="button"
                  variant="ghost"
                  onClick={() => onOpenChange(false)}
                  disabled={isSubmitting}
                >
                  Cancel
                </Button>
              )}
            </div>

            <div className="flex items-center gap-2">
              {currentStep < 3 ? (
                <Button
                  key="modal-next-btn"
                  type="button"
                  onClick={handleNextStep}
                  disabled={isModalLoading}
                >
                  <span>Next</span>
                  <IconChevronRight className="size-4 ml-1" />
                </Button>
              ) : (
                <Button
                  key="modal-submit-btn"
                  type="submit"
                  disabled={isSubmitting || isModalLoading}
                >
                  {isSubmitting
                    ? editEmployeeId
                      ? "Saving..."
                      : "Inviting..."
                    : editEmployeeId
                    ? "Save Changes"
                    : "Send Invitation"}
                </Button>
              )}
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
