import * as React from "react"
import { useForm, Controller } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { toast } from "sonner"
import {
  IconPlus,
  IconDotsVertical,
  IconCircleCheckFilled,
  IconLoader,
  IconDownload,
  IconArrowLeft,
  IconChecks,
  IconSend,
} from "@tabler/icons-react"
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
} from "@tanstack/react-table"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Checkbox } from "@/components/ui/checkbox"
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
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Field,
  FieldGroup,
  FieldLabel,
  FieldError,
  FieldSet,
  FieldDescription,
} from "@/components/ui/field"
import {
  // ... existing imports
  downloadPayrollSlips,
  downloadSelectedPayrollSlips,
} from "@/lib/finance"

import { useNavigate, useLocation } from "react-router-dom"
import {
  getBankConfig,
  upsertBankConfig,
  getPayrollReport,
  downloadPayrollExcel,
  sendPayrollSlips,
  sendSelectedPayrollSlips,
  getSalaryComponents,
  createSalaryComponent,
  updateSalaryComponent,
  deleteSalaryComponent,
  type SalaryComponent,
  type PayrollReportResponse,
} from "@/lib/finance"
import {
  upsertBankConfigSchema,
  salaryComponentSchema,
} from "@/features/finance/finance.schema"

// ------------------------------------------------------------------
// Sub-component: Salary Components Table
// ------------------------------------------------------------------
interface SalaryComponentsTableProps {
  data: SalaryComponent[]
  onEdit: (component: SalaryComponent) => void
  onDelete: (id: string) => void
}

function SalaryComponentsTable({ data, onEdit, onDelete }: SalaryComponentsTableProps) {
  const columns = React.useMemo<ColumnDef<SalaryComponent>[]>(
    () => [
      {
        accessorKey: "name",
        header: "Name",
        cell: (info) => (
          <div className="flex items-center gap-2">
            <span className="font-semibold text-foreground">{String(info.getValue())}</span>
            {info.row.original.isBasic && (
              <Badge variant="default" className="bg-primary/10 text-primary hover:bg-primary/20 border-0 text-[10px] py-0 px-1.5 h-5">
                Basic
              </Badge>
            )}
          </div>
        ),
      },
      {
        accessorKey: "category",
        header: "Category",
        cell: (info) => {
          const val = String(info.getValue())
          return (
            <Badge variant={val === "addition" ? "default" : "secondary"}>
              {val === "addition" ? "Addition" : "Deduction"}
            </Badge>
          )
        },
      },
      {
        accessorKey: "schedule",
        header: "Schedule",
        cell: (info) => {
          const val = String(info.getValue())
          return val === "every_month" ? "Every Month" : "Annual"
        },
      },
      {
        accessorKey: "releaseMonth",
        header: "Release Month",
        cell: (info) => {
          const val = info.getValue()
          if (!val) return "-"
          return [
            "January", "February", "March", "April", "May", "June",
            "July", "August", "September", "October", "November", "December"
          ][Number(val) - 1]
        },
      },
      {
        accessorKey: "isActive",
        header: "Status",
        cell: (info) => {
          const isActive = !!info.getValue()
          return (
            <Badge variant="outline" className="px-1.5 text-muted-foreground">
              {isActive ? (
                <IconCircleCheckFilled className="fill-green-500 dark:fill-green-400" />
              ) : (
                <IconLoader className="animate-spin text-amber-500" />
              )}
              {isActive ? "Active" : "Inactive"}
            </Badge>
          )
        },
      },
      {
        id: "actions",
        cell: (info) => (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="flex size-8 text-muted-foreground data-[state=open]:bg-muted ml-auto" size="icon">
                <IconDotsVertical className="size-4" />
                <span className="sr-only">Open menu</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-36">
              <DropdownMenuItem onClick={() => onEdit(info.row.original)}>
                Edit Component
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                className="text-destructive focus:bg-destructive/10 focus:text-destructive"
                onClick={() => {
                  if (confirm("Are you sure you want to delete this salary component?")) {
                    onDelete(info.row.original.id)
                  }
                }}
              >
                Delete Component
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ),
      },
    ],
    [onEdit, onDelete]
  )

  const table = useReactTable({
    data,
    columns,
    getCoreRowModel: getCoreRowModel(),
  })

  return (
    <div className="border rounded-md bg-card overflow-x-auto">
      <Table>
        <TableHeader className="bg-muted">
          {table.getHeaderGroups().map((headerGroup) => (
            <TableRow key={headerGroup.id}>
              {headerGroup.headers.map((header) => (
                <TableHead key={header.id}>
                  {header.isPlaceholder
                    ? null
                    : flexRender(header.column.columnDef.header, header.getContext())}
                </TableHead>
              ))}
            </TableRow>
          ))}
        </TableHeader>
        <TableBody>
          {table.getRowModel().rows.length ? (
            table.getRowModel().rows.map((row) => (
              <TableRow key={row.id}>
                {row.getVisibleCells().map((cell) => (
                  <TableCell key={cell.id}>
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </TableCell>
                ))}
              </TableRow>
            ))
          ) : (
            <TableRow>
              <TableCell colSpan={6} className="h-24 text-center text-muted-foreground">
                No salary components found.
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  )
}

// ------------------------------------------------------------------
// Main Component: PayrollPage
// ------------------------------------------------------------------
export default function PayrollPage() {
  const navigate = useNavigate()
  const location = useLocation()

  // Sync tab with route path mapping
  const [activeSubTab, setActiveSubTab] = React.useState(() => {
    const path = location.pathname
    if (path === "/payroll/salary") return "salary"
    if (path === "/payroll/run") return "payrollRun"
    return "company"
  })

  // --- Salary Components States ---
  const [components, setComponents] = React.useState<SalaryComponent[]>([])
  const [isComponentsLoading, setIsComponentsLoading] = React.useState(false)
  const [isAddOpen, setIsAddOpen] = React.useState(false)
  const [isEditOpen, setIsEditOpen] = React.useState(false)
  const [selectedComponent, setSelectedComponent] = React.useState<SalaryComponent | null>(null)

  // --- Payroll Run States ---
  const [isRunOpen, setIsRunOpen] = React.useState(false)
  const [runStep, setRunStep] = React.useState(1)
  const [selectedYear, setSelectedYear] = React.useState(new Date().getFullYear())
  const [selectedMonth, setSelectedMonth] = React.useState(new Date().getMonth() + 1)
  const [reportData, setReportData] = React.useState<PayrollReportResponse | null>(null)
  const [isReportLoading, setIsReportLoading] = React.useState(false)
  const [reportError, setReportError] = React.useState<string | null>(null)
  const [isDownloading, setIsDownloading] = React.useState(false)
  const [isSendingSlips, setIsSendingSlips] = React.useState(false)
  const [isDownloadingSlips, setIsDownloadingSlips] = React.useState(false)
  const [isSendingSelectedSlips, setIsSendingSelectedSlips] = React.useState(false)
  const [isDownloadingSelectedSlips, setIsDownloadingSelectedSlips] = React.useState(false)
  const [selectedEmployeeIds, setSelectedEmployeeIds] = React.useState<string[]>([])

  // --- Bank Config View/Edit States ---
  const [isBankEditMode, setIsBankEditMode] = React.useState(false)
  const [loadedBankConfig, setLoadedBankConfig] = React.useState<any | null>(null)

  // --- Forms setup ---
  const bankForm = useForm<any>({
    resolver: zodResolver(upsertBankConfigSchema),
    defaultValues: {
      debitAccountNumber: "",
      transactionType: "NEFT",
      beneficiaryCode: "",
    },
  })

  const addComponentForm = useForm<any>({
    resolver: zodResolver(salaryComponentSchema),
    defaultValues: {
      name: "",
      category: "addition",
      schedule: "every_month",
      releaseMonth: null,
      isInformational: false,
      isBasic: false,
    },
  })

  const editComponentForm = useForm<any>({
    resolver: zodResolver(salaryComponentSchema),
  })

  const addSchedule = addComponentForm.watch("schedule")
  const editSchedule = editComponentForm.watch("schedule")

  // --- Initialization & Fetchers ---
  const loadBankConfig = React.useCallback(async () => {
    try {
      const config = await getBankConfig()
      if (config) {
        setLoadedBankConfig(config)
        bankForm.reset({
          debitAccountNumber: config.debitAccountNumber,
          transactionType: config.transactionType,
          beneficiaryCode: config.beneficiaryCode || "",
        })
      }
    } catch {
      toast.error("Failed to load bank configurations.")
    }
  }, [bankForm])

  const loadSalaryComponents = React.useCallback(async () => {
    setIsComponentsLoading(true)
    try {
      const list = await getSalaryComponents()
      setComponents(list)
    } catch {
      toast.error("Failed to load salary components.")
    } finally {
      setIsComponentsLoading(false)
    }
  }, [])

  const handleDownloadExcel = async () => {
    setIsDownloading(true)
    try {
      const blob = await downloadPayrollExcel(selectedYear, selectedMonth)
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = `payroll-${selectedYear}-${selectedMonth}.xlsx`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      window.URL.revokeObjectURL(url)
      toast.success("Excel downloaded successfully!")
    } catch (err: any) {
      console.error(err)
      toast.error("Failed to download Excel file.")
    } finally {
      setIsDownloading(false)
    }
  }

  const handleDownloadPayrollSlips = async () => {
  setIsDownloadingSlips(true)
  try {
    const blob = await downloadPayrollSlips(selectedYear, selectedMonth)
    const url = window.URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `payroll-slips-${selectedYear}-${selectedMonth}.zip`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    window.URL.revokeObjectURL(url)
    toast.success("Salary slips ZIP downloaded successfully!")
  } catch (err: any) {
    console.error(err)
    toast.error(err?.response?.data?.message || "Failed to download salary slips.")
  } finally {
    setIsDownloadingSlips(false)
  }
}

  const handleSendSlips = async () => {
    setIsSendingSlips(true)
    try {
      await sendPayrollSlips(selectedYear, selectedMonth)
      toast.success(
        "Salary slips batch generation and dispatch initiated successfully in the background!"
      )
    } catch (err: any) {
      console.error(err)
      toast.error(err?.response?.data?.message || "Failed to initiate sending salary slips.")
    } finally {
      setIsSendingSlips(false)
    }
  }

  const handleToggleSelectedEmployee = (employeeId: string) => {
    setSelectedEmployeeIds((prev) =>
      prev.includes(employeeId)
        ? prev.filter((id) => id !== employeeId)
        : [...prev, employeeId]
    )
  }

  const handleSelectAllEmployees = () => {
    if (!reportData) return
    const allEmployeeIds = reportData.employees.map((emp) => emp.employeeId)
    const allSelected = allEmployeeIds.length > 0 && allEmployeeIds.every((id) => selectedEmployeeIds.includes(id))

    setSelectedEmployeeIds((prev) => {
      if (allSelected) {
        return prev.filter((id) => !allEmployeeIds.includes(id))
      }
      return Array.from(new Set([...prev, ...allEmployeeIds]))
    })
  }

  const handleDownloadSelectedSlips = async () => {
    if (!reportData || selectedEmployeeIds.length === 0) {
      toast.error("Please select at least one employee to download a payslip.")
      return
    }

    setIsDownloadingSelectedSlips(true)
    try {
      const blob = await downloadSelectedPayrollSlips(selectedYear, selectedMonth, selectedEmployeeIds)
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = `payroll-selected-slips-${selectedYear}-${selectedMonth}.zip`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      window.URL.revokeObjectURL(url)
      toast.success("Selected salary slips downloaded successfully!")
    } catch (err: any) {
      console.error(err)
      toast.error(err?.response?.data?.message || "Failed to download selected salary slips.")
    } finally {
      setIsDownloadingSelectedSlips(false)
    }
  }

  const handleSendSelectedSlips = async () => {
    if (!reportData || selectedEmployeeIds.length === 0) {
      toast.error("Please select at least one employee to send a payslip.")
      return
    }

    setIsSendingSelectedSlips(true)
    try {
      await sendSelectedPayrollSlips(selectedYear, selectedMonth, selectedEmployeeIds)
      toast.success("Selected payslips are being generated and emailed in the background.")
    } catch (err: any) {
      console.error(err)
      toast.error(err?.response?.data?.message || "Failed to send selected payslips.")
    } finally {
      setIsSendingSelectedSlips(false)
    }
  }

  // Sync tab status when URL path changes
  React.useEffect(() => {
    if (location.pathname === "/payroll" || location.pathname === "/payroll/") {
      navigate("/payroll/company", { replace: true })
    } else {
      const path = location.pathname
      if (path === "/payroll/salary") {
        setActiveSubTab("salary")
      } else if (path === "/payroll/run") {
        setActiveSubTab("payrollRun")
      } else {
        setActiveSubTab("company")
      }
    }
  }, [location.pathname, navigate])

  React.useEffect(() => {
    loadBankConfig()
    loadSalaryComponents()
  }, [loadBankConfig, loadSalaryComponents])

  const handleTabChange = (val: string) => {
    setActiveSubTab(val)
    if (val === "payrollRun") {
      navigate("/payroll/run")
    } else {
      navigate(`/payroll/${val}`)
    }
  }

  // --- Form Submissions ---
  const onBankSubmit = async (data: any) => {
    const codeMap: Record<string, string> = {
      NEFT: "N",
      IMPS: "IMPS",
      IFTO: "I",
      RTGS: "R",
    }
    const payload = {
      ...data,
      transactionType: codeMap[data.transactionType] || data.transactionType,
    }
    try {
      await upsertBankConfig(payload)
      toast.success("Bank configuration saved successfully!")
      setLoadedBankConfig({
        debitAccountNumber: data.debitAccountNumber,
        transactionType: data.transactionType,
        beneficiaryCode: data.beneficiaryCode || "",
      })
      setIsBankEditMode(false)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save bank config.")
    }
  }

  const handleCancelBankEdit = () => {
    if (loadedBankConfig) {
      bankForm.reset({
        debitAccountNumber: loadedBankConfig.debitAccountNumber,
        transactionType: loadedBankConfig.transactionType,
        beneficiaryCode: loadedBankConfig.beneficiaryCode || "",
      })
    } else {
      bankForm.reset({
        debitAccountNumber: "",
        transactionType: "NEFT",
        beneficiaryCode: "",
      })
    }
    setIsBankEditMode(false)
  }

  const onAddSalaryComponentSubmit = async (data: any) => {
    try {
      const payload = {
        name: data.name,
        category: data.category,
        schedule: data.schedule,
        releaseMonth: data.schedule === "annual" ? Number(data.releaseMonth) : null,
        isInformational: data.isInformational,
        isBasic: data.isBasic,
      }
      await createSalaryComponent(payload)
      toast.success("Salary component created successfully!")
      setIsAddOpen(false)
      addComponentForm.reset()
      loadSalaryComponents()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to create salary component.")
    }
  }

  const onEditSalaryComponentSubmit = async (data: any) => {
    if (!selectedComponent) return
    try {
      const payload = {
        name: data.name,
        category: data.category,
        schedule: data.schedule,
        releaseMonth: data.schedule === "annual" ? Number(data.releaseMonth) : null,
        isActive: data.isActive,
        isInformational: data.isInformational,
        isBasic: data.isBasic,
      }
      await updateSalaryComponent(selectedComponent.id, payload)
      toast.success("Salary component updated successfully!")
      setIsEditOpen(false)
      loadSalaryComponents()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update salary component.")
    }
  }

  const handleDeleteSalaryComponent = async (id: string) => {
    try {
      await deleteSalaryComponent(id)
      toast.success("Salary component deleted successfully!")
      loadSalaryComponents()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete salary component.")
    }
  }

  return (
    <div className="flex flex-1 flex-col">
      {/* Page Header */}
      <div className="flex flex-col gap-1 px-4 lg:px-6 py-4 md:py-6">
        <h2 className="text-2xl font-bold tracking-tight text-foreground">Payroll</h2>
        <p className="text-sm text-muted-foreground">
          Configure bank specifications, global flat additions, and customized individual adjustments.
        </p>
      </div>

      {/* Tabs Layout */}
      <Tabs
        value={activeSubTab}
        onValueChange={handleTabChange}
        className="w-full flex-col justify-start gap-6"
      >
        <div className="px-4 lg:px-6 border-b pb-4">
          <TabsList className="flex w-fit bg-muted p-1 rounded-md">
            <TabsTrigger value="company">Company Settings</TabsTrigger>
            <TabsTrigger value="salary">Salary Components</TabsTrigger>
            <TabsTrigger value="payrollRun">Payroll Run</TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="company" className="px-4 lg:px-6 py-4 max-w-xl">
          <form onSubmit={bankForm.handleSubmit(onBankSubmit)} noValidate className="flex flex-col gap-6">
            <FieldGroup>
              <FieldSet>
                <Field>
                  <FieldLabel htmlFor="debitAccountNumber">Debit Account Number</FieldLabel>
                  <Input
                    id="debitAccountNumber"
                    readOnly={!isBankEditMode}
                    className={cn(
                      "transition-all duration-200",
                      !isBankEditMode && "border-transparent bg-transparent shadow-none px-0 cursor-default focus-visible:ring-0 focus-visible:border-transparent"
                    )}
                    placeholder="Enter debit account number"
                    {...bankForm.register("debitAccountNumber")}
                  />
                  {bankForm.formState.errors.debitAccountNumber && (
                    <FieldError>{String(bankForm.formState.errors.debitAccountNumber.message)}</FieldError>
                  )}
                </Field>

                <Field>
                  <FieldLabel htmlFor="transactionType">Transaction Type</FieldLabel>
                  <Controller
                    name="transactionType"
                    control={bankForm.control}
                    render={({ field }) => (
                      <Select value={field.value} onValueChange={field.onChange} disabled={!isBankEditMode}>
                        <SelectTrigger
                          id="transactionType"
                          className={cn(
                            "transition-all duration-200 disabled:opacity-100 disabled:text-foreground disabled:cursor-default disabled:bg-transparent",
                            !isBankEditMode && "border-transparent bg-transparent shadow-none px-0 [&_svg]:hidden"
                          )}
                          disabled={!isBankEditMode}
                        >
                          <SelectValue placeholder="Select type" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectGroup>
                            <SelectItem value="NEFT">NEFT</SelectItem>
                            <SelectItem value="IMPS">IMPS</SelectItem>
                            <SelectItem value="IFTO">IFTO</SelectItem>
                            <SelectItem value="RTGS">RTGS</SelectItem>
                          </SelectGroup>
                        </SelectContent>
                      </Select>
                    )}
                  />
                  {bankForm.formState.errors.transactionType && (
                    <FieldError>{String(bankForm.formState.errors.transactionType.message)}</FieldError>
                  )}
                </Field>

                <Field>
                  <FieldLabel htmlFor="beneficiaryCode">Beneficiary Code</FieldLabel>
                  <Input
                    id="beneficiaryCode"
                    readOnly={!isBankEditMode}
                    className={cn(
                      "transition-all duration-200",
                      !isBankEditMode && "border-transparent bg-transparent shadow-none px-0 cursor-default focus-visible:ring-0 focus-visible:border-transparent"
                    )}
                    placeholder="Enter beneficiary code (optional)"
                    {...bankForm.register("beneficiaryCode")}
                  />
                  {bankForm.formState.errors.beneficiaryCode && (
                    <FieldError>{String(bankForm.formState.errors.beneficiaryCode.message)}</FieldError>
                  )}
                </Field>
              </FieldSet>

              <Field>
                {isBankEditMode ? (
                  <div className="flex gap-2">
                    <Button type="submit" disabled={bankForm.formState.isSubmitting} className="w-fit">
                      {bankForm.formState.isSubmitting ? "Saving..." : "Save Config"}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={handleCancelBankEdit}
                      disabled={bankForm.formState.isSubmitting}
                      className="w-fit"
                    >
                      Cancel
                    </Button>
                  </div>
                ) : (
                  <Button type="button" onClick={() => setIsBankEditMode(true)} className="w-fit">
                    Edit Settings
                  </Button>
                )}
              </Field>
            </FieldGroup>
          </form>
        </TabsContent>

        {/* 2. Salary Components Tab */}
        <TabsContent value="salary" className="px-4 lg:px-6 py-4 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <div className="flex flex-col gap-1">
              <h3 className="text-base font-semibold text-foreground">Salary Components Catalog</h3>
              <p className="text-sm text-muted-foreground">
                Manage base salary earnings additions and custom deduction component definitions.
              </p>
            </div>
            <Button
              onClick={() => {
                addComponentForm.reset({
                  name: "",
                  category: "addition",
                  schedule: "every_month",
                  releaseMonth: null,
                  isInformational: false,
                  isBasic: false,
                })
                setIsAddOpen(true)
              }}
              size="sm"
            >
              <IconPlus className="size-4 mr-2" />
              Add Component
            </Button>
          </div>

          {isComponentsLoading ? (
            <div className="flex items-center justify-center p-8">
              <IconLoader className="animate-spin text-muted-foreground size-8" />
            </div>
          ) : (
            <SalaryComponentsTable
              data={components}
              onEdit={(comp) => {
                setSelectedComponent(comp)
                editComponentForm.reset({
                  name: comp.name,
                  category: comp.category,
                  schedule: comp.schedule,
                  releaseMonth: comp.releaseMonth,
                  isActive: comp.isActive,
                  isInformational: comp.isInformational,
                  isBasic: comp.isBasic,
                })
                setIsEditOpen(true)
              }}
              onDelete={handleDeleteSalaryComponent}
            />
          )}
        </TabsContent>

        {/* 3. Payroll Run Tab */}
        <TabsContent value="payrollRun" className="px-4 lg:px-6 py-4 flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <h3 className="text-base font-semibold text-foreground">Run Payroll</h3>
            <p className="text-sm text-muted-foreground">
              Generate the transaction payroll payout report for employee salaries.
            </p>
          </div>
          <div>
            <Button onClick={() => {
              setRunStep(1)
              setReportData(null)
              setReportError(null)
              setIsRunOpen(true)
            }} className="w-fit">
              Generate Payroll Report
            </Button>
          </div>
        </TabsContent>
      </Tabs>

      {/* --- Salary Component Add Modal --- */}
      <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
        <DialogContent className="sm:max-w-md">
          <form onSubmit={addComponentForm.handleSubmit(onAddSalaryComponentSubmit)}>
            <DialogHeader>
              <DialogTitle>Add Salary Component</DialogTitle>
              <DialogDescription>
                Create a new company salary calculation component.
              </DialogDescription>
            </DialogHeader>

            <div className="-mx-4 no-scrollbar max-h-[100dvh] overflow-y-auto px-4">
                <FieldGroup className="py-4">
              <FieldSet>
                <Field>
                  <FieldLabel htmlFor="comp-name">Component Name</FieldLabel>
                  <Input id="comp-name" required placeholder="HRA, Professional Tax" {...addComponentForm.register("name")} />
                  {addComponentForm.formState.errors.name && (
                    <FieldError>{String(addComponentForm.formState.errors.name.message)}</FieldError>
                  )}
                </Field>

                <Field>
                  <FieldLabel htmlFor="comp-category">Category</FieldLabel>
                  <Controller
                    name="category"
                    control={addComponentForm.control}
                    render={({ field }) => (
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger id="comp-category">
                          <SelectValue placeholder="Select Category" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="addition">Addition (Earning)</SelectItem>
                          <SelectItem value="deduction">Deduction</SelectItem>
                        </SelectContent>
                      </Select>
                    )}
                  />
                  {addComponentForm.formState.errors.category && (
                    <FieldError>{String(addComponentForm.formState.errors.category.message)}</FieldError>
                  )}
                </Field>

                <Field>
                  <FieldLabel htmlFor="comp-schedule">Schedule</FieldLabel>
                  <Controller
                    name="schedule"
                    control={addComponentForm.control}
                    render={({ field }) => (
                      <Select value={field.value} onValueChange={(val) => {
                        field.onChange(val)
                        if (val === "every_month") {
                          addComponentForm.setValue("releaseMonth", null)
                        }
                      }}>
                        <SelectTrigger id="comp-schedule">
                          <SelectValue placeholder="Select Schedule" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="every_month">Every Month</SelectItem>
                          <SelectItem value="annual">Annual (One-time)</SelectItem>
                        </SelectContent>
                      </Select>
                    )}
                  />
                  {addComponentForm.formState.errors.schedule && (
                    <FieldError>{String(addComponentForm.formState.errors.schedule.message)}</FieldError>
                  )}
                </Field>

                {addSchedule === "annual" && (
                  <Field>
                    <FieldLabel htmlFor="comp-release-month">Release Month</FieldLabel>
                    <Controller
                      name="releaseMonth"
                      control={addComponentForm.control}
                      render={({ field }) => (
                        <Select value={String(field.value || "")} onValueChange={(val) => field.onChange(val ? Number(val) : null)}>
                          <SelectTrigger id="comp-release-month">
                            <SelectValue placeholder="Select Month" />
                          </SelectTrigger>
                          <SelectContent>
                            {[
                              { value: 1, label: "January" },
                              { value: 2, label: "February" },
                              { value: 3, label: "March" },
                              { value: 4, label: "April" },
                              { value: 5, label: "May" },
                              { value: 6, label: "June" },
                              { value: 7, label: "July" },
                              { value: 8, label: "August" },
                              { value: 9, label: "September" },
                              { value: 10, label: "October" },
                              { value: 11, label: "November" },
                              { value: 12, label: "December" },
                            ].map((m) => (
                              <SelectItem key={m.value} value={String(m.value)}>{m.label}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                    />
                    {addComponentForm.formState.errors.releaseMonth && (
                      <FieldError>{String(addComponentForm.formState.errors.releaseMonth.message)}</FieldError>
                    )}
                  </Field>
                )}

                <Field orientation="horizontal" className="items-center justify-between">
                  <div className="space-y-0.5">
                    <FieldLabel htmlFor="comp-informational">Informational Component</FieldLabel>
                    <FieldDescription>
                      Used for tracking payouts/deductions that don't affect net pay.
                    </FieldDescription>
                  </div>
                  <Controller
                    name="isInformational"
                    control={addComponentForm.control}
                    render={({ field }) => (
                      <Checkbox
                        id="comp-informational"
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    )}
                  />
                </Field>

                <Field orientation="horizontal" className="items-center justify-between">
                  <div className="space-y-0.5">
                    <FieldLabel htmlFor="comp-basic">Basic Salary Component</FieldLabel>
                    <FieldDescription>
                      Mark this component as the employee's Basic Salary.
                    </FieldDescription>
                  </div>
                  <Controller
                    name="isBasic"
                    control={addComponentForm.control}
                    render={({ field }) => (
                      <Checkbox
                        id="comp-basic"
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    )}
                  />
                </Field>
                {addComponentForm.formState.errors.isBasic && (
                  <FieldError>{String(addComponentForm.formState.errors.isBasic.message)}</FieldError>
                )}
              </FieldSet>
            </FieldGroup>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsAddOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={addComponentForm.formState.isSubmitting}>
                {addComponentForm.formState.isSubmitting ? "Adding..." : "Add Component"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* --- Salary Component Edit Modal --- */}
      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent className="sm:max-w-md">
          <form onSubmit={editComponentForm.handleSubmit(onEditSalaryComponentSubmit)}>
            <DialogHeader>
              <DialogTitle>Edit Salary Component</DialogTitle>
              <DialogDescription>
                Modify details of the company salary component.
              </DialogDescription>
            </DialogHeader>

            <FieldGroup className="py-4">
              <FieldSet>
                <Field>
                  <FieldLabel htmlFor="comp-edit-name">Component Name</FieldLabel>
                  <Input id="comp-edit-name" required placeholder="HRA, Professional Tax" {...editComponentForm.register("name")} />
                  {editComponentForm.formState.errors.name && (
                    <FieldError>{String(editComponentForm.formState.errors.name.message)}</FieldError>
                  )}
                </Field>

                <Field>
                  <FieldLabel htmlFor="comp-edit-category">Category</FieldLabel>
                  <Controller
                    name="category"
                    control={editComponentForm.control}
                    render={({ field }) => (
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger id="comp-edit-category">
                          <SelectValue placeholder="Select Category" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="addition">Addition (Earning)</SelectItem>
                          <SelectItem value="deduction">Deduction</SelectItem>
                        </SelectContent>
                      </Select>
                    )}
                  />
                  {editComponentForm.formState.errors.category && (
                    <FieldError>{String(editComponentForm.formState.errors.category.message)}</FieldError>
                  )}
                </Field>

                <Field>
                  <FieldLabel htmlFor="comp-edit-schedule">Schedule</FieldLabel>
                  <Controller
                    name="schedule"
                    control={editComponentForm.control}
                    render={({ field }) => (
                      <Select value={field.value} onValueChange={(val) => {
                        field.onChange(val)
                        if (val === "every_month") {
                          editComponentForm.setValue("releaseMonth", null)
                        }
                      }}>
                        <SelectTrigger id="comp-edit-schedule">
                          <SelectValue placeholder="Select Schedule" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="every_month">Every Month</SelectItem>
                          <SelectItem value="annual">Annual (One-time)</SelectItem>
                        </SelectContent>
                      </Select>
                    )}
                  />
                  {editComponentForm.formState.errors.schedule && (
                    <FieldError>{String(editComponentForm.formState.errors.schedule.message)}</FieldError>
                  )}
                </Field>

                {editSchedule === "annual" && (
                  <Field>
                    <FieldLabel htmlFor="comp-edit-release-month">Release Month</FieldLabel>
                    <Controller
                      name="releaseMonth"
                      control={editComponentForm.control}
                      render={({ field }) => (
                        <Select value={String(field.value || "")} onValueChange={(val) => field.onChange(val ? Number(val) : null)}>
                          <SelectTrigger id="comp-edit-release-month">
                            <SelectValue placeholder="Select Month" />
                          </SelectTrigger>
                          <SelectContent>
                            {[
                              { value: 1, label: "January" },
                              { value: 2, label: "February" },
                              { value: 3, label: "March" },
                              { value: 4, label: "April" },
                              { value: 5, label: "May" },
                              { value: 6, label: "June" },
                              { value: 7, label: "July" },
                              { value: 8, label: "August" },
                              { value: 9, label: "September" },
                              { value: 10, label: "October" },
                              { value: 11, label: "November" },
                              { value: 12, label: "December" },
                            ].map((m) => (
                              <SelectItem key={m.value} value={String(m.value)}>{m.label}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                    />
                    {editComponentForm.formState.errors.releaseMonth && (
                      <FieldError>{String(editComponentForm.formState.errors.releaseMonth.message)}</FieldError>
                    )}
                  </Field>
                )}

                <Field orientation="horizontal" className="items-center justify-between">
                  <div className="space-y-0.5">
                    <FieldLabel htmlFor="comp-edit-informational">Informational Component</FieldLabel>
                    <FieldDescription>
                      Used for tracking payouts/deductions that don't affect net pay.
                    </FieldDescription>
                  </div>
                  <Controller
                    name="isInformational"
                    control={editComponentForm.control}
                    render={({ field }) => (
                      <Checkbox
                        id="comp-edit-informational"
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    )}
                  />
                </Field>

                <Field orientation="horizontal" className="items-center justify-between">
                  <div className="space-y-0.5">
                    <FieldLabel htmlFor="comp-edit-basic">Basic Salary Component</FieldLabel>
                    <FieldDescription>
                      Mark this component as the employee's Basic Salary.
                    </FieldDescription>
                  </div>
                  <Controller
                    name="isBasic"
                    control={editComponentForm.control}
                    render={({ field }) => (
                      <Checkbox
                        id="comp-edit-basic"
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    )}
                  />
                </Field>
                {editComponentForm.formState.errors.isBasic && (
                  <FieldError>{String(editComponentForm.formState.errors.isBasic.message)}</FieldError>
                )}

                <Field>
                  <FieldLabel htmlFor="comp-edit-status">Status</FieldLabel>
                  <Controller
                    name="isActive"
                    control={editComponentForm.control}
                    render={({ field }) => (
                      <Select value={field.value ? "true" : "false"} onValueChange={(val) => field.onChange(val === "true")}>
                        <SelectTrigger id="comp-edit-status">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="true">Active</SelectItem>
                          <SelectItem value="false">Inactive</SelectItem>
                        </SelectContent>
                      </Select>
                    )}
                  />
                  {editComponentForm.formState.errors.isActive && (
                    <FieldError>{String(editComponentForm.formState.errors.isActive.message)}</FieldError>
                  )}
                </Field>
              </FieldSet>
            </FieldGroup>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsEditOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={editComponentForm.formState.isSubmitting}>
                {editComponentForm.formState.isSubmitting ? "Saving..." : "Save Changes"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* --- Payroll Run Modal (Full Screen) --- */}
      <Dialog open={isRunOpen} onOpenChange={setIsRunOpen}>
        <DialogContent className="fixed inset-0 z-50 !translate-x-0 !translate-y-0 !top-0 !left-0 w-screen h-screen !max-w-none !rounded-none p-6 flex flex-col gap-6 bg-background overflow-hidden" showCloseButton={runStep === 1}>
          <DialogHeader className="flex-none">
            <DialogTitle>Generate Payroll Report</DialogTitle>
            <DialogDescription>
              {runStep === 1
                ? "Select the month and year period to run payroll payout analysis."
                : `Reviewing calculated payroll payout report for ${
                    [
                      "January", "February", "March", "April", "May", "June",
                      "July", "August", "September", "October", "November", "December"
                    ][selectedMonth - 1]
                  } ${selectedYear}`}
            </DialogDescription>
            
            {/* Step Wizard Indicator */}
            <div className="flex items-center gap-2 mt-4 text-xs font-medium border-b pb-4">
              <span className={`px-2 py-1 rounded ${runStep === 1 ? 'bg-primary text-primary-foreground font-semibold' : 'bg-muted text-muted-foreground'}`}>
                Step 1: Select Period
              </span>
              <span className="text-muted-foreground">→</span>
              <span className={`px-2 py-1 rounded ${runStep === 2 ? 'bg-primary text-primary-foreground font-semibold' : 'bg-muted text-muted-foreground'}`}>
                Step 2: Review Report
              </span>
            </div>
          </DialogHeader>

          {/* Step 1: Form Selection */}
          {runStep === 1 && (
            <div className="flex-1 flex flex-col justify-center items-center max-w-md mx-auto w-full gap-6">
              <FieldSet className="w-full">
                <Field>
                  <FieldLabel htmlFor="run-year">Select Year</FieldLabel>
                  <Select value={String(selectedYear)} onValueChange={(val) => setSelectedYear(Number(val))}>
                    <SelectTrigger id="run-year">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        {Array.from({ length: 7 }, (_, i) => new Date().getFullYear() - 2 + i).map((y) => (
                          <SelectItem key={y} value={String(y)}>{y}</SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </Field>

                <Field>
                  <FieldLabel htmlFor="run-month">Select Month</FieldLabel>
                  <Select value={String(selectedMonth)} onValueChange={(val) => setSelectedMonth(Number(val))}>
                    <SelectTrigger id="run-month">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        {[
                          { value: 1, label: "January" },
                          { value: 2, label: "February" },
                          { value: 3, label: "March" },
                          { value: 4, label: "April" },
                          { value: 5, label: "May" },
                          { value: 6, label: "June" },
                          { value: 7, label: "July" },
                          { value: 8, label: "August" },
                          { value: 9, label: "September" },
                          { value: 10, label: "October" },
                          { value: 11, label: "November" },
                          { value: 12, label: "December" },
                        ].map((m) => (
                          <SelectItem key={m.value} value={String(m.value)}>{m.label}</SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </Field>
              </FieldSet>

              {reportError && <FieldError className="w-full">{reportError}</FieldError>}

              <Button
                onClick={async () => {
                  setIsReportLoading(true)
                  setReportError(null)
                  try {
                    const data = await getPayrollReport(selectedYear, selectedMonth)
                    setReportData(data)
                    setRunStep(2)
                  } catch (err: any) {
                    console.error(err)
                    setReportError(
                      err.response?.data?.message || err.message || "Failed to generate payroll report."
                    )
                  } finally {
                    setIsReportLoading(false)
                  }
                }}
                disabled={isReportLoading}
                className="w-full"
              >
                {isReportLoading ? (
                  <>
                    <IconLoader className="animate-spin size-4 mr-2" />
                    Calculating Payroll...
                  </>
                ) : (
                  "Continue to Payout Report"
                )}
              </Button>
            </div>
          )}

          {/* Step 2: Payroll report table display */}
          {runStep === 2 && reportData && (
            <div className="flex-1 flex flex-col gap-6 overflow-hidden">
              {/* Summary Cards */}
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 flex-none">
                {/* Bank Config Summary */}
                <div className="rounded-lg border p-4 bg-muted/20 flex flex-col gap-2">
                  <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Debit Bank Settings</span>
                  <div className="text-sm font-mono text-foreground flex flex-col gap-1">
                    <div>Debit Account: <span className="font-semibold">{reportData.company.debitAccountNumber}</span></div>
                    <div>Type: <span className="font-semibold">{reportData.company.transactionType}</span></div>
                    {reportData.company.beneficiaryCode && (
                      <div>Beneficiary Code: <span className="font-semibold">{reportData.company.beneficiaryCode}</span></div>
                    )}
                    <div>Value Date: <span className="font-semibold">{reportData.company.valueDate}</span></div>
                  </div>
                </div>

                {/* Total Summary */}
                <div className="rounded-lg border p-4 bg-muted/20 flex flex-col gap-2">
                  <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Total Summary</span>
                  <div className="text-sm text-foreground flex flex-col gap-1">
                    <div>Total Employees Payout: <span className="font-semibold font-mono">{reportData.employees.length}</span></div>
                    <div>
                      Total Net Payout:{" "}
                      <span className="font-semibold font-mono text-primary text-base">
                        {new Intl.NumberFormat("en-IN", {
                          style: "currency",
                          currency: "INR",
                          maximumFractionDigits: 0,
                        }).format(
                          reportData.employees.reduce((acc, curr) => acc + curr.netSalary, 0)
                        )}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Scrollable Table View without Pagination */}
              <div className="flex-1 border rounded-lg overflow-auto bg-card">
                <Table>
                  <TableHeader className="bg-muted sticky top-0 z-10">
                    <TableRow>
                      <TableHead className="whitespace-nowrap w-10">
                        <Checkbox
                          checked={
                            !!reportData &&
                            reportData.employees.length > 0 &&
                            reportData.employees.every((emp) => selectedEmployeeIds.includes(emp.employeeId))
                          }
                          onCheckedChange={handleSelectAllEmployees}
                          aria-label="Select all employees"
                        />
                      </TableHead>
                      <TableHead className="whitespace-nowrap">Transaction Type</TableHead>
                      <TableHead className="whitespace-nowrap">Beneficiary Code</TableHead>
                      <TableHead className="whitespace-nowrap">Value Date</TableHead>
                      <TableHead className="whitespace-nowrap">Debit A/C Number</TableHead>
                      <TableHead className="text-right whitespace-nowrap">Transaction Amount</TableHead>
                      <TableHead className="text-right whitespace-nowrap">Gross Salary</TableHead>
                      <TableHead className="text-center whitespace-nowrap">Total Leaves (LWP)</TableHead>
                      <TableHead className="text-right whitespace-nowrap">Total Deductions</TableHead>
                      <TableHead className="whitespace-nowrap">Employee ID</TableHead>
                      <TableHead className="whitespace-nowrap">Beneficiary Name</TableHead>
                      <TableHead className="whitespace-nowrap">Beneficiary A/c No.</TableHead>
                      <TableHead className="whitespace-nowrap">IFSC Code</TableHead>
                      <TableHead className="whitespace-nowrap">Bene Email ID</TableHead>
                      <TableHead className="whitespace-nowrap">Beneficiary Mobile No</TableHead>
                      <TableHead className="whitespace-nowrap">Customer Ref No.</TableHead>
                      <TableHead className="whitespace-nowrap">Payment Narration</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {reportData.employees.length ? (
                      reportData.employees.map((emp) => (
                        <TableRow key={emp.employeeId}>
                          <TableCell className="w-10">
                            <Checkbox
                              checked={selectedEmployeeIds.includes(emp.employeeId)}
                              onCheckedChange={() => handleToggleSelectedEmployee(emp.employeeId)}
                              aria-label={`Select ${emp.beneficiaryName}`}
                            />
                          </TableCell>
                          <TableCell className="font-mono text-xs">{reportData.company.transactionType}</TableCell>
                          <TableCell className="font-mono text-xs">{reportData.company.beneficiaryCode || "-"}</TableCell>
                          <TableCell className="font-mono text-xs">{reportData.company.valueDate}</TableCell>
                          <TableCell className="font-mono text-xs">{reportData.company.debitAccountNumber}</TableCell>
                          <TableCell className="text-right font-mono text-xs font-semibold">
                            {new Intl.NumberFormat("en-IN", {
                              style: "currency",
                              currency: "INR",
                              maximumFractionDigits: 0,
                            }).format(emp.netSalary)}
                          </TableCell>
                          <TableCell className="text-right font-mono text-xs text-muted-foreground">
                            {new Intl.NumberFormat("en-IN", {
                              style: "currency",
                              currency: "INR",
                              maximumFractionDigits: 0,
                            }).format(emp.grossSalary)}
                          </TableCell>
                          <TableCell className="text-center font-mono text-xs text-muted-foreground">
                            {emp.unpaidLeaveDays}
                          </TableCell>
                          <TableCell className="text-right font-mono text-xs text-muted-foreground">
                            {new Intl.NumberFormat("en-IN", {
                              style: "currency",
                              currency: "INR",
                              maximumFractionDigits: 0,
                            }).format(emp.totalDeductions)}
                          </TableCell>
                          <TableCell className="font-mono text-xs">
                            {emp.employeeCode !== null && emp.employeeCode !== undefined
                              ? `#${emp.employeeCode}`
                              : "-"}
                          </TableCell>
                          <TableCell className="text-xs font-medium">{emp.beneficiaryName}</TableCell>
                          <TableCell className="font-mono text-xs">{emp.beneficiaryAccountNo}</TableCell>
                          <TableCell className="font-mono text-xs">{emp.ifscCode}</TableCell>
                          <TableCell className="text-xs">{emp.beneficiaryEmail}</TableCell>
                          <TableCell className="font-mono text-xs">{emp.beneMobileNo || "-"}</TableCell>
                          <TableCell className="font-mono text-xs">{emp.customerRefNo}</TableCell>
                          <TableCell className="text-xs">
                            Salary Payout - {
                              [
                                "January", "February", "March", "April", "May", "June",
                                "July", "August", "September", "October", "November", "December"
                              ][selectedMonth - 1]
                            } {selectedYear}
                          </TableCell>
                        </TableRow>
                      ))
                    ) : (
                      <TableRow>
                        <TableCell colSpan={17} className="h-24 text-center text-muted-foreground text-sm">
                          No employee salary payouts calculated for this period.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>

              {/* Action Buttons Footer */}
              <div className="flex-none flex items-center justify-between border-t pt-4">
                <Button variant="outline" size="sm" onClick={() => setRunStep(1)}>
                  <IconArrowLeft className="size-4 mr-2" />
                  Back to Period
                </Button>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleDownloadExcel}
                    disabled={isDownloading}
                  >
                    {isDownloading ? (
                      <>
                        <IconLoader className="animate-spin size-4 mr-2" />
                        Downloading...
                      </>
                    ) : (
                      <>
                        <IconDownload className="size-4 mr-2" />
                        Download Excel
                      </>
                    )}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleSendSlips}
                    disabled={isSendingSlips}
                  >
                    {isSendingSlips ? (
                      <>
                        <IconLoader className="animate-spin size-4 mr-2" />
                        Sending Slips...
                      </>
                    ) : (
                      <>
                        <IconSend className="size-4 mr-2" />
                        Send Salary Slips
                      </>
                    )}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleSendSelectedSlips}
                    disabled={isSendingSelectedSlips || selectedEmployeeIds.length === 0}
                  >
                    {isSendingSelectedSlips ? (
                      <>
                        <IconLoader className="animate-spin size-4 mr-2" />
                        Sending Selected...
                      </>
                    ) : (
                      <>
                        <IconSend className="size-4 mr-2" />
                        Send Selected
                      </>
                    )}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleDownloadPayrollSlips}
                    disabled={isDownloadingSlips}
                  >
                    {isDownloadingSlips ? (
                      <>
                        <IconLoader className="animate-spin size-4 mr-2" />
                        Downloading...
                      </>
                    ) : (
                      <>
                        <IconDownload className="size-4 mr-2" />
                        Download All Slips (ZIP)
                      </>
                    )}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleDownloadSelectedSlips}
                    disabled={isDownloadingSelectedSlips || selectedEmployeeIds.length === 0}
                  >
                    {isDownloadingSelectedSlips ? (
                      <>
                        <IconLoader className="animate-spin size-4 mr-2" />
                        Downloading Selected...
                      </>
                    ) : (
                      <>
                        <IconDownload className="size-4 mr-2" />
                        Download Selected
                      </>
                    )}
                  </Button>
                  <Button size="sm" onClick={() => {
                    toast.success("Payroll run saved successfully!")
                    setIsRunOpen(false)
                  }}>
                    <IconChecks className="size-4 mr-2" />
                    Save
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => setIsRunOpen(false)}>
                    Close
                  </Button>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
