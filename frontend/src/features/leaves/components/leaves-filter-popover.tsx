import * as React from "react"
import { IconFilter } from "@tabler/icons-react"

import { useIsMobile } from "@/hooks/use-mobile"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Popover,
  PopoverContent,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover"
import {
  Drawer,
  DrawerContent,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox"

export interface LeavesFilterValues {
  status: string
  employeeId: string
  month: string
  year: string
}

interface FilterOption {
  value: string
  label: string
}

const STATUS_OPTIONS: FilterOption[] = [
  { value: "all", label: "All Requests" },
  { value: "approved", label: "Approved" },
  { value: "pending", label: "Pending" },
  { value: "rejected", label: "Rejected" },
]

const MONTH_OPTIONS: FilterOption[] = [
  { value: "all", label: "All Months" },
  { value: "1", label: "January" },
  { value: "2", label: "February" },
  { value: "3", label: "March" },
  { value: "4", label: "April" },
  { value: "5", label: "May" },
  { value: "6", label: "June" },
  { value: "7", label: "July" },
  { value: "8", label: "August" },
  { value: "9", label: "September" },
  { value: "10", label: "October" },
  { value: "11", label: "November" },
  { value: "12", label: "December" },
]

interface LeavesFilterPopoverProps {
  value: LeavesFilterValues
  defaultYear: string
  years: number[]
  isAdmin: boolean
  employeeOptions: FilterOption[]
  onApply: (next: LeavesFilterValues) => void
  onClear: () => void
}

function getActiveFilterCount(value: LeavesFilterValues, isAdmin: boolean): number {
  let count = 0
  if (value.year !== "all") count += 1
  if (value.status !== "all") count += 1
  if (value.month !== "all") count += 1
  if (isAdmin && value.employeeId !== "") count += 1
  return count
}

export function LeavesFilterPopover({
  value,
  defaultYear,
  years,
  isAdmin,
  employeeOptions,
  onApply,
  onClear,
}: LeavesFilterPopoverProps) {
  const isMobile = useIsMobile()
  const [open, setOpen] = React.useState(false)
  const [draft, setDraft] = React.useState<LeavesFilterValues>(value)

  const handleOpenChange = (nextOpen: boolean) => {
    if (nextOpen) {
      setDraft(value)
    }
    setOpen(nextOpen)
  }

  const handleApply = () => {
    onApply(draft)
    setOpen(false)
  }

  const handleClear = () => {
    setDraft({
      status: "all",
      employeeId: "",
      month: "all",
      year: defaultYear,
    })
    onClear()
    setOpen(false)
  }

  const activeCount = getActiveFilterCount(value, isAdmin)

  const triggerButton = (
    <Button variant="outline" size="default" className="shrink-0">
      <IconFilter data-icon="inline-start" />
      Filters
      {activeCount > 0 && (
        <Badge variant="default" className="h-5 min-w-5 px-1.5 tabular-nums">
          {activeCount}
        </Badge>
      )}
    </Button>
  )

  const filterFields = (
    <FieldGroup className="grid grid-cols-2 gap-2.5">
      <Field className={isAdmin ? "gap-1" : "col-span-2 gap-1"}>
        <FieldLabel htmlFor="leaves-filter-status">Request status</FieldLabel>
        <Select
          value={draft.status}
          onValueChange={(next) => setDraft((prev) => ({ ...prev, status: next }))}
        >
          <SelectTrigger id="leaves-filter-status" className="h-8 w-full">
            <SelectValue placeholder="All Requests" />
          </SelectTrigger>
          <SelectContent side="bottom">
            <SelectGroup>
              {STATUS_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </Field>

      {isAdmin && (
        <Field className="gap-1">
          <FieldLabel htmlFor="leaves-filter-employee">Employee</FieldLabel>
          <Combobox
            items={employeeOptions}
            value={draft.employeeId}
            onValueChange={(next) =>
              setDraft((prev) => ({ ...prev, employeeId: next ? next : "" }))
            }
            itemToStringLabel={(item) =>
              employeeOptions.find((o) => o.value === item)?.label ?? ""
            }
          >
            <ComboboxInput id="leaves-filter-employee" placeholder="All Employees" className="h-8" />
            <ComboboxContent>
              <ComboboxList>
                {(item: FilterOption) => (
                  <ComboboxItem key={item.value} value={item.value}>
                    {item.label}
                  </ComboboxItem>
                )}
              </ComboboxList>
              <ComboboxEmpty>No employees found.</ComboboxEmpty>
            </ComboboxContent>
          </Combobox>
        </Field>
      )}

      <Field className="gap-1">
        <FieldLabel htmlFor="leaves-filter-month">Month</FieldLabel>
        <Select
          value={draft.month}
          onValueChange={(next) => setDraft((prev) => ({ ...prev, month: next }))}
        >
          <SelectTrigger id="leaves-filter-month" className="h-8 w-full">
            <SelectValue placeholder="All Months" />
          </SelectTrigger>
          <SelectContent side="bottom">
            <SelectGroup>
              {MONTH_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </Field>

      <Field className="gap-1">
        <FieldLabel htmlFor="leaves-filter-year">Year</FieldLabel>
        <Select
          value={draft.year}
          onValueChange={(next) => setDraft((prev) => ({ ...prev, year: next }))}
        >
          <SelectTrigger id="leaves-filter-year" className="h-8 w-full">
            <SelectValue placeholder="Year" />
          </SelectTrigger>
          <SelectContent side="bottom">
            <SelectGroup>
              <SelectItem value="all">All Years</SelectItem>
              {years.map((yr) => (
                <SelectItem key={yr} value={String(yr)}>
                  {yr}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </Field>
    </FieldGroup>
  )

  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={handleOpenChange}>
        <DrawerTrigger asChild>{triggerButton}</DrawerTrigger>
        <DrawerContent>
          <DrawerHeader className="p-3 pb-2 text-left">
            <DrawerTitle className="text-sm font-semibold">Filters</DrawerTitle>
          </DrawerHeader>
          <div className="px-3 pb-2">{filterFields}</div>
          <Separator className="mt-1" />
          <DrawerFooter className="flex-row gap-2 p-3">
            <Button type="button" variant="outline" size="sm" className="flex-1" onClick={handleClear}>
              Clear
            </Button>
            <Button type="button" size="sm" className="flex-1" onClick={handleApply}>
              Apply
            </Button>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>
    )
  }

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>{triggerButton}</PopoverTrigger>
      <PopoverContent align="end" className="w-[420px] max-w-[calc(100vw-2rem)] gap-2.5 rounded-xl p-3">
        <PopoverHeader>
          <PopoverTitle className="text-sm font-semibold">Filters</PopoverTitle>
        </PopoverHeader>
        {filterFields}
        <Separator />
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" size="sm" className="flex-1" onClick={handleClear}>
            Clear
          </Button>
          <Button type="button" size="sm" className="flex-1" onClick={handleApply}>
            Apply
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}
