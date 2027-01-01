import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import type { LeaveSummary } from "@/lib/leaves"

interface EmployeeLeaveKpiCardProps {
  summary?: LeaveSummary
  isLoading: boolean
}

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
]

function formatNumber(value: number): string {
  const rounded = Math.round(value * 100) / 100
  return Number.isInteger(rounded) ? String(rounded) : String(rounded)
}

function getSegments(remainingDays: number, totalAllowance: number): number[] {
  const count = Math.max(1, Math.ceil(totalAllowance))
  return Array.from({ length: count }, (_, index) => {
    const fill = remainingDays - index
    if (fill >= 1) return 1
    if (fill > 0) return fill
    return 0
  })
}

export function EmployeeLeaveKpiCard({
  summary,
  isLoading,
}: EmployeeLeaveKpiCardProps) {
  if (isLoading || !summary) {
    return (
      <Card
        size="sm"
        aria-label="Leave KPIs loading"
        className="grid grid-cols-1 gap-0 p-0 md:grid-cols-[1.6fr_1fr_1fr]"
      >
        <div className="flex flex-col gap-2 border-b border-border p-4 md:border-r md:border-b-0 md:px-5">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-9 w-40" />
          <Skeleton className="h-3.5 w-36" />
          <Skeleton className="mt-1 h-1.5 w-full" />
        </div>
        <div className="grid grid-cols-2 md:contents">
          <div className="flex flex-col justify-center gap-2 border-r border-border p-4 md:px-5">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-8 w-20" />
            <Skeleton className="h-3.5 w-24" />
          </div>
          <div className="flex flex-col justify-center gap-2 p-4 md:px-5">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-8 w-12" />
          </div>
        </div>
      </Card>
    )
  }

  const segments = getSegments(summary.remainingDays, summary.totalAllowance)
  const monthName =
    MONTH_NAMES[Math.max(0, Math.min(11, summary.currentMonth - 1))]
  const monthLabel = `${monthName} ${summary.currentYear}`
  const monthUnit = summary.currentMonthDays === 1 ? "day" : "days"

  return (
    <Card
      size="sm"
      aria-label="Leave balance summary"
      className="grid grid-cols-1 gap-0 p-0 md:grid-cols-[1.6fr_1fr_1fr]"
    >
      {/* Section 1: Paid leave balance */}
      <div className="flex flex-col gap-1.5 border-b border-border p-4 md:border-r md:border-b-0 md:px-5">
        <span className="text-sm text-muted-foreground">
          Paid leave balance
        </span>
        <div className="flex items-baseline gap-1.5 whitespace-nowrap">
          <span className="text-3xl leading-none font-bold tracking-tight text-primary tabular-nums sm:text-4xl">
            {formatNumber(summary.remainingDays)}
          </span>
          <span className="text-sm font-semibold text-foreground">
            days left
          </span>
        </div>
        <span className="text-xs text-muted-foreground tabular-nums">
          {formatNumber(summary.usedDays)} of{" "}
          {formatNumber(summary.totalAllowance)} used in {summary.year}
        </span>

        {/* Segmented progress bar */}
        <div
          role="progressbar"
          aria-valuenow={summary.remainingDays}
          aria-valuemin={0}
          aria-valuemax={summary.totalAllowance}
          aria-label="Remaining paid leave balance"
          className="mt-1 flex items-center gap-1"
        >
          {segments.map((fill, index) => (
            <div
              key={index}
              className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted"
            >
              {fill > 0 && (
                <div
                  className="h-full rounded-full bg-primary transition-all duration-300"
                  style={{ width: `${fill * 100}%` }}
                />
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Sections 2 & 3 */}
      <div className="grid grid-cols-2 md:contents">
        {/* Section 2: Leave this month */}
        <div className="flex flex-col justify-center gap-1 border-r border-border p-4 md:px-5">
          <span className="text-sm text-muted-foreground">
            Leave this month
          </span>
          <span className="text-2xl leading-tight font-bold tracking-tight text-foreground tabular-nums">
            {formatNumber(summary.currentMonthDays)} {monthUnit}
          </span>
          <span className="text-xs text-muted-foreground">{monthLabel}</span>
        </div>

        {/* Section 3: Pending requests */}
        <div className="flex flex-col justify-center gap-1 p-4 md:px-5">
          <span className="text-sm text-muted-foreground">
            Pending requests
          </span>
          <span className="text-2xl leading-tight font-bold tracking-tight text-foreground tabular-nums">
            {summary.pendingCount}
          </span>
        </div>
      </div>
    </Card>
  )
}
