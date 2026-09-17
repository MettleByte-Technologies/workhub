"use client"

import * as React from "react"
import { format } from "date-fns"
import { IconCalendar } from "@tabler/icons-react"
import type { DateRange } from "react-day-picker"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"

export interface DateRangePickerProps {
  value?: DateRange | null
  onChange?: (range: DateRange | undefined) => void
  disabled?: boolean
  error?: string
  className?: string
}

export function DateRangePicker({
  value,
  onChange,
  disabled = false,
  error,
  className,
}: DateRangePickerProps) {
  const [open, setOpen] = React.useState(false)

  const selectedRange = React.useMemo(() => {
    return value || undefined
  }, [value])

  return (
    <div className={cn("w-full", className)}>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            id="date-range"
            variant="outline"
            disabled={disabled}
            aria-invalid={Boolean(error)}
            className={cn(
              "w-full justify-start text-left font-normal h-9 px-3 bg-background",
              !selectedRange && "text-muted-foreground",
              error && "border-destructive aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20"
            )}
          >
            <IconCalendar className="mr-2 size-4 text-muted-foreground shrink-0" />
            <span className="truncate">
              {selectedRange?.from ? (
                selectedRange.to ? (
                  <>
                    {format(selectedRange.from, "LLL dd, yyyy")} -{" "}
                    {format(selectedRange.to, "LLL dd, yyyy")}
                  </>
                ) : (
                  format(selectedRange.from, "LLL dd, yyyy")
                )
              ) : (
                <span>Pick a date range</span>
              )}
            </span>
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="start">
          <Calendar
            mode="range"
            defaultMonth={selectedRange?.from || new Date()}
            selected={selectedRange}
            onSelect={onChange as any}
          />
        </PopoverContent>
      </Popover>
    </div>
  )
}
