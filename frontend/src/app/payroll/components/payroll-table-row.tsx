import * as React from "react"
import {
  IconCircleCheck,
  IconCircleX,
  IconAlertTriangle,
  IconAlertCircle,
  IconExternalLink,
} from "@tabler/icons-react"

import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { TableCell, TableRow } from "@/components/ui/table"
import { cn } from "@/lib/utils"
import { type PayrollReportResponse } from "@/lib/finance"
import { type RowValidationResult } from "../payroll-validation"

export { type RowValidationResult }

interface PayrollTableRowProps {
  emp: PayrollReportResponse["employees"][number]
  companyBank?: PayrollReportResponse["company"]
  validation: RowValidationResult
  isSelected: boolean
  onToggleSelect: (employeeId: string) => void
}

export const PayrollTableRow = React.memo(function PayrollTableRow({
  emp,
  companyBank,
  validation: val,
  isSelected,
  onToggleSelect,
}: PayrollTableRowProps) {
  const hasErrors = val.status === "invalid"
  const errorCount = Object.keys(val.errors).length

  return (
    <TableRow
      data-state={isSelected ? "selected" : undefined}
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
            checked={isSelected}
            onCheckedChange={() => onToggleSelect(emp.employeeId)}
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
              <ul className="text-xs flex flex-col gap-1">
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
                  <span className="text-[11px] font-semibold">
                    {errorCount} {errorCount === 1 ? "err" : "errs"}
                  </span>
                </div>
              </TooltipTrigger>
              <TooltipContent side="right" className="bg-popover text-popover-foreground border shadow-lg p-2.5 max-w-xs z-50">
                <div className="font-semibold text-xs text-rose-600 dark:text-rose-400 mb-1 flex items-center gap-1">
                  <IconAlertCircle className="size-3.5" /> Row Validation Errors:
                </div>
                <ul className="text-xs flex flex-col gap-1">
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
              onClick={() => window.open("/employees", "_blank", "noopener,noreferrer")}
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
        {emp.pymtMode || companyBank?.transactionType}
      </TableCell>

      {/* 4. DEBIT_ACC_NO */}
      <TableCell className="px-3 py-2 font-mono text-xs text-muted-foreground border-b border-r border-border/70 align-middle">
        {emp.debitAccNo || companyBank?.debitAccountNumber}
      </TableCell>

      {/* 5. EMPLOYEE ID (code) */}
      <TableCell className="px-3 py-2 font-mono text-xs font-medium text-foreground border-b border-r border-border/70 align-middle">
        {emp.employeeCode !== null && emp.employeeCode !== undefined
          ? `#${emp.employeeCode}`
          : emp.refNo ? `#${emp.refNo}` : "-"}
      </TableCell>

      {/* 6. BNF_NAME */}
      <TableCell
        className={cn(
          "px-3 py-2 text-xs font-medium border-b border-r border-border/70 align-middle",
          val.errors.BNF_NAME
            ? "bg-rose-100/60 dark:bg-rose-950/40 text-rose-900 dark:text-rose-100"
            : "text-foreground"
        )}
      >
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
      <TableCell
        className={cn(
          "px-3 py-2 font-mono text-xs border-b border-r border-border/70 align-middle",
          val.errors.BENE_ACC_NO
            ? "bg-rose-100/60 dark:bg-rose-950/40 text-rose-900 dark:text-rose-100"
            : "text-foreground"
        )}
      >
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
      <TableCell
        className={cn(
          "px-3 py-2 font-mono text-xs border-b border-r border-border/70 align-middle",
          val.errors.BENE_IFSC
            ? "bg-rose-100/60 dark:bg-rose-950/40 text-rose-900 dark:text-rose-100"
            : "text-foreground"
        )}
      >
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
      <TableCell
        className={cn(
          "px-3 py-2 text-right font-mono text-xs font-semibold border-b border-r border-border/70 align-middle",
          val.errors.AMOUNT
            ? "bg-rose-100/60 dark:bg-rose-950/40 text-rose-900 dark:text-rose-100"
            : "text-foreground"
        )}
      >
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
      <TableCell
        className={cn(
          "px-3 py-2 font-mono text-xs border-b border-r border-border/70 align-middle",
          val.errors.MOBILE_NUM
            ? "bg-rose-100/60 dark:bg-rose-950/40 text-rose-900 dark:text-rose-100"
            : "text-muted-foreground"
        )}
      >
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
      <TableCell
        className={cn(
          "px-3 py-2 text-xs border-b border-r border-border/70 align-middle",
          val.errors.EMAIL_ID
            ? "bg-rose-100/60 dark:bg-rose-950/40 text-rose-900 dark:text-rose-100"
            : "text-muted-foreground"
        )}
      >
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
        {emp.pymtDate || companyBank?.valueDate}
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
