import * as React from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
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
  IconBuildingBank,
  IconPlus,
} from "@tabler/icons-react"

import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Badge } from "@/components/ui/badge"
import { TooltipProvider } from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectSeparator,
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
  downloadIndusindPayrollExcel,
  downloadPayrollSlips,
  downloadSelectedPayrollSlips,
  sendPayrollSlips,
  sendSelectedPayrollSlips,
  savePayrollSlips,
  saveSelectedPayrollSlips,
  BANK_FIELD_CONFIG,
  maskAccountNumber,
  type BankType,
  type PayrollReportResponse,
} from "@/lib/finance"
import { useBankConfigs } from "@/features/finance/hooks/use-bank-config"
import { BankAccountDialog } from "./bank-account-dialog"
import { PayrollTableRow } from "./payroll-table-row"
import {
  validatePayrollRow,
  validateIndusindPayrollRow,
  resolveIndusindTxType,
  type RowValidationResult,
} from "../payroll-validation"

function getErrorMessage(error: unknown, fallback: string): string {
  const err = error as {
    response?: { data?: { message?: string; error?: { message?: string } } }
    message?: string
  }
  return err?.response?.data?.error?.message || err?.response?.data?.message || err?.message || fallback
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
  const queryClient = useQueryClient()
  const [runStep, setRunStep] = React.useState(1)
  const [selectedYear, setSelectedYear] = React.useState(new Date().getFullYear())
  const [selectedMonth, setSelectedMonth] = React.useState(new Date().getMonth() + 1)
  const [templateFormat, setTemplateFormat] = React.useState<"icici" | "indusind">("icici")
  const [isContinueLoading, setIsContinueLoading] = React.useState(false)
  const [reportError, setReportError] = React.useState<string | null>(null)
  const [isDownloading, setIsDownloading] = React.useState(false)
  const [isDownloadingIndusind, setIsDownloadingIndusind] = React.useState(false)
  const [isSendingSlips, setIsSendingSlips] = React.useState(false)
  const [isDownloadingSlips, setIsDownloadingSlips] = React.useState(false)
  const [isSendingSelectedSlips, setIsSendingSelectedSlips] = React.useState(false)
  const [isDownloadingSelectedSlips, setIsDownloadingSelectedSlips] = React.useState(false)
  const [selectedEmployeeIds, setSelectedEmployeeIds] = React.useState<string[]>([])
  const [isSavingSlips, setIsSavingSlips] = React.useState(false)
  const [isSavingSelectedSlips, setIsSavingSelectedSlips] = React.useState(false)
  const [selectedAccountByBank, setSelectedAccountByBank] = React.useState<
    Record<BankType, string | null>
  >({ ICICI: null, IndusInd: null })
  const [addAccountDialogOpen, setAddAccountDialogOpen] = React.useState(false)

  const activeBank: BankType = templateFormat === "indusind" ? "IndusInd" : "ICICI"

  const { data: allBankAccounts = [], isLoading: isAccountsLoading } = useBankConfigs({
    enabled: open,
  })

  const accountsByBank = React.useMemo(
    () => ({
      ICICI: allBankAccounts.filter((acc) => acc.bank === "ICICI"),
      IndusInd: allBankAccounts.filter((acc) => acc.bank === "IndusInd"),
    }),
    [allBankAccounts]
  )

  const resolvedAccountIdByBank = React.useMemo(() => {
    const resolveFor = (bank: BankType): string | null => {
      const list = accountsByBank[bank]
      if (list.length === 0) return null
      const manual = selectedAccountByBank[bank]
      if (manual && list.some((acc) => acc.id === manual)) {
        return manual
      }
      const def = list.find((acc) => acc.isDefault) ?? list[0]
      return def?.id ?? null
    }
    return {
      ICICI: resolveFor("ICICI"),
      IndusInd: resolveFor("IndusInd"),
    }
  }, [accountsByBank, selectedAccountByBank])

  const activeBankAccounts = accountsByBank[activeBank]
  const activeAccountId = resolvedAccountIdByBank[activeBank]
  const activeAccount = React.useMemo(
    () => activeBankAccounts.find((acc) => acc.id === activeAccountId) ?? null,
    [activeBankAccounts, activeAccountId]
  )

  const accountValidationError = React.useMemo(() => {
    if (!activeAccount) {
      return `No ${activeBank} account configured`
    }
    if (!activeAccount.debitAccountNumber?.trim()) {
      return `Selected ${activeBank} account is missing a debit account number.`
    }
    if (
      BANK_FIELD_CONFIG[activeBank].beneficiaryCodeRequired &&
      !activeAccount.beneficiaryCode?.trim()
    ) {
      return `Selected ${activeBank} account is missing a beneficiary code.`
    }
    return null
  }, [activeAccount, activeBank])

  const { data: reportData } = useQuery<PayrollReportResponse>({
    queryKey: [
      "payrollReport",
      selectedYear,
      selectedMonth,
      activeBank,
      activeAccountId,
    ],
    queryFn: () =>
      getPayrollReport(selectedYear, selectedMonth, activeBank, activeAccountId),
    enabled: open && runStep === 2,
    placeholderData: (prev) => prev,
  })

  // Row-level validation calculation (runs on Step 2 data load, non-blocking)
  const rowValidations = React.useMemo(() => {
    if (!reportData?.employees) return new Map<string, RowValidationResult>()
    const map = new Map<string, RowValidationResult>()
    for (const emp of reportData.employees) {
      map.set(
        emp.employeeId,
        templateFormat === "indusind"
          ? validateIndusindPayrollRow(emp, reportData.company)
          : validatePayrollRow(emp, reportData.company)
      )
    }
    return map
  }, [reportData, templateFormat])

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
        setReportError(null)
        setSelectedEmployeeIds([])
        setSelectedAccountByBank({ ICICI: null, IndusInd: null })
        setAddAccountDialogOpen(false)
      }
      onOpenChange(nextOpen)
    },
    [onOpenChange]
  )

  const handleDownloadExcel = async () => {
    const iciciAccountId = resolvedAccountIdByBank.ICICI
    if (!iciciAccountId) {
      toast.error("No ICICI bank account configured.")
      return
    }
    setIsDownloading(true)
    try {
      const blob = await downloadPayrollExcel(selectedYear, selectedMonth, iciciAccountId)
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = `payroll-${selectedYear}-${selectedMonth}.xlsx`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      window.URL.revokeObjectURL(url)
      toast.success("ICICI Excel downloaded successfully!")
    } catch (error) {
      console.error(error)
      toast.error(getErrorMessage(error, "Failed to download ICICI Excel file."))
    } finally {
      setIsDownloading(false)
    }
  }

  const handleDownloadIndusindExcel = async () => {
    const indusindAccountId = resolvedAccountIdByBank.IndusInd
    if (!indusindAccountId) {
      toast.error("No IndusInd bank account configured.")
      return
    }
    setIsDownloadingIndusind(true)
    try {
      const blob = await downloadIndusindPayrollExcel(
        selectedYear,
        selectedMonth,
        indusindAccountId
      )
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = `payroll-indusind-${selectedYear}-${selectedMonth}.xlsx`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      window.URL.revokeObjectURL(url)
      toast.success("IndusInd Excel downloaded successfully!")
    } catch (error) {
      console.error(error)
      toast.error(getErrorMessage(error, "Failed to download IndusInd Excel file."))
    } finally {
      setIsDownloadingIndusind(false)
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
    isDownloading || isDownloadingIndusind || isDownloadingSlips || isDownloadingSelectedSlips
  const isAnySending = isSendingSlips || isSendingSelectedSlips
  const isAnySaving = isSavingSlips || isSavingSelectedSlips

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        className={cn(
          "fixed inset-0 !top-0 !left-0 !translate-x-0 !translate-y-0 w-screen h-screen h-dvh !max-w-none !rounded-none border-none bg-background overflow-hidden flex flex-col",
          runStep === 1 ? "p-6 gap-6" : "p-4 sm:p-5 gap-3"
        )}
        showCloseButton={false}
      >
        <DialogHeader className="flex-none border-b pb-3">
          <div className="flex items-center justify-between gap-4 w-full">
            {/* Left: Title & Badge */}
            <div className="flex items-center gap-2.5 min-w-[200px]">
              <DialogTitle className="text-base sm:text-lg font-semibold tracking-tight">
                {runStep === 1 ? "Generate Payroll Report" : "Payroll Payout Report"}
              </DialogTitle>
              {runStep === 2 && (
                <Badge variant="outline" className="font-mono text-xs font-semibold px-2 py-0.5 bg-muted/60">
                  {MONTH_NAMES[selectedMonth - 1]} {selectedYear}
                </Badge>
              )}
              <DialogDescription className="sr-only">
                {runStep === 1
                  ? "Select the month and year period to run payroll payout analysis."
                  : `Payroll payout report for ${MONTH_NAMES[selectedMonth - 1]} ${selectedYear}`}
              </DialogDescription>
            </div>

            {/* Center: Step Progress Indicator (Image Matched) */}
            <div className="flex items-center justify-center gap-2 flex-1">
              <button
                type="button"
                onClick={() => {
                  if (runStep === 2) setRunStep(1)
                }}
                disabled={runStep === 1}
                className={cn(
                  "px-3 py-1 rounded-md text-xs font-medium transition-all inline-flex items-center gap-1.5",
                  runStep === 1
                    ? "bg-primary text-primary-foreground font-semibold shadow-xs cursor-default"
                    : "bg-muted text-muted-foreground hover:bg-muted/80 hover:text-foreground cursor-pointer"
                )}
              >
                <span>Step 1: Select Period</span>
              </button>

              <IconArrowNarrowRight className="size-3.5 text-muted-foreground/60 shrink-0" />

              <span
                className={cn(
                  "px-3 py-1 rounded-md text-xs font-medium transition-all inline-flex items-center gap-1.5",
                  runStep === 2
                    ? "bg-primary text-primary-foreground font-semibold shadow-xs"
                    : "bg-muted/60 text-muted-foreground/70"
                )}
              >
                <span>Step 2: Review Report</span>
              </span>
            </div>

            {/* Right: Template Switcher (in Step 2) & Close Button */}
            <div className="flex items-center justify-end gap-2.5 min-w-[200px]">
              {runStep === 2 && (
                <div className="inline-flex items-center p-0.5 rounded-md bg-muted/80 border border-border text-xs gap-1">
                  <button
                    type="button"
                    onClick={() => setTemplateFormat("icici")}
                    className={cn(
                      "px-2.5 py-1 rounded-sm font-medium transition-all text-xs flex items-center gap-1.5",
                      templateFormat === "icici"
                        ? "bg-background text-foreground shadow-xs font-semibold"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <span className="size-2 rounded-full bg-blue-500" />
                    ICICI (19 Cols)
                  </button>
                  <button
                    type="button"
                    onClick={() => setTemplateFormat("indusind")}
                    className={cn(
                      "px-2.5 py-1 rounded-sm font-medium transition-all text-xs flex items-center gap-1.5",
                      templateFormat === "indusind"
                        ? "bg-background text-foreground shadow-xs font-semibold"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <span className="size-2 rounded-full bg-amber-500" />
                    IndusInd (12 Cols)
                  </button>
                </div>
              )}

              {/* Close Button */}
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => handleOpenChange(false)}
                className="text-muted-foreground hover:text-foreground shrink-0 rounded-md"
                title="Close"
              >
                <IconX className="size-4" />
                <span className="sr-only">Close</span>
              </Button>
            </div>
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
                setIsContinueLoading(true)
                setReportError(null)
                try {
                  await queryClient.fetchQuery({
                    queryKey: [
                      "payrollReport",
                      selectedYear,
                      selectedMonth,
                      activeBank,
                      activeAccountId,
                    ],
                    queryFn: () =>
                      getPayrollReport(selectedYear, selectedMonth, activeBank, activeAccountId),
                  })
                  setRunStep(2)
                } catch (error) {
                  console.error(error)
                  setReportError(getErrorMessage(error, "Failed to generate payroll report."))
                } finally {
                  setIsContinueLoading(false)
                }
              }}
              disabled={isContinueLoading}
              className="w-full"
            >
              {isContinueLoading ? (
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
          <div className="flex-1 flex flex-col gap-3 overflow-hidden">
            {/* 3 Compact Summary Cards */}
            <div className="flex flex-wrap lg:flex-nowrap items-stretch gap-2.5 flex-none">
              {/* Card 1: Debit Bank Settings */}
              <div className="rounded-md border border-border/80 bg-card/70 dark:bg-card/40 px-4 py-2.5 flex flex-col gap-1.5 text-xs shadow-2xs flex-none">
                <div className="flex flex-wrap items-center gap-4 sm:gap-6">
                  <div className="flex flex-col gap-1">
                    <div className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                      Debit Account
                    </div>
                    {activeBankAccounts.length > 0 ? (
                      <Select
                        value={activeAccountId ?? ""}
                        onValueChange={(val) => {
                          if (val === "__add_new__") {
                            setAddAccountDialogOpen(true)
                            return
                          }
                          setSelectedAccountByBank((prev) => ({
                            ...prev,
                            [activeBank]: val,
                          }))
                        }}
                      >
                        <SelectTrigger
                          id="payroll-debit-account-select"
                          size="sm"
                          className="min-w-[220px] h-7 text-xs"
                        >
                          <SelectValue placeholder={`Select ${activeBank} account`}>
                            {activeAccount ? (
                              <span className="flex items-center gap-1.5 truncate">
                                <span className="font-medium truncate">{activeAccount.label}</span>
                                <span className="font-mono text-muted-foreground">
                                  {maskAccountNumber(activeAccount.debitAccountNumber)}
                                </span>
                              </span>
                            ) : null}
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          <SelectGroup>
                            {activeBankAccounts.map((acc) => (
                              <SelectItem key={acc.id} value={acc.id}>
                                <div className="flex items-center gap-2">
                                  <span className="font-medium">{acc.label}</span>
                                  <span className="font-mono text-xs text-muted-foreground">
                                    {maskAccountNumber(acc.debitAccountNumber)}
                                  </span>
                                  {acc.isDefault && (
                                    <Badge variant="secondary" className="text-[10px] px-1.5 py-0 h-4">
                                      Default
                                    </Badge>
                                  )}
                                </div>
                              </SelectItem>
                            ))}
                          </SelectGroup>
                          <SelectSeparator />
                          <SelectGroup>
                            <SelectItem value="__add_new__" className="text-primary font-medium">
                              + Add new {activeBank} account
                            </SelectItem>
                          </SelectGroup>
                        </SelectContent>
                      </Select>
                    ) : (
                      <div className="font-mono font-bold text-xs text-muted-foreground">
                        Not configured
                      </div>
                    )}
                  </div>
                  <div>
                    <div className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Type</div>
                    <div className="font-mono font-bold text-xs text-foreground mt-0.5">
                      {!activeAccount
                        ? "-"
                        : templateFormat === "indusind"
                        ? resolveIndusindTxType(reportData.company.transactionType)
                        : reportData.company.transactionType || "-"}
                    </div>
                  </div>
                  {BANK_FIELD_CONFIG[activeBank].usesBeneficiaryCode && (
                    <div>
                      <div className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                        Beneficiary Code
                      </div>
                      <div className="font-mono font-bold text-xs text-foreground mt-0.5">
                        {reportData.company.beneficiaryCode || "-"}
                      </div>
                    </div>
                  )}
                  <div>
                    <div className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Value Date</div>
                    <div className="font-mono font-bold text-xs text-foreground mt-0.5">
                      {reportData.company.valueDate || "-"}
                    </div>
                  </div>
                  {templateFormat === "icici" && (
                    <div>
                      <div className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Product Code</div>
                      <div className="font-mono font-bold text-xs text-foreground mt-0.5">
                        {reportData.employees[0]?.pymtProdTypeCode || "PAB_VENDOR"}
                      </div>
                    </div>
                  )}
                </div>
                {activeBankAccounts.length > 0 && (
                  <p className="text-[11px] text-muted-foreground">
                    Changing the account here applies to this run only. Use Settings to change the default.
                  </p>
                )}
              </div>

              {/* Card 2: Employees & Total Payout */}
              <div className="rounded-md border border-border/80 bg-card/70 dark:bg-card/40 px-4 py-2.5 flex items-center gap-6 text-xs shadow-2xs flex-none">
                <div>
                  <div className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Employees</div>
                  <div className="font-mono font-bold text-xs text-foreground mt-0.5">
                    {reportData.employees.length}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Total Net Payout</div>
                  <div className="font-mono font-bold text-xs text-foreground mt-0.5">
                    {new Intl.NumberFormat("en-IN", {
                      style: "currency",
                      currency: "INR",
                      maximumFractionDigits: 0,
                    }).format(reportData.employees.reduce((acc, curr) => acc + curr.netSalary, 0))}
                  </div>
                </div>
              </div>

              {/* Card 3: Validation Status Banner */}
              <div
                className={cn(
                  "rounded-md border px-3.5 py-2 flex items-center justify-between gap-3 text-xs flex-1 min-w-[280px] transition-colors shadow-2xs",
                  !accountValidationError && totalInvalidRows === 0
                    ? "bg-emerald-50/60 dark:bg-emerald-950/20 border-emerald-300 dark:border-emerald-800/60 text-emerald-900 dark:text-emerald-100"
                    : "bg-rose-50/70 dark:bg-rose-950/30 border-rose-300 dark:border-rose-800/60 text-rose-900 dark:text-rose-100"
                )}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {!accountValidationError && totalInvalidRows === 0 ? (
                    <IconCircleCheck className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <IconCircleX className="size-4 shrink-0 text-rose-600 dark:text-rose-400" />
                  )}
                  <div className="truncate">
                    <div className="font-semibold text-xs leading-tight">
                      {accountValidationError
                        ? accountValidationError
                        : totalInvalidRows === 0
                        ? "All data valid – Ready to export"
                        : `${totalInvalidRows} ${totalInvalidRows === 1 ? "row has" : "rows have"} validation issues`}
                    </div>
                    <div className="text-[11px] opacity-85 leading-tight mt-0.5 truncate">
                      {accountValidationError
                        ? `Add or complete a ${activeBank} account before exporting.`
                        : totalInvalidRows === 0
                        ? `All ${reportData.employees.length} payout records passed ${activeBank} format checks.`
                        : "Review flagged rows before exporting."}
                    </div>
                  </div>
                </div>

                {!accountValidationError && totalInvalidRows > 0 && (
                  <Button
                    size="xs"
                    variant="outline"
                    className="h-6 px-2 text-[11px] shrink-0 border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 bg-white/80 dark:bg-card/80 hover:bg-rose-100 dark:hover:bg-rose-950"
                    onClick={() => window.open("/employees", "_blank", "noopener,noreferrer")}
                  >
                    Fix Rows
                    <IconExternalLink className="size-3 ml-1 opacity-70" />
                  </Button>
                )}
              </div>
            </div>

            {/* Empty State when active bank has no account, or Scrollable Table View */}
            {!isAccountsLoading && activeBankAccounts.length === 0 ? (
              <div className="flex-1 border border-dashed border-border rounded-md bg-card flex flex-col items-center justify-center gap-4 p-8 text-center">
                <div className="flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
                  <IconBuildingBank className="size-6" />
                </div>
                <div className="flex flex-col gap-1 max-w-md">
                  <h4 className="text-base font-semibold text-foreground">
                    No {activeBank} account configured
                  </h4>
                  <p className="text-sm text-muted-foreground">
                    Add a {activeBank} debit account to preview payout rows and export the {activeBank} Excel sheet.
                  </p>
                </div>
                <Button onClick={() => setAddAccountDialogOpen(true)}>
                  <IconPlus data-icon="inline-start" />
                  Add {activeBank} account
                </Button>
              </div>
            ) : (
              <TooltipProvider delayDuration={100}>
              <div className="flex-1 border border-border rounded-md overflow-auto bg-card shadow-xs">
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

                      {templateFormat === "indusind" ? (
                        <>
                          <TableHead className="px-3 py-2 text-left font-semibold text-xs uppercase tracking-wider text-muted-foreground border-b border-r border-border bg-muted/95 whitespace-nowrap">
                            TRANSACTION TYPE
                          </TableHead>
                          <TableHead className="px-3 py-2 text-left font-semibold text-xs uppercase tracking-wider text-muted-foreground border-b border-r border-border bg-muted/95 whitespace-nowrap">
                            BENEFICIARY CODE
                          </TableHead>
                          <TableHead className="px-3 py-2 text-left font-semibold text-xs uppercase tracking-wider text-muted-foreground border-b border-r border-border bg-muted/95 whitespace-nowrap">
                            VALUE DATE
                          </TableHead>
                          <TableHead className="px-3 py-2 text-left font-semibold text-xs uppercase tracking-wider text-muted-foreground border-b border-r border-border bg-muted/95 whitespace-nowrap">
                            DEBIT A/C NUMBER
                          </TableHead>
                          <TableHead className="px-3 py-2 text-right font-semibold text-xs uppercase tracking-wider text-muted-foreground border-b border-r border-border bg-muted/95 whitespace-nowrap">
                            TRANSACTION AMOUNT
                          </TableHead>
                          <TableHead className="px-3 py-2 text-left font-semibold text-xs uppercase tracking-wider text-muted-foreground border-b border-r border-border bg-muted/95 whitespace-nowrap">
                            BENEFICIARY NAME
                          </TableHead>
                          <TableHead className="px-3 py-2 text-left font-semibold text-xs uppercase tracking-wider text-muted-foreground border-b border-r border-border bg-muted/95 whitespace-nowrap">
                            BENEFICIARY A/C NO.
                          </TableHead>
                          <TableHead className="px-3 py-2 text-left font-semibold text-xs uppercase tracking-wider text-muted-foreground border-b border-r border-border bg-muted/95 whitespace-nowrap">
                            IFSC CODE
                          </TableHead>
                          <TableHead className="px-3 py-2 text-left font-semibold text-xs uppercase tracking-wider text-muted-foreground border-b border-r border-border bg-muted/95 whitespace-nowrap">
                            BENE EMAIL ID
                          </TableHead>
                          <TableHead className="px-3 py-2 text-left font-semibold text-xs uppercase tracking-wider text-muted-foreground border-b border-r border-border bg-muted/95 whitespace-nowrap">
                            BENE MOBILE NO
                          </TableHead>
                          <TableHead className="px-3 py-2 text-left font-semibold text-xs uppercase tracking-wider text-muted-foreground border-b border-r border-border bg-muted/95 whitespace-nowrap">
                            CUSTOMER REF NO.
                          </TableHead>
                          <TableHead className="px-3 py-2 text-left font-semibold text-xs uppercase tracking-wider text-muted-foreground border-b border-border bg-muted/95 whitespace-nowrap">
                            PAYMENT NARRATION
                          </TableHead>
                        </>
                      ) : (
                        <>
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
                        </>
                      )}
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
                            format={templateFormat}
                            year={selectedYear}
                            month={selectedMonth}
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
            )}

            {/* Action Buttons Footer */}
            <div className="flex-none flex items-center justify-between border-t pt-3">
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
                    <DropdownMenuItem
                      onClick={handleDownloadExcel}
                      disabled={
                        isDownloading ||
                        !resolvedAccountIdByBank.ICICI ||
                        (activeBank === "ICICI" && Boolean(accountValidationError))
                      }
                    >
                      Download ICICI Excel
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={handleDownloadIndusindExcel}
                      disabled={
                        isDownloadingIndusind ||
                        !resolvedAccountIdByBank.IndusInd ||
                        (activeBank === "IndusInd" && Boolean(accountValidationError))
                      }
                    >
                      Download IndusInd Excel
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
                  disabled={activeBankAccounts.length === 0 || Boolean(accountValidationError)}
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

      <BankAccountDialog
        open={addAccountDialogOpen}
        onOpenChange={setAddAccountDialogOpen}
        lockedBank={activeBank}
        onSaved={(created) => {
          setSelectedAccountByBank((prev) => ({
            ...prev,
            [created.bank]: created.id,
          }))
        }}
      />
    </Dialog>
  )
}
