import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import type { AdminLeaveSummary } from "@/lib/leaves"

interface AdminLeaveKpiCardProps {
  summary?: AdminLeaveSummary
  selectedEmployeeName?: string | null
  isLoading: boolean
}

const MONTH_SHORT_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
]

function formatNumber(value: number): string {
  const rounded = Math.round(value * 100) / 100
  return String(rounded)
}

export function AdminLeaveKpiCard({
  summary,
  selectedEmployeeName,
  isLoading,
}: AdminLeaveKpiCardProps) {
  if (isLoading || !summary) {
    return (
      <Card
        size="sm"
        aria-label="Admin leave KPIs loading"
        className="grid grid-cols-1 gap-0 p-0 md:grid-cols-[1.6fr_1fr_1fr]"
      >
        <div className="flex flex-col justify-center gap-2 border-b border-border p-4 md:border-r md:border-b-0 md:px-5">
          <Skeleton className="h-4 w-36" />
          <Skeleton className="h-8 w-28" />
          <Skeleton className="h-3.5 w-32" />
        </div>
        <div className="grid grid-cols-2 md:contents">
          <div className="flex flex-col justify-center gap-2 border-r border-border p-4 md:px-5">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-8 w-12" />
            <Skeleton className="h-3.5 w-16" />
          </div>
          <div className="flex flex-col justify-center gap-2 p-4 md:px-5">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-8 w-12" />
          </div>
        </div>
      </Card>
    )
  }

  const periodLabel = summary.month
    ? `${MONTH_SHORT_NAMES[Math.max(0, Math.min(11, summary.month - 1))]} ${summary.year}`
    : String(summary.year)

  const scopeLabel = selectedEmployeeName
    ? `${selectedEmployeeName}, ${periodLabel}`
    : `Whole team, ${periodLabel}`

  const dayUnit = summary.approvedDays === 1 ? "day" : "days"

  return (
    <Card
      size="sm"
      aria-label="Team leave summary"
      className="grid grid-cols-1 gap-0 p-0 md:grid-cols-[1.6fr_1fr_1fr]"
    >
      {/* Section 1: Approved team leave */}
      <div className="flex flex-col justify-center gap-1 border-b border-border p-4 md:border-r md:border-b-0 md:px-5">
        <span className="text-sm text-muted-foreground">
          Approved team leave
        </span>
        <span className="text-2xl leading-tight font-bold tracking-tight text-foreground tabular-nums sm:text-3xl">
          {formatNumber(summary.approvedDays)} {dayUnit}
        </span>
        <span className="truncate text-xs text-muted-foreground">
          {scopeLabel}
        </span>
      </div>

      {/* Sections 2 & 3 */}
      <div className="grid grid-cols-2 md:contents">
        {/* Section 2: Employees with leave */}
        <div className="flex flex-col justify-center gap-1 border-r border-border p-4 md:px-5">
          <span className="text-sm text-muted-foreground">
            Employees with leave
          </span>
          <span className="text-2xl leading-tight font-bold tracking-tight text-foreground tabular-nums">
            {summary.employeesWithLeave}
          </span>
          <span className="text-xs text-muted-foreground">{periodLabel}</span>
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
