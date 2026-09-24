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
} from "@tabler/icons-react"

import { Button } from "@/components/ui/button"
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

              {/* Scrollable Table View without Pagination */}
              <div className="flex-1 border border-border rounded-lg overflow-auto bg-card shadow-xs">
                <Table className="border-separate border-spacing-0 w-full text-xs">
                  <TableHeader className="sticky top-0 z-10 bg-muted/95 backdrop-blur-xs shadow-[0_1px_0_0_var(--color-border)]">
                    <TableRow className="border-none hover:bg-transparent">
                      <TableHead className="w-10 px-2 py-2 text-center border-b border-r border-border bg-muted/95 whitespace-nowrap">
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
                      reportData.employees.map((emp) => (
                        <TableRow
                          key={emp.employeeId}
                          data-state={selectedEmployeeIds.includes(emp.employeeId) ? "selected" : undefined}
                          className="hover:bg-muted/40 data-[state=selected]:bg-muted/60 transition-colors border-none"
                        >
                          <TableCell className="w-10 px-2 py-2 text-center border-b border-r border-border/70 align-middle">
                            <Checkbox
                              checked={selectedEmployeeIds.includes(emp.employeeId)}
                              onCheckedChange={() => handleToggleSelectedEmployee(emp.employeeId)}
                              aria-label={`Select ${emp.beneficiaryName}`}
                            />
                          </TableCell>
                          <TableCell className="px-3 py-2 font-mono text-xs text-muted-foreground border-b border-r border-border/70 align-middle">
                            {emp.pymtProdTypeCode || "PAB_VENDOR"}
                          </TableCell>
                          <TableCell className="px-3 py-2 font-mono text-xs font-medium text-foreground border-b border-r border-border/70 align-middle">
                            {emp.pymtMode || reportData.company.transactionType}
                          </TableCell>
                          <TableCell className="px-3 py-2 font-mono text-xs text-muted-foreground border-b border-r border-border/70 align-middle">
                            {emp.debitAccNo || reportData.company.debitAccountNumber}
                          </TableCell>
                          <TableCell className="px-3 py-2 font-mono text-xs font-medium text-foreground border-b border-r border-border/70 align-middle">
                            {emp.employeeCode !== null && emp.employeeCode !== undefined
                              ? `#${emp.employeeCode}`
                              : emp.refNo ? `#${emp.refNo}` : "-"}
                          </TableCell>
                          <TableCell className="px-3 py-2 text-xs font-medium text-foreground border-b border-r border-border/70 align-middle">
                            {emp.beneficiaryName}
                          </TableCell>
                          <TableCell className="px-3 py-2 font-mono text-xs text-foreground border-b border-r border-border/70 align-middle">
                            {emp.beneficiaryAccountNo}
                          </TableCell>
                          <TableCell className="px-3 py-2 font-mono text-xs text-foreground border-b border-r border-border/70 align-middle">
                            {emp.ifscCode}
                          </TableCell>
                          <TableCell className="px-3 py-2 text-right font-mono text-xs font-semibold text-foreground border-b border-r border-border/70 align-middle">
                            {new Intl.NumberFormat("en-IN", {
                              style: "currency",
                              currency: "INR",
                              maximumFractionDigits: 0,
                            }).format(emp.netSalary)}
                          </TableCell>
                          <TableCell className="px-3 py-2 text-xs text-muted-foreground border-b border-r border-border/70 align-middle">
                            {emp.debitNarr || "-"}
                          </TableCell>
                          <TableCell className="px-3 py-2 text-xs text-muted-foreground border-b border-r border-border/70 align-middle">
                            {emp.creditNarr || "-"}
                          </TableCell>
                          <TableCell className="px-3 py-2 font-mono text-xs text-muted-foreground border-b border-r border-border/70 align-middle">
                            {emp.beneMobileNo || "-"}
                          </TableCell>
                          <TableCell className="px-3 py-2 text-xs text-muted-foreground border-b border-r border-border/70 align-middle">
                            {emp.beneficiaryEmail || "-"}
                          </TableCell>
                          <TableCell className="px-3 py-2 text-xs text-muted-foreground border-b border-r border-border/70 align-middle">
                            {emp.remark || "-"}
                          </TableCell>
                          <TableCell className="px-3 py-2 font-mono text-xs text-muted-foreground border-b border-r border-border/70 align-middle">
                            {emp.pymtDate || reportData.company.valueDate}
                          </TableCell>
                          <TableCell className="px-3 py-2 font-mono text-xs text-muted-foreground border-b border-r border-border/70 align-middle">
                            {emp.refNo || (emp.employeeCode !== null && emp.employeeCode !== undefined ? String(emp.employeeCode) : "-")}
                          </TableCell>
                          <TableCell className="px-3 py-2 text-xs text-muted-foreground border-b border-r border-border/70 align-middle">
                            {emp.addlInfo1 || "-"}
                          </TableCell>
                          <TableCell className="px-3 py-2 text-xs text-muted-foreground border-b border-r border-border/70 align-middle">
                            {emp.addlInfo2 || "-"}
                          </TableCell>
                          <TableCell className="px-3 py-2 text-xs text-muted-foreground border-b border-r border-border/70 align-middle">
                            {emp.addlInfo3 || "-"}
                          </TableCell>
                          <TableCell className="px-3 py-2 text-xs text-muted-foreground border-b border-r border-border/70 align-middle">
                            {emp.addlInfo4 || "-"}
                          </TableCell>
                          <TableCell className="px-3 py-2 text-xs text-muted-foreground border-b border-border/70 align-middle">
                            {emp.addlInfo5 || "-"}
                          </TableCell>
                        </TableRow>
                      ))
                    ) : (
                      <TableRow>
                        <TableCell colSpan={21} className="h-28 text-center text-muted-foreground text-sm border-b border-border/70">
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
                        <span className="hidden sm:inline">Download</span>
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
