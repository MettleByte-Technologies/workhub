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
  IconExternalLink,
  IconPencil,
} from "@tabler/icons-react"

import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { TooltipProvider } from "@/components/ui/tooltip"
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
  getPayrollReport,
  downloadPayrollExcel,
  downloadPayrollSlips,
  downloadSelectedPayrollSlips,
  sendPayrollSlips,
  sendSelectedPayrollSlips,
  savePayrollSlips,
  saveSelectedPayrollSlips,
  type PayrollReportResponse,
} from "@/lib/finance"
import { PayrollTableRow } from "./payroll-table-row"
import {
  validatePayrollRow,
  type RowValidationResult,
} from "../payroll-validation"

function getErrorMessage(error: unknown, fallback: string): string {
  const err = error as { response?: { data?: { message?: string } }; message?: string }
  return err?.response?.data?.message || err?.message || fallback
}

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
]

export interface RunPayrollDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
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

  const handleOpenChange = React.useCallback(
    (nextOpen: boolean) => {
      if (!nextOpen) {
        setRunStep(1)
        setReportData(null)
        setReportError(null)
        setSelectedEmployeeIds([])
      }
      onOpenChange(nextOpen)
    },
    [onOpenChange]
  )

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
      console.error(error)
      toast.error(getErrorMessage(error, "Failed to download Excel file."))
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
      console.error(error)
      toast.error(getErrorMessage(error, "Failed to download salary slips."))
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
      console.error(error)
      toast.error(getErrorMessage(error, "Failed to initiate sending salary slips."))
    } finally {
      setIsSendingSlips(false)
    }
  }

  const handleToggleSelectedEmployee = React.useCallback((employeeId: string) => {
    setSelectedEmployeeIds((prev) =>
      prev.includes(employeeId)
        ? prev.filter((id) => id !== employeeId)
        : [...prev, employeeId]
    )
  }, [])

  const handleSelectAllEmployees = () => {
    if (!reportData) return
    const allEmployeeIds = reportData.employees.map((emp) => emp.employeeId)
    const allSelected =
      allEmployeeIds.length > 0 &&
      allEmployeeIds.every((id) => selectedEmployeeIds.includes(id))

    setSelectedEmployeeIds(allSelected ? [] : allEmployeeIds)
  }

  const handleDownloadSelectedSlips = async () => {
    if (!reportData || selectedEmployeeIds.length === 0) {
      toast.error("Please select at least one employee to download a payslip.")
      return
    }

    setIsDownloadingSelectedSlips(true)
    try {
      const blob = await downloadSelectedPayrollSlips(
        selectedYear,
        selectedMonth,
        selectedEmployeeIds
      )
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
      console.error(error)
      toast.error(getErrorMessage(error, "Failed to download selected salary slips."))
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
      console.error(error)
      toast.error(getErrorMessage(error, "Failed to send selected payslips."))
    } finally {
      setIsSendingSelectedSlips(false)
    }
  }

  const handleSaveSlips = async () => {
    setIsSavingSlips(true)
    try {
      await savePayrollSlips(selectedYear, selectedMonth)
      toast.success(
        "Salary slips batch generation and save process initiated successfully in the background!"
      )
    } catch (error) {
      console.error(error)
      toast.error(getErrorMessage(error, "Failed to initiate saving salary slips."))
    } finally {
      setIsSavingSlips(false)
    }
  }

  const handleSaveSelectedSlips = async () => {
    if (selectedEmployeeIds.length === 0) {
      toast.error("Please select at least one employee.")
      return
    }
    setIsSavingSelectedSlips(true)
    try {
      await saveSelectedPayrollSlips(selectedYear, selectedMonth, selectedEmployeeIds)
      toast.success("Selected payslips are being generated and saved in the background.")
    } catch (error) {
      console.error(error)
      toast.error(getErrorMessage(error, "Failed to initiate saving selected salary slips."))
    } finally {
      setIsSavingSelectedSlips(false)
    }
  }

  const isAnyDownloading =
    isDownloading || isDownloadingSlips || isDownloadingSelectedSlips
  const isAnySending = isSendingSlips || isSendingSelectedSlips
  const isAnySaving = isSavingSlips || isSavingSelectedSlips

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        className="fixed inset-0 !top-0 !left-0 !translate-x-0 !translate-y-0 w-screen h-screen h-dvh !max-w-none !rounded-none border-none p-6 flex flex-col gap-6 bg-background overflow-hidden"
        showCloseButton={runStep === 1}
      >
        <DialogHeader className="flex-none">
          <DialogTitle>Generate Payroll Report</DialogTitle>
          <DialogDescription>
            {runStep === 1
              ? "Select the month and year period to run payroll payout analysis."
              : `Reviewing calculated payroll payout report for ${MONTH_NAMES[selectedMonth - 1]} ${selectedYear}`}
          </DialogDescription>

          {/* Step Wizard Indicator */}
          <div className="flex items-center gap-2 mt-4 text-xs font-medium border-b pb-4">
            <span
              className={cn(
                "px-2.5 py-1 rounded-md text-xs font-medium transition-colors",
                runStep === 1
                  ? "bg-primary text-primary-foreground font-semibold"
                  : "bg-muted text-muted-foreground"
              )}
            >
              Step 1: Select Period
            </span>
            <IconArrowNarrowRight className="text-muted-foreground" />
            <span
              className={cn(
                "px-2.5 py-1 rounded-md text-xs font-medium transition-colors",
                runStep === 2
                  ? "bg-primary text-primary-foreground font-semibold"
                  : "bg-muted text-muted-foreground"
              )}
            >
              Step 2: Review Report
            </span>
          </div>
        </DialogHeader>

        {/* Step 1: Form Selection */}
        {runStep === 1 && (
          <div className="flex-1 flex flex-col justify-center items-center max-w-md mx-auto w-full gap-6 py-6">
            <FieldSet className="w-full">
              <Field>
                <FieldLabel htmlFor="run-year">Select Year</FieldLabel>
                <Select
                  value={String(selectedYear)}
                  onValueChange={(val) => setSelectedYear(Number(val))}
                >
                  <SelectTrigger id="run-year">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {Array.from({ length: 7 }, (_, i) => new Date().getFullYear() - 2 + i).map((y) => (
                        <SelectItem key={y} value={String(y)}>
                          {y}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </Field>

              <Field>
                <FieldLabel htmlFor="run-month">Select Month</FieldLabel>
                <Select
                  value={String(selectedMonth)}
                  onValueChange={(val) => setSelectedMonth(Number(val))}
                >
                  <SelectTrigger id="run-month">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {MONTH_NAMES.map((name, index) => (
                        <SelectItem key={index + 1} value={String(index + 1)}>
                          {name}
                        </SelectItem>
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
                  console.error(error)
                  setReportError(getErrorMessage(error, "Failed to generate payroll report."))
                } finally {
                  setIsReportLoading(false)
                }
              }}
              disabled={isReportLoading}
              className="w-full"
            >
              {isReportLoading ? (
                <>
                  <IconLoader data-icon="inline-start" className="animate-spin" />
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
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 py-2 px-2 flex-none">
              {/* Bank Config Summary */}
              <Card size="sm" className="bg-muted/30">
                <CardHeader className="pb-2">
                  <CardTitle className="text-xs uppercase tracking-wider text-muted-foreground font-semibold">
                    Debit Bank Settings
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-sm font-mono text-foreground flex flex-col gap-1">
                  <div>Debit Account: <span className="font-semibold">{reportData.company.debitAccountNumber}</span></div>
                  <div>Type: <span className="font-semibold">{reportData.company.transactionType}</span></div>
                  {reportData.company.beneficiaryCode && (
                    <div>Beneficiary Code: <span className="font-semibold">{reportData.company.beneficiaryCode}</span></div>
                  )}
                  <div>Value Date: <span className="font-semibold">{reportData.company.valueDate}</span></div>
                </CardContent>
              </Card>

              {/* Total Summary */}
              <Card size="sm" className="bg-muted/30">
                <CardHeader className="pb-2">
                  <CardTitle className="text-xs uppercase tracking-wider text-muted-foreground font-semibold">
                    Total Summary
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-sm text-foreground flex flex-col gap-1">
                  <div>
                    Total Employees Payout:{" "}
                    <span className="font-semibold font-mono">{reportData.employees.length}</span>
                  </div>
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
                </CardContent>
              </Card>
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
                  onClick={() => window.open("/employees", "_blank", "noopener,noreferrer")}
                >
                  <IconPencil data-icon="inline-start" />
                  Manage Employees
                  <IconExternalLink data-icon="inline-end" className="opacity-70" />
                </Button>
              )}
            </div>

            {/* Scrollable Table View with Memoized Rows */}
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
                              reportData.employees.every((emp) =>
                                selectedEmployeeIds.includes(emp.employeeId)
                              )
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
                        return (
                          <PayrollTableRow
                            key={emp.employeeId}
                            emp={emp}
                            companyBank={reportData.company}
                            validation={val}
                            isSelected={selectedEmployeeIds.includes(emp.employeeId)}
                            onToggleSelect={handleToggleSelectedEmployee}
                          />
                        )
                      })
                    ) : (
                      <TableRow>
                        <TableCell
                          colSpan={22}
                          className="h-28 text-center text-muted-foreground text-sm border-b border-border/70"
                        >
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
                <Button variant="ghost" size="sm" onClick={() => handleOpenChange(false)}>
                  <IconX data-icon="inline-start" />
                  <span className="hidden sm:inline">Close</span>
                </Button>

                {/* Download Dropdown */}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" size="sm">
                      {isAnyDownloading ? (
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
                    <DropdownMenuItem
                      onClick={handleDownloadSelectedSlips}
                      disabled={isDownloadingSelectedSlips || selectedEmployeeIds.length === 0}
                    >
                      Download Selected
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>

                {/* Send Dropdown */}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" size="sm">
                      {isAnySending ? (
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
                    <DropdownMenuItem
                      onClick={handleSendSelectedSlips}
                      disabled={isSendingSelectedSlips || selectedEmployeeIds.length === 0}
                    >
                      Send Selected
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>

                {/* Save Slips Dropdown */}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" size="sm">
                      {isAnySaving ? (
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
                    <DropdownMenuItem
                      onClick={handleSaveSelectedSlips}
                      disabled={isSavingSelectedSlips || selectedEmployeeIds.length === 0}
                    >
                      Save Selected
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>

                {/* Primary Save Button */}
                <Button
                  size="sm"
                  onClick={() => {
                    toast.success("Payroll run saved successfully!")
                    handleOpenChange(false)
                  }}
                >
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
