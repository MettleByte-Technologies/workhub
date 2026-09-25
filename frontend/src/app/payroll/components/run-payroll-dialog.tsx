import * as React from "react"
import { toast } from "sonner"
import {
  IconArrowNarrowRight,  
  IconChevronDown,
  IconX,
  IconDeviceFloppy,
  IconLoader,
  IconDownload,
  IconArrowLeft,
  IconChecks,
  IconSend,
  IconCircleCheck,
  IconCircleX,
  IconAlertTriangle,
  IconAlertCircle,
  IconExternalLink,
  IconPencil,
} from "@tabler/icons-react"

import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Badge } from "@/components/ui/badge"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"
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
  Dialog,
  DialogContent,
  DialogDescription,
  
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Field,
  
  FieldLabel,
  FieldError,
  FieldSet,
  
} from "@/components/ui/field"
import {
  // ... existing imports
  downloadPayrollSlips,
  downloadSelectedPayrollSlips,
} from "@/lib/finance"

import {
  
  
  getPayrollReport,
  downloadPayrollExcel,
  sendPayrollSlips,
  sendSelectedPayrollSlips,
  savePayrollSlips,
  saveSelectedPayrollSlips,
  
  
  
  

  type PayrollReportResponse,
} from "@/lib/finance"

// ------------------------------------------------------------------
// Validation Types & Logic (UI Only - No blocking)
// ------------------------------------------------------------------
export interface RowValidationResult {
  status: "valid" | "warning" | "invalid"
  errors: Record<string, string>
  warnings: Record<string, string>
}

export function validatePayrollRow(
  emp: PayrollReportResponse["employees"][number],
  companyBank?: PayrollReportResponse["company"]
): RowValidationResult {
  const errors: Record<string, string> = {}
  const warnings: Record<string, string> = {}

  // 1. BNF_NAME - Alphabetic characters only, max 500 chars, not empty
  const bnfName = (emp.beneficiaryName || "").trim()
  if (!bnfName) {
    errors.BNF_NAME = "BNF_NAME: Beneficiary name is required"
  } else if (bnfName.length > 500) {
    errors.BNF_NAME = "BNF_NAME: Must not exceed 500 characters"
  } else if (!/^[A-Za-z\s]+$/.test(bnfName)) {
    errors.BNF_NAME = "BNF_NAME: Must contain only alphabetic characters"
  }

  // 2. BENE_ACC_NO - Numeric only, 9-32 digits, not empty
  const accNo = (emp.beneficiaryAccountNo || "").trim()
  if (!accNo) {
    errors.BENE_ACC_NO = "BENE_ACC_NO: Bank account number is required"
  } else if (!/^\d+$/.test(accNo)) {
    errors.BENE_ACC_NO = "BENE_ACC_NO: Must contain only numeric digits"
  } else if (accNo.length < 9 || accNo.length > 32) {
    errors.BENE_ACC_NO = "BENE_ACC_NO: Must be between 9 and 32 digits"
  }

  // 3. BENE_IFSC - Format: [A-Z]{4}0[A-Z0-9]{6}, exactly 11 chars, not empty
  const ifsc = (emp.ifscCode || "").trim().toUpperCase()
  if (!ifsc) {
    errors.BENE_IFSC = "BENE_IFSC: IFSC code is required"
  } else if (ifsc.length !== 11) {
    errors.BENE_IFSC = "BENE_IFSC: Must be exactly 11 characters"
  } else if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc)) {
    errors.BENE_IFSC = "BENE_IFSC: Format must be 4 letters, 0, followed by 6 alphanumeric characters"
  }

  // 4. MOBILE_NUM - Numeric only, exactly 10 digits, starts with 6-9, not empty
  const mobile = (emp.beneMobileNo || "").trim()
  if (!mobile) {
    errors.MOBILE_NUM = "MOBILE_NUM: Mobile number is required"
  } else if (!/^[6-9]\d{9}$/.test(mobile)) {
    errors.MOBILE_NUM = "MOBILE_NUM: Must be exactly 10 digits starting with 6-9"
  }

  // 5. EMAIL_ID - Valid email format, max 500 chars, not empty
  const email = (emp.beneficiaryEmail || "").trim()
  if (!email) {
    errors.EMAIL_ID = "EMAIL_ID: Email address is required"
  } else if (email.length > 500) {
    errors.EMAIL_ID = "EMAIL_ID: Must not exceed 500 characters"
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.EMAIL_ID = "EMAIL_ID: Must be a valid email format"
  }

  // 6. AMOUNT - Numeric with up to 2 decimals, must be > 0
  const amount = Number(emp.netSalary)
  if (isNaN(amount) || amount <= 0) {
    errors.AMOUNT = "AMOUNT: Must be a numeric amount greater than 0"
  } else {
    const numStr = String(emp.netSalary)
    if (numStr.includes(".") && numStr.split(".")[1]?.length > 2) {
      errors.AMOUNT = "AMOUNT: Maximum 2 decimal places allowed"
    }
  }

  // Optional fields check (warnings only)
  const debitAcc = emp.debitAccNo || companyBank?.debitAccountNumber
  if (!debitAcc) {
    warnings.DEBIT_ACC_NO = "DEBIT_ACC_NO: Debit account number not configured in company bank settings"
  }

  const hasErrors = Object.keys(errors).length > 0
  const hasWarnings = Object.keys(warnings).length > 0

  return {
    status: hasErrors ? "invalid" : hasWarnings ? "warning" : "valid",
    errors,
    warnings,
  }
}

// ------------------------------------------------------------------
export interface RunPayrollDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function RunPayrollDialog({ open, onOpenChange }: RunPayrollDialogProps) {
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
  const [isSavingSlips, setIsSavingSlips] = React.useState(false)
  const [isSavingSelectedSlips, setIsSavingSelectedSlips] = React.useState(false)

  // Row-level validation calculation (runs on Step 2 data load, non-blocking)
  const rowValidations = React.useMemo(() => {
    if (!reportData?.employees) return new Map<string, RowValidationResult>()
    const map = new Map<string, RowValidationResult>()
    for (const emp of reportData.employees) {
      map.set(emp.employeeId, validatePayrollRow(emp, reportData.company))
    }
    return map
  }, [reportData])

  const totalInvalidRows = React.useMemo(() => {
    let count = 0
    rowValidations.forEach((res) => {
      if (res.status === "invalid") count++
    })
    return count
  }, [rowValidations])

  React.useEffect(() => {
    if (open) {
      setRunStep(1)
      setReportData(null)
      setReportError(null)
      setSelectedEmployeeIds([])
    }
  }, [open])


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
    } catch (error) {
      const err = error as Error & { response?: { data?: { message?: string } } };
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
  } catch (error) {
      const err = error as Error & { response?: { data?: { message?: string } } };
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
    } catch (error) {
      const err = error as Error & { response?: { data?: { message?: string } } };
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
    } catch (error) {
      const err = error as Error & { response?: { data?: { message?: string } } };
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
    } catch (error) {
      const err = error as Error & { response?: { data?: { message?: string } } };
      console.error(err)
      toast.error(err?.response?.data?.message || "Failed to send selected payslips.")
    } finally {
      setIsSendingSelectedSlips(false)
    }
  }

  const handleSaveSlips = async () => {
    setIsSavingSlips(true)
    try {
      await savePayrollSlips(selectedYear, selectedMonth)
      toast.success("Salary slips batch generation and save process initiated successfully in the background!")
    } catch (error) {
      const err = error as Error & { response?: { data?: { message?: string } } };
      console.error(err)
      toast.error(err?.response?.data?.message || "Failed to initiate saving salary slips.")
    } finally {
      setIsSavingSlips(false)
    }
  }

  const handleSaveSelectedSlips = async () => {
    if (selectedEmployeeIds.length === 0) {
      toast.error("Please select at least one employee")
      return
    }
    setIsSavingSelectedSlips(true)
    try {
      await saveSelectedPayrollSlips(selectedYear, selectedMonth, selectedEmployeeIds)
      toast.success("Selected payslips are being generated and saved in the background.")
    } catch (error) {
      const err = error as Error & { response?: { data?: { message?: string } } };
      console.error(err)
      toast.error(err?.response?.data?.message || "Failed to initiate saving selected salary slips.")
    } finally {
      setIsSavingSelectedSlips(false)
    }
  }

  return (
      
      <Dialog open={open} onOpenChange={onOpenChange}>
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
              <IconArrowNarrowRight stroke={1} />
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
                  } catch (error) {
      const err = error as Error & { response?: { data?: { message?: string } } };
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

              {/* Validation Summary Panel */}
              <div
                className={cn(
                  "rounded-lg border px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-sm flex-none transition-colors",
                  totalInvalidRows === 0
                    ? "bg-emerald-50/70 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/60 text-emerald-900 dark:text-emerald-100"
                    : "bg-rose-50/80 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800/60 text-rose-900 dark:text-rose-100"
                )}
              >
                <div className="flex items-center gap-3">
                  {totalInvalidRows === 0 ? (
                    <div className="rounded-full bg-emerald-100 dark:bg-emerald-900/50 p-1.5 text-emerald-600 dark:text-emerald-400 shrink-0">
                      <IconCircleCheck className="size-5" />
                    </div>
                  ) : (
                    <div className="rounded-full bg-rose-100 dark:bg-rose-900/50 p-1.5 text-rose-600 dark:text-rose-400 shrink-0">
                      <IconCircleX className="size-5" />
                    </div>
                  )}
                  <div>
                    <div className="font-semibold flex items-center gap-2">
                      {totalInvalidRows === 0 ? (
                        "All data valid - Ready to export"
                      ) : (
                        <span>
                          {totalInvalidRows} {totalInvalidRows === 1 ? "row has" : "rows have"} validation errors
                        </span>
                      )}
                      {totalInvalidRows > 0 && (
                        <Badge variant="destructive" className="text-[10px] px-1.5 py-0 h-4">
                          {totalInvalidRows} {totalInvalidRows === 1 ? "error" : "errors"}
                        </Badge>
                      )}
                    </div>
                    <div className="text-xs opacity-90">
                      {totalInvalidRows === 0
                        ? `All ${reportData.employees.length} employee payout records passed ICICI format checks.`
                        : `${totalInvalidRows} of ${reportData.employees.length} rows have validation issues. Payout file can still be exported, but the bank may reject invalid records.`}
                    </div>
                  </div>
                </div>

                {totalInvalidRows > 0 && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-8 text-xs border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 bg-white/80 dark:bg-card/80 hover:bg-rose-100 dark:hover:bg-rose-950 shrink-0"
                    onClick={() => window.open("/employees", "_blank")}
                  >
                    <IconPencil className="size-3.5 mr-1" />
                    Manage Employees
                    <IconExternalLink className="size-3 ml-1 opacity-70" />
                  </Button>
                )}
              </div>

              {/* Scrollable Table View without Pagination */}
              <TooltipProvider delayDuration={100}>
                <div className="flex-1 border border-border rounded-lg overflow-auto bg-card shadow-xs">
                  <Table className="border-separate border-spacing-0 w-full text-xs">
                    <TableHeader className="sticky top-0 z-10 bg-muted/95 backdrop-blur-xs shadow-[0_1px_0_0_var(--color-border)]">
                      <TableRow className="border-none hover:bg-transparent">
                        <TableHead className="w-12 min-w-12 max-w-12 p-0 [&:has([role=checkbox])]:p-0 border-b border-r border-border bg-muted/95 align-middle whitespace-nowrap">
                          <div className="flex items-center justify-center size-full py-2">
                            <Checkbox
                              checked={
                                !!reportData &&
                                reportData.employees.length > 0 &&
                                reportData.employees.every((emp) => selectedEmployeeIds.includes(emp.employeeId))
                              }
                              onCheckedChange={handleSelectAllEmployees}
                              aria-label="Select all employees"
                            />
                          </div>
                        </TableHead>
                        <TableHead className="w-28 min-w-28 px-2 py-2 text-center font-semibold text-xs uppercase tracking-wider text-muted-foreground border-b border-r border-border bg-muted/95 whitespace-nowrap">
                          STATUS
                        </TableHead>
                        <TableHead className="px-3 py-2 text-left font-semibold text-xs uppercase tracking-wider text-muted-foreground border-b border-r border-border bg-muted/95 whitespace-nowrap">
                          PYMT_PROD_TYPE_CODE
                        </TableHead>
                        <TableHead className="px-3 py-2 text-left font-semibold text-xs uppercase tracking-wider text-muted-foreground border-b border-r border-border bg-muted/95 whitespace-nowrap">
                          PYMT_MODE
                        </TableHead>
                        <TableHead className="px-3 py-2 text-left font-semibold text-xs uppercase tracking-wider text-muted-foreground border-b border-r border-border bg-muted/95 whitespace-nowrap">
                          DEBIT_ACC_NO
                        </TableHead>
                        <TableHead className="px-3 py-2 text-left font-semibold text-xs uppercase tracking-wider text-muted-foreground border-b border-r border-border bg-muted/95 whitespace-nowrap">
                          EMPLOYEE ID (code)
                        </TableHead>
                        <TableHead className="px-3 py-2 text-left font-semibold text-xs uppercase tracking-wider text-muted-foreground border-b border-r border-border bg-muted/95 whitespace-nowrap">
                          BNF_NAME
                        </TableHead>
                        <TableHead className="px-3 py-2 text-left font-semibold text-xs uppercase tracking-wider text-muted-foreground border-b border-r border-border bg-muted/95 whitespace-nowrap">
                          BENE_ACC_NO
                        </TableHead>
                        <TableHead className="px-3 py-2 text-left font-semibold text-xs uppercase tracking-wider text-muted-foreground border-b border-r border-border bg-muted/95 whitespace-nowrap">
                          BENE_IFSC
                        </TableHead>
                        <TableHead className="px-3 py-2 text-right font-semibold text-xs uppercase tracking-wider text-muted-foreground border-b border-r border-border bg-muted/95 whitespace-nowrap">
                          AMOUNT
                        </TableHead>
                        <TableHead className="px-3 py-2 text-left font-semibold text-xs uppercase tracking-wider text-muted-foreground border-b border-r border-border bg-muted/95 whitespace-nowrap">
                          DEBIT_NARR
                        </TableHead>
                        <TableHead className="px-3 py-2 text-left font-semibold text-xs uppercase tracking-wider text-muted-foreground border-b border-r border-border bg-muted/95 whitespace-nowrap">
                          CREDIT_NARR
                        </TableHead>
                        <TableHead className="px-3 py-2 text-left font-semibold text-xs uppercase tracking-wider text-muted-foreground border-b border-r border-border bg-muted/95 whitespace-nowrap">
                          MOBILE_NUM
                        </TableHead>
                        <TableHead className="px-3 py-2 text-left font-semibold text-xs uppercase tracking-wider text-muted-foreground border-b border-r border-border bg-muted/95 whitespace-nowrap">
                          EMAIL_ID
                        </TableHead>
                        <TableHead className="px-3 py-2 text-left font-semibold text-xs uppercase tracking-wider text-muted-foreground border-b border-r border-border bg-muted/95 whitespace-nowrap">
                          REMARK
                        </TableHead>
                        <TableHead className="px-3 py-2 text-left font-semibold text-xs uppercase tracking-wider text-muted-foreground border-b border-r border-border bg-muted/95 whitespace-nowrap">
                          PYMT_DATE
                        </TableHead>
                        <TableHead className="px-3 py-2 text-left font-semibold text-xs uppercase tracking-wider text-muted-foreground border-b border-r border-border bg-muted/95 whitespace-nowrap">
                          REF_NO
                        </TableHead>
                        <TableHead className="px-3 py-2 text-left font-semibold text-xs uppercase tracking-wider text-muted-foreground border-b border-r border-border bg-muted/95 whitespace-nowrap">
                          ADDL_INFO1
                        </TableHead>
                        <TableHead className="px-3 py-2 text-left font-semibold text-xs uppercase tracking-wider text-muted-foreground border-b border-r border-border bg-muted/95 whitespace-nowrap">
                          ADDL_INFO2
                        </TableHead>
                        <TableHead className="px-3 py-2 text-left font-semibold text-xs uppercase tracking-wider text-muted-foreground border-b border-r border-border bg-muted/95 whitespace-nowrap">
                          ADDL_INFO3
                        </TableHead>
                        <TableHead className="px-3 py-2 text-left font-semibold text-xs uppercase tracking-wider text-muted-foreground border-b border-r border-border bg-muted/95 whitespace-nowrap">
                          ADDL_INFO4
                        </TableHead>
                        <TableHead className="px-3 py-2 text-left font-semibold text-xs uppercase tracking-wider text-muted-foreground border-b border-border bg-muted/95 whitespace-nowrap">
                          ADDL_INFO5
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {reportData.employees.length ? (
                        reportData.employees.map((emp) => {
                          const val = rowValidations.get(emp.employeeId) || {
                            status: "valid" as const,
                            errors: {},
                            warnings: {},
                          }
                          const hasErrors = val.status === "invalid"
                          const errorCount = Object.keys(val.errors).length

                          return (
                            <TableRow
                              key={emp.employeeId}
                              data-state={selectedEmployeeIds.includes(emp.employeeId) ? "selected" : undefined}
                              className={cn(
                                "transition-colors border-none",
                                hasErrors
                                  ? "bg-rose-50/50 dark:bg-rose-950/20 hover:bg-rose-100/60 dark:hover:bg-rose-950/30 data-[state=selected]:bg-rose-100/70 dark:data-[state=selected]:bg-rose-950/40"
                                  : "hover:bg-muted/40 data-[state=selected]:bg-muted/60"
                              )}
                            >
                              {/* 0. Checkbox */}
                              <TableCell className="w-12 min-w-12 max-w-12 p-0 [&:has([role=checkbox])]:p-0 border-b border-r border-border/70 align-middle">
                                <div className="flex items-center justify-center size-full py-2">
                                  <Checkbox
                                    checked={selectedEmployeeIds.includes(emp.employeeId)}
                                    onCheckedChange={() => handleToggleSelectedEmployee(emp.employeeId)}
                                    aria-label={`Select ${emp.beneficiaryName}`}
                                  />
                                </div>
                              </TableCell>

                              {/* 1. Status Column */}
                              <TableCell className="w-28 min-w-28 px-2 py-1.5 text-center border-b border-r border-border/70 align-middle">
                                {val.status === "valid" ? (
                                  <div className="flex items-center justify-center gap-1 text-emerald-600 dark:text-emerald-400">
                                    <IconCircleCheck className="size-4 shrink-0" />
                                    <span className="text-[11px] font-medium">Valid</span>
                                  </div>
                                ) : val.status === "warning" ? (
                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <div className="flex items-center justify-center gap-1 text-amber-600 dark:text-amber-400 cursor-pointer">
                                        <IconAlertTriangle className="size-4 shrink-0" />
                                        <span className="text-[11px] font-medium">Notice</span>
                                      </div>
                                    </TooltipTrigger>
                                    <TooltipContent side="right" className="bg-popover text-popover-foreground border shadow-md p-2.5 max-w-xs z-50">
                                      <div className="font-semibold text-xs text-amber-600 dark:text-amber-400 mb-1 flex items-center gap-1">
                                        <IconAlertTriangle className="size-3.5" /> Notice:
                                      </div>
                                      <ul className="text-xs space-y-1">
                                        {Object.entries(val.warnings).map(([f, msg]) => (
                                          <li key={f} className="text-muted-foreground">{msg}</li>
                                        ))}
                                      </ul>
                                    </TooltipContent>
                                  </Tooltip>
                                ) : (
                                  <div className="flex items-center justify-center gap-1.5">
                                    <Tooltip>
                                      <TooltipTrigger asChild>
                                        <div className="flex items-center gap-1 text-rose-600 dark:text-rose-400 cursor-pointer">
                                          <IconCircleX className="size-4 shrink-0" />
                                          <span className="text-[11px] font-semibold">{errorCount} {errorCount === 1 ? "err" : "errs"}</span>
                                        </div>
                                      </TooltipTrigger>
                                      <TooltipContent side="right" className="bg-popover text-popover-foreground border shadow-lg p-2.5 max-w-xs z-50">
                                        <div className="font-semibold text-xs text-rose-600 dark:text-rose-400 mb-1 flex items-center gap-1">
                                          <IconAlertCircle className="size-3.5" /> Row Validation Errors:
                                        </div>
                                        <ul className="text-xs space-y-1">
                                          {Object.entries(val.errors).map(([field, msg]) => (
                                            <li key={field} className="flex flex-col text-left">
                                              <span className="font-mono font-bold text-[10px] text-foreground">{field}:</span>
                                              <span className="text-muted-foreground text-[11px]">{msg}</span>
                                            </li>
                                          ))}
                                        </ul>
                                      </TooltipContent>
                                    </Tooltip>
                                    <Button
                                      size="xs"
                                      variant="outline"
                                      className="h-5 px-1.5 text-[10px] border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-950/50"
                                      onClick={() => window.open("/employees", "_blank")}
                                      title="Edit employee in Employees page"
                                    >
                                      Fix
                                      <IconExternalLink className="size-2.5 ml-0.5" />
                                    </Button>
                                  </div>
                                )}
                              </TableCell>

                              {/* 2. PYMT_PROD_TYPE_CODE */}
                              <TableCell className="px-3 py-2 font-mono text-xs text-muted-foreground border-b border-r border-border/70 align-middle">
                                {emp.pymtProdTypeCode || "PAB_VENDOR"}
                              </TableCell>

                              {/* 3. PYMT_MODE */}
                              <TableCell className="px-3 py-2 font-mono text-xs font-medium text-foreground border-b border-r border-border/70 align-middle">
                                {emp.pymtMode || reportData.company.transactionType}
                              </TableCell>

                              {/* 4. DEBIT_ACC_NO */}
                              <TableCell className="px-3 py-2 font-mono text-xs text-muted-foreground border-b border-r border-border/70 align-middle">
                                {emp.debitAccNo || reportData.company.debitAccountNumber}
                              </TableCell>

                              {/* 5. EMPLOYEE ID (code) */}
                              <TableCell className="px-3 py-2 font-mono text-xs font-medium text-foreground border-b border-r border-border/70 align-middle">
                                {emp.employeeCode !== null && emp.employeeCode !== undefined
                                  ? `#${emp.employeeCode}`
                                  : emp.refNo ? `#${emp.refNo}` : "-"}
                              </TableCell>

                              {/* 6. BNF_NAME */}
                              <TableCell className={cn(
                                "px-3 py-2 text-xs font-medium border-b border-r border-border/70 align-middle",
                                val.errors.BNF_NAME
                                  ? "bg-rose-100/60 dark:bg-rose-950/40 text-rose-900 dark:text-rose-100"
                                  : "text-foreground"
                              )}>
                                {val.errors.BNF_NAME ? (
                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <span className="inline-flex items-center gap-1 cursor-pointer font-semibold text-rose-700 dark:text-rose-300">
                                        <IconAlertCircle className="size-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
                                        <span>{emp.beneficiaryName || <span className="italic opacity-60">Missing</span>}</span>
                                      </span>
                                    </TooltipTrigger>
                                    <TooltipContent side="top" className="text-xs max-w-xs">{val.errors.BNF_NAME}</TooltipContent>
                                  </Tooltip>
                                ) : (
                                  emp.beneficiaryName
                                )}
                              </TableCell>

                              {/* 7. BENE_ACC_NO */}
                              <TableCell className={cn(
                                "px-3 py-2 font-mono text-xs border-b border-r border-border/70 align-middle",
                                val.errors.BENE_ACC_NO
                                  ? "bg-rose-100/60 dark:bg-rose-950/40 text-rose-900 dark:text-rose-100"
                                  : "text-foreground"
                              )}>
                                {val.errors.BENE_ACC_NO ? (
                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <span className="inline-flex items-center gap-1 cursor-pointer font-semibold text-rose-700 dark:text-rose-300">
                                        <IconAlertCircle className="size-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
                                        <span>{emp.beneficiaryAccountNo || <span className="italic opacity-60">Missing</span>}</span>
                                      </span>
                                    </TooltipTrigger>
                                    <TooltipContent side="top" className="text-xs max-w-xs">{val.errors.BENE_ACC_NO}</TooltipContent>
                                  </Tooltip>
                                ) : (
                                  emp.beneficiaryAccountNo
                                )}
                              </TableCell>

                              {/* 8. BENE_IFSC */}
                              <TableCell className={cn(
                                "px-3 py-2 font-mono text-xs border-b border-r border-border/70 align-middle",
                                val.errors.BENE_IFSC
                                  ? "bg-rose-100/60 dark:bg-rose-950/40 text-rose-900 dark:text-rose-100"
                                  : "text-foreground"
                              )}>
                                {val.errors.BENE_IFSC ? (
                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <span className="inline-flex items-center gap-1 cursor-pointer font-semibold text-rose-700 dark:text-rose-300">
                                        <IconAlertCircle className="size-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
                                        <span>{emp.ifscCode || <span className="italic opacity-60">Missing</span>}</span>
                                      </span>
                                    </TooltipTrigger>
                                    <TooltipContent side="top" className="text-xs max-w-xs">{val.errors.BENE_IFSC}</TooltipContent>
                                  </Tooltip>
                                ) : (
                                  emp.ifscCode
                                )}
                              </TableCell>

                              {/* 9. AMOUNT */}
                              <TableCell className={cn(
                                "px-3 py-2 text-right font-mono text-xs font-semibold border-b border-r border-border/70 align-middle",
                                val.errors.AMOUNT
                                  ? "bg-rose-100/60 dark:bg-rose-950/40 text-rose-900 dark:text-rose-100"
                                  : "text-foreground"
                              )}>
                                {val.errors.AMOUNT ? (
                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <span className="inline-flex items-center justify-end gap-1 cursor-pointer font-semibold text-rose-700 dark:text-rose-300">
                                        <IconAlertCircle className="size-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
                                        <span>
                                          {new Intl.NumberFormat("en-IN", {
                                            style: "currency",
                                            currency: "INR",
                                            maximumFractionDigits: 0,
                                          }).format(emp.netSalary || 0)}
                                        </span>
                                      </span>
                                    </TooltipTrigger>
                                    <TooltipContent side="top" className="text-xs max-w-xs">{val.errors.AMOUNT}</TooltipContent>
                                  </Tooltip>
                                ) : (
                                  new Intl.NumberFormat("en-IN", {
                                    style: "currency",
                                    currency: "INR",
                                    maximumFractionDigits: 0,
                                  }).format(emp.netSalary)
                                )}
                              </TableCell>

                              {/* 10. DEBIT_NARR */}
                              <TableCell className="px-3 py-2 text-xs text-muted-foreground border-b border-r border-border/70 align-middle">
                                {emp.debitNarr || "-"}
                              </TableCell>

                              {/* 11. CREDIT_NARR */}
                              <TableCell className="px-3 py-2 text-xs text-muted-foreground border-b border-r border-border/70 align-middle">
                                {emp.creditNarr || "-"}
                              </TableCell>

                              {/* 12. MOBILE_NUM */}
                              <TableCell className={cn(
                                "px-3 py-2 font-mono text-xs border-b border-r border-border/70 align-middle",
                                val.errors.MOBILE_NUM
                                  ? "bg-rose-100/60 dark:bg-rose-950/40 text-rose-900 dark:text-rose-100"
                                  : "text-muted-foreground"
                              )}>
                                {val.errors.MOBILE_NUM ? (
                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <span className="inline-flex items-center gap-1 cursor-pointer font-semibold text-rose-700 dark:text-rose-300">
                                        <IconAlertCircle className="size-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
                                        <span>{emp.beneMobileNo || <span className="italic opacity-60">Missing</span>}</span>
                                      </span>
                                    </TooltipTrigger>
                                    <TooltipContent side="top" className="text-xs max-w-xs">{val.errors.MOBILE_NUM}</TooltipContent>
                                  </Tooltip>
                                ) : (
                                  emp.beneMobileNo || "-"
                                )}
                              </TableCell>

                              {/* 13. EMAIL_ID */}
                              <TableCell className={cn(
                                "px-3 py-2 text-xs border-b border-r border-border/70 align-middle",
                                val.errors.EMAIL_ID
                                  ? "bg-rose-100/60 dark:bg-rose-950/40 text-rose-900 dark:text-rose-100"
                                  : "text-muted-foreground"
                              )}>
                                {val.errors.EMAIL_ID ? (
                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <span className="inline-flex items-center gap-1 cursor-pointer font-semibold text-rose-700 dark:text-rose-300">
                                        <IconAlertCircle className="size-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
                                        <span>{emp.beneficiaryEmail || <span className="italic opacity-60">Missing</span>}</span>
                                      </span>
                                    </TooltipTrigger>
                                    <TooltipContent side="top" className="text-xs max-w-xs">{val.errors.EMAIL_ID}</TooltipContent>
                                  </Tooltip>
                                ) : (
                                  emp.beneficiaryEmail || "-"
                                )}
                              </TableCell>

                              {/* 14. REMARK */}
                              <TableCell className="px-3 py-2 text-xs text-muted-foreground border-b border-r border-border/70 align-middle">
                                {emp.remark || "-"}
                              </TableCell>

                              {/* 15. PYMT_DATE */}
                              <TableCell className="px-3 py-2 font-mono text-xs text-muted-foreground border-b border-r border-border/70 align-middle">
                                {emp.pymtDate || reportData.company.valueDate}
                              </TableCell>

                              {/* 16. REF_NO */}
                              <TableCell className="px-3 py-2 font-mono text-xs text-muted-foreground border-b border-r border-border/70 align-middle">
                                {emp.refNo || (emp.employeeCode !== null && emp.employeeCode !== undefined ? String(emp.employeeCode) : "-")}
                              </TableCell>

                              {/* 17. ADDL_INFO1 */}
                              <TableCell className="px-3 py-2 text-xs text-muted-foreground border-b border-r border-border/70 align-middle">
                                {emp.addlInfo1 || "-"}
                              </TableCell>

                              {/* 18. ADDL_INFO2 */}
                              <TableCell className="px-3 py-2 text-xs text-muted-foreground border-b border-r border-border/70 align-middle">
                                {emp.addlInfo2 || "-"}
                              </TableCell>

                              {/* 19. ADDL_INFO3 */}
                              <TableCell className="px-3 py-2 text-xs text-muted-foreground border-b border-r border-border/70 align-middle">
                                {emp.addlInfo3 || "-"}
                              </TableCell>

                              {/* 20. ADDL_INFO4 */}
                              <TableCell className="px-3 py-2 text-xs text-muted-foreground border-b border-r border-border/70 align-middle">
                                {emp.addlInfo4 || "-"}
                              </TableCell>

                              {/* 21. ADDL_INFO5 */}
                              <TableCell className="px-3 py-2 text-xs text-muted-foreground border-b border-border/70 align-middle">
                                {emp.addlInfo5 || "-"}
                              </TableCell>
                            </TableRow>
                          )
                        })
                      ) : (
                        <TableRow>
                          <TableCell colSpan={22} className="h-28 text-center text-muted-foreground text-sm border-b border-border/70">
                            No employee salary payouts calculated for this period.
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </div>
              </TooltipProvider>

              {/* Action Buttons Footer */}
              <div className="flex-none flex items-center justify-between border-t pt-4">
                <Button variant="outline" size="sm" onClick={() => setRunStep(1)}>
                  <IconArrowLeft data-icon="inline-start" />
                  <span className="hidden sm:inline">Back to Period</span>
                </Button>
                <div className="flex items-center gap-2">
                  <Button variant="ghost" size="sm" onClick={() => onOpenChange(false)}>
                    <IconX data-icon="inline-start" />
                    <span className="hidden sm:inline">Close</span>
                  </Button>

                  {/* Download Dropdown */}
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="outline" size="sm">
                        {isDownloading || isDownloadingSlips || isDownloadingSelectedSlips ? (
                          <IconLoader data-icon="inline-start" className="animate-spin" />
                        ) : (
                          <IconDownload data-icon="inline-start" />
                        )}
                        <span className="hidden sm:inline">
                          {totalInvalidRows > 0
                            ? `Download (${totalInvalidRows} ${totalInvalidRows === 1 ? "error" : "errors"})`
                            : "Download"}
                        </span>
                        {totalInvalidRows > 0 && (
                          <Badge variant="destructive" className="ml-1 px-1.5 py-0 text-[10px] h-4">
                            {totalInvalidRows}
                          </Badge>
                        )}
                        <IconChevronDown data-icon="inline-end" className="opacity-50" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={handleDownloadExcel} disabled={isDownloading}>
                        Download Excel
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={handleDownloadPayrollSlips} disabled={isDownloadingSlips}>
                        Download All Slips (ZIP)
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={handleDownloadSelectedSlips} disabled={isDownloadingSelectedSlips || selectedEmployeeIds.length === 0}>
                        Download Selected
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>

                  {/* Send Dropdown */}
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="outline" size="sm">
                        {isSendingSlips || isSendingSelectedSlips ? (
                          <IconLoader data-icon="inline-start" className="animate-spin" />
                        ) : (
                          <IconSend data-icon="inline-start" />
                        )}
                        <span className="hidden sm:inline">Send</span>
                        <IconChevronDown data-icon="inline-end" className="opacity-50" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={handleSendSlips} disabled={isSendingSlips}>
                        Send Salary Slips
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={handleSendSelectedSlips} disabled={isSendingSelectedSlips || selectedEmployeeIds.length === 0}>
                        Send Selected
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>

                  {/* Save Slips Dropdown */}
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="outline" size="sm">
                        {isSavingSlips || isSavingSelectedSlips ? (
                          <IconLoader data-icon="inline-start" className="animate-spin" />
                        ) : (
                          <IconDeviceFloppy data-icon="inline-start" />
                        )}
                        <span className="hidden sm:inline">Save Slips</span>
                        <IconChevronDown data-icon="inline-end" className="opacity-50" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={handleSaveSlips} disabled={isSavingSlips}>
                        Save Salary Slips
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={handleSaveSelectedSlips} disabled={isSavingSelectedSlips || selectedEmployeeIds.length === 0}>
                        Save Selected
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>

                  {/* Primary Save Button */}
                  <Button size="sm" onClick={() => {
                    toast.success("Payroll run saved successfully!")
                    onOpenChange(false)
                  }}>
                    <IconChecks data-icon="inline-start" />
                    Save Report
                  </Button>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
  )
}
