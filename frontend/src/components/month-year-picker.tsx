"use client"

import * as React from "react"
import {
  format,
  parseISO,
  isValid,
  isBefore,
  isAfter,
  startOfMonth,
  endOfMonth,
  setYear,
} from "date-fns"
import {
  IconCalendar,
  IconChevronLeft,
  IconChevronRight,
  IconX,
} from "@tabler/icons-react"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Field, FieldLabel, FieldError } from "@/components/ui/field"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"

export interface MonthYearPickerProps {
  id?: string
  label?: string
  placeholder?: string
  value?: Date | string | null
  onChange?: (
    date: Date | undefined,
    valueString: string,
    details?: { year: number; month: number }
  ) => void
  disabled?: boolean
  required?: boolean
  error?: string
  className?: string
  minDate?: Date | string
  maxDate?: Date | string
  displayFormat?: string // e.g. "MMMM yyyy", "MMM yyyy", "yyyy-MM"
  align?: "start" | "center" | "end"
  clearable?: boolean
  showQuickToday?: boolean
}

const MONTH_NAMES = [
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

const MONTH_FULL_NAMES = [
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

function parseDateInput(input?: Date | string | null): Date | undefined {
  if (!input) return undefined
  if (input instanceof Date) return isValid(input) ? input : undefined
  if (typeof input === "string") {
    // If format is "YYYY-MM"
    if (/^\d{4}-\d{2}$/.test(input)) {
      const [y, m] = input.split("-").map(Number)
      const d = new Date(y, m - 1, 1)
      return isValid(d) ? d : undefined
    }
    const parsed = parseISO(input)
    return isValid(parsed) ? parsed : undefined
  }
  return undefined
}

export function MonthYearPicker({
  id,
  label,
  placeholder = "Select month & year",
  value,
  onChange,
  disabled = false,
  required = false,
  error,
  className,
  minDate,
  maxDate,
  displayFormat = "MMMM yyyy",
  align = "start",
  clearable = false,
  showQuickToday = true,
}: MonthYearPickerProps) {
  const [open, setOpen] = React.useState(false)
  const [viewMode, setViewMode] = React.useState<"months" | "years">("months")

  const parsedValue = React.useMemo(() => parseDateInput(value), [value])
  const parsedMinDate = React.useMemo(() => {
    const d = parseDateInput(minDate)
    return d ? startOfMonth(d) : undefined
  }, [minDate])
  const parsedMaxDate = React.useMemo(() => {
    const d = parseDateInput(maxDate)
    return d ? endOfMonth(d) : undefined
  }, [maxDate])

  const today = React.useMemo(() => new Date(), [])
  const [viewDate, setViewDate] = React.useState<Date>(
    () => parsedValue || today
  )

  // Keep viewDate synchronized when popover opens or parsedValue changes
  React.useEffect(() => {
    if (open) {
      setViewDate(parsedValue || today)
      setViewMode("months")
    }
  }, [open, parsedValue, today])

  const viewYear = viewDate.getFullYear()
  const decadeStart = Math.floor(viewYear / 12) * 12
  const decadeYears = React.useMemo(
    () => Array.from({ length: 12 }, (_, i) => decadeStart + i),
    [decadeStart]
  )

  const isMonthDisabled = React.useCallback(
    (year: number, monthIndex: number) => {
      const monthStart = new Date(year, monthIndex, 1)
      const monthEnd = endOfMonth(monthStart)
      if (parsedMinDate && isBefore(monthEnd, parsedMinDate)) return true
      if (parsedMaxDate && isAfter(monthStart, parsedMaxDate)) return true
      return false
    },
    [parsedMinDate, parsedMaxDate]
  )

  const isYearDisabled = React.useCallback(
    (year: number) => {
      const yearStart = new Date(year, 0, 1)
      const yearEnd = new Date(year, 11, 31, 23, 59, 59)
      if (parsedMinDate && isBefore(yearEnd, parsedMinDate)) return true
      if (parsedMaxDate && isAfter(yearStart, parsedMaxDate)) return true
      return false
    },
    [parsedMinDate, parsedMaxDate]
  )

  // Navigation handlers
  const handlePrev = () => {
    if (viewMode === "months") {
      setViewDate((prev) => setYear(prev, prev.getFullYear() - 1))
    } else {
      setViewDate((prev) => setYear(prev, prev.getFullYear() - 12))
    }
  }

  const handleNext = () => {
    if (viewMode === "months") {
      setViewDate((prev) => setYear(prev, prev.getFullYear() + 1))
    } else {
      setViewDate((prev) => setYear(prev, prev.getFullYear() + 12))
    }
  }

  const handleSelectMonth = (monthIndex: number) => {
    const selected = new Date(viewYear, monthIndex, 1)
    if (onChange) {
      onChange(selected, format(selected, "yyyy-MM"), {
        year: viewYear,
        month: monthIndex + 1,
      })
    }
    setOpen(false)
  }

  const handleSelectYear = (year: number) => {
    setViewDate((prev) => setYear(prev, year))
    setViewMode("months")
  }

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation()
    if (onChange) {
      onChange(undefined, "", undefined)
    }
  }

  const handleSelectToday = () => {
    const currentMonth = startOfMonth(today)
    if (isMonthDisabled(currentMonth.getFullYear(), currentMonth.getMonth())) {
      return
    }
    if (onChange) {
      onChange(currentMonth, format(currentMonth, "yyyy-MM"), {
        year: currentMonth.getFullYear(),
        month: currentMonth.getMonth() + 1,
      })
    }
    setOpen(false)
  }

  const isCurrentMonth = (year: number, monthIndex: number) =>
    today.getFullYear() === year && today.getMonth() === monthIndex

  const isSelectedMonth = (year: number, monthIndex: number) =>
    !!parsedValue &&
    parsedValue.getFullYear() === year &&
    parsedValue.getMonth() === monthIndex

  const isSelectedYear = (year: number) =>
    !!parsedValue && parsedValue.getFullYear() === year

  // Check prev/next navigation bounds
  const isPrevDisabled =
    viewMode === "months"
      ? parsedMinDate &&
        viewYear <= parsedMinDate.getFullYear() &&
        parsedMinDate.getMonth() === 0
      : parsedMinDate && decadeStart <= parsedMinDate.getFullYear()

  const isNextDisabled =
    viewMode === "months"
      ? parsedMaxDate &&
        viewYear >= parsedMaxDate.getFullYear() &&
        parsedMaxDate.getMonth() === 11
      : parsedMaxDate && decadeStart + 11 >= parsedMaxDate.getFullYear()

  return (
    <Field className={cn("w-full", className)}>
      {label && (
        <FieldLabel
          htmlFor={id}
          className={cn(
            required && "after:content-['*'] after:ml-0.5 after:text-destructive"
          )}
        >
          {label}
        </FieldLabel>
      )}

      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            id={id}
            disabled={disabled}
            aria-invalid={Boolean(error)}
            className={cn(
              "group relative w-full justify-start text-left font-normal h-9 px-3 bg-background",
              !parsedValue && "text-muted-foreground",
              error && "border-destructive aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20"
            )}
          >
            <IconCalendar className="mr-2 size-4 text-muted-foreground shrink-0" />
            <span className="truncate flex-1">
              {parsedValue ? format(parsedValue, displayFormat) : placeholder}
            </span>

            {clearable && parsedValue && !disabled && (
              <span
                role="button"
                tabIndex={0}
                aria-label="Clear selection"
                onClick={handleClear}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault()
                    handleClear(e as any)
                  }
                }}
                className="ml-auto p-0.5 text-muted-foreground hover:text-foreground rounded-sm transition-colors cursor-pointer"
              >
                <IconX className="size-3.5" />
              </span>
            )}
          </Button>
        </PopoverTrigger>

        <PopoverContent
          className="w-72 p-3 overflow-hidden shadow-lg"
          align={align}
        >
          {/* Header Controls */}
          <div className="flex items-center justify-between gap-1 pb-2 border-b border-border/60">
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              onClick={handlePrev}
              disabled={Boolean(isPrevDisabled)}
              aria-label={
                viewMode === "months" ? "Previous year" : "Previous decade"
              }
              className="size-7 text-muted-foreground hover:text-foreground"
            >
              <IconChevronLeft className="size-4" />
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() =>
                setViewMode((prev) => (prev === "months" ? "years" : "months"))
              }
              className="h-7 px-2 font-semibold text-sm hover:bg-muted"
            >
              {viewMode === "months" ? (
                <span>{viewYear}</span>
              ) : (
                <span>
                  {decadeStart} – {decadeStart + 11}
                </span>
              )}
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              onClick={handleNext}
              disabled={Boolean(isNextDisabled)}
              aria-label={
                viewMode === "months" ? "Next year" : "Next decade"
              }
              className="size-7 text-muted-foreground hover:text-foreground"
            >
              <IconChevronRight className="size-4" />
            </Button>
          </div>

          {/* Body: Months Grid Mode */}
          {viewMode === "months" && (
            <div
              className="grid grid-cols-3 gap-1.5 pt-3"
              role="grid"
              aria-label={`Months for year ${viewYear}`}
            >
              {MONTH_NAMES.map((name, index) => {
                const isSelected = isSelectedMonth(viewYear, index)
                const isCurrent = isCurrentMonth(viewYear, index)
                const isDisabled = isMonthDisabled(viewYear, index)

                return (
                  <Button
                    key={name}
                    type="button"
                    variant={isSelected ? "default" : "ghost"}
                    disabled={isDisabled}
                    onClick={() => handleSelectMonth(index)}
                    aria-label={`${MONTH_FULL_NAMES[index]} ${viewYear}`}
                    aria-pressed={isSelected}
                    className={cn(
                      "h-9 text-xs font-medium transition-colors",
                      isSelected && "font-semibold shadow-xs",
                      !isSelected &&
                        isCurrent &&
                        "border border-primary/40 text-primary font-semibold",
                      isDisabled &&
                        "opacity-40 cursor-not-allowed hover:bg-transparent"
                    )}
                  >
                    {name}
                  </Button>
                )
              })}
            </div>
          )}

          {/* Body: Years Grid Mode */}
          {viewMode === "years" && (
            <div
              className="grid grid-cols-3 gap-1.5 pt-3"
              role="grid"
              aria-label="Years list"
            >
              {decadeYears.map((yr) => {
                const isSelected = isSelectedYear(yr)
                const isCurrent = today.getFullYear() === yr
                const isDisabled = isYearDisabled(yr)

                return (
                  <Button
                    key={yr}
                    type="button"
                    variant={isSelected ? "default" : "ghost"}
                    disabled={isDisabled}
                    onClick={() => handleSelectYear(yr)}
                    aria-label={`Year ${yr}`}
                    aria-pressed={isSelected}
                    className={cn(
                      "h-9 text-xs font-medium transition-colors",
                      isSelected && "font-semibold shadow-xs",
                      !isSelected &&
                        isCurrent &&
                        "border border-primary/40 text-primary font-semibold",
                      isDisabled &&
                        "opacity-40 cursor-not-allowed hover:bg-transparent"
                    )}
                  >
                    {yr}
                  </Button>
                )
              })}
            </div>
          )}

          {/* Footer Quick Actions */}
          {showQuickToday && (
            <div className="pt-2 mt-2 border-t border-border/60 flex items-center justify-between">
              <Button
                type="button"
                variant="ghost"
                size="xs"
                onClick={handleSelectToday}
                disabled={isMonthDisabled(
                  today.getFullYear(),
                  today.getMonth()
                )}
                className="text-[11px] text-muted-foreground hover:text-foreground h-6 px-2"
              >
                Current Month
              </Button>
              {parsedValue && clearable && (
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={handleClear}
                  className="text-[11px] text-muted-foreground hover:text-destructive h-6 px-2"
                >
                  Clear
                </Button>
              )}
            </div>
          )}
        </PopoverContent>
      </Popover>

      {error && <FieldError>{error}</FieldError>}
    </Field>
  )
}
