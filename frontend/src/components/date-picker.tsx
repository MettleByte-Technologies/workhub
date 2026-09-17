"use client"

import * as React from "react"
import { format, parseISO, isValid } from "date-fns"
import { IconCalendar } from "@tabler/icons-react"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import { Field, FieldLabel, FieldError } from "@/components/ui/field"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"

export interface DatePickerProps {
  id?: string
  label?: string
  placeholder?: string
  value?: Date | string | null
  onChange?: (date: Date | undefined, dateString: string) => void
  disabled?: boolean
  required?: boolean
  error?: string
  className?: string
  minDate?: Date
  maxDate?: Date
  displayFormat?: string
  defaultMonth?: Date
}

export function DatePicker({
  id,
  label,
  placeholder = "Select date",
  value,
  onChange,
  disabled = false,
  required = false,
  error,
  className,
  minDate,
  maxDate,
  displayFormat = "PPP",
  defaultMonth,
}: DatePickerProps) {
  const [open, setOpen] = React.useState(false)

  // Parse the value prop to a Date object safely
  const parsedDate = React.useMemo(() => {
    if (!value) return undefined
    if (value instanceof Date) return isValid(value) ? value : undefined
    if (typeof value === "string") {
      const parsed = parseISO(value)
      return isValid(parsed) ? parsed : undefined
    }
    return undefined
  }, [value])

  // Format date helper (YYYY-MM-DD)
  const formatDateString = (date: Date | undefined): string => {
    if (!date) return ""
    return format(date, "yyyy-MM-dd")
  }

  const handleDateSelect = (selectedDate: Date | undefined) => {
    if (onChange) {
      onChange(selectedDate, formatDateString(selectedDate))
    }
    setOpen(false)
  }

  // Generate disabled date matchers
  const disabledMatchers = React.useMemo(() => {
    const matchers: any[] = []
    if (minDate) {
      matchers.push({ before: minDate })
    }
    if (maxDate) {
      matchers.push({ after: maxDate })
    }
    return matchers.length > 0 ? matchers : undefined
  }, [minDate, maxDate])

  const startMonth = minDate || new Date(1900, 0)
  const endMonth = maxDate || new Date(new Date().getFullYear() + 20, 11)

  return (
    <Field className={cn("w-full", className)}>
      {label && (
        <FieldLabel
          htmlFor={id}
          className={cn(required && "after:content-['*'] after:ml-0.5 after:text-destructive")}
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
              "w-full justify-start text-left font-normal h-9 px-3 bg-background",
              !parsedDate && "text-muted-foreground",
              error && "border-destructive aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20",
            )}
          >
            <IconCalendar className="mr-2 size-4 text-muted-foreground shrink-0" />
            <span className="truncate">
              {parsedDate ? format(parsedDate, displayFormat) : placeholder}
            </span>
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto overflow-hidden p-0" align="start">
          <Calendar
            mode="single"
            selected={parsedDate}
            onSelect={handleDateSelect}
            disabled={disabledMatchers}
            captionLayout="dropdown"
            startMonth={startMonth}
            endMonth={endMonth}
            defaultMonth={parsedDate || defaultMonth || new Date()}
          />
        </PopoverContent>
      </Popover>
      {error && <FieldError>{error}</FieldError>}
    </Field>
  )
}
