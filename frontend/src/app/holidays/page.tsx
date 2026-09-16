import * as React from "react"
import { useForm, Controller } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { toast } from "sonner"
import axios from "axios"
import { IconPlus, IconSearch } from "@tabler/icons-react"
import { type PaginationState, type SortingState } from "@tanstack/react-table"
import { DatePicker } from "@/components/date-picker"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Field,
  FieldGroup,
  FieldLabel,
  FieldError,
  FieldSet,
} from "@/components/ui/field"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useAuth } from "@/hooks/use-auth"
import { type Holiday } from "@/lib/holidays"
import {
  useHolidays,
  useCreateHoliday,
  useUpdateHoliday,
  useDeleteHoliday,
  useBulkDeleteHolidays,
} from "@/features/holidays/hooks/use-holidays"
import { holidayFormSchema, type HolidayFormInput } from "@/features/holidays/holidays.schema"
import { HolidayTable } from "@/components/holiday-table"
import { BulkActionBar } from "@/components/bulk-action-bar"

const getErrorMessage = (error: unknown, fallback: string): string => {
  if (axios.isAxiosError(error) && error.response?.data?.error?.message) {
    return error.response.data.error.message
  }
  if (error instanceof Error) {
    return error.message
  }
  return fallback
}

export default function HolidaysPage() {
  const auth = useAuth()
  const isAdmin = auth.status === "authenticated" && auth.user?.role === "admin"

  // Filter states
  const [selectedYear, setSelectedYear] = React.useState<string>(String(new Date().getFullYear()))
  const [searchTerm, setSearchTerm] = React.useState("")
  const [debouncedSearchTerm, setDebouncedSearchTerm] = React.useState("")

  // Debounce search
  React.useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearchTerm(searchTerm), 400)
    return () => clearTimeout(timer)
  }, [searchTerm])

  // Table states
  const [pagination, setPagination] = React.useState<PaginationState>({
    pageIndex: 0,
    pageSize: 10,
  })
  const [sorting, setSorting] = React.useState<SortingState>([])
  const [rowSelection, setRowSelection] = React.useState<Record<string, boolean>>({})

  const selectedIds = React.useMemo(() => {
    return Object.keys(rowSelection).filter((key) => rowSelection[key])
  }, [rowSelection])

  // Reset page index and selection on filter changes
  React.useEffect(() => {
    setPagination((prev) => ({ ...prev, pageIndex: 0 }))
    setRowSelection({})
  }, [selectedYear, debouncedSearchTerm])

  // Modal / Form States
  const [isModalOpen, setIsModalOpen] = React.useState(false)
  const [editHolidayId, setEditHolidayId] = React.useState<string | null>(null)

  // Delete Modal States
  const [holidayToDelete, setHolidayToDelete] = React.useState<Holiday | null>(null)
  const [isBulkDeleteOpen, setIsBulkDeleteOpen] = React.useState(false)

  const {
    register,
    handleSubmit,
    reset,
    control,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<HolidayFormInput>({
    resolver: zodResolver(holidayFormSchema),
    defaultValues: {
      mode: "single",
      name: "",
      holidayDate: new Date().toISOString().split("T")[0],
      startDate: new Date().toISOString().split("T")[0],
      endDate: new Date().toISOString().split("T")[0],
    },
  })

  const currentMode = watch("mode")
  const watchStartDate = watch("startDate")
  const watchEndDate = watch("endDate")

  const countDays = React.useMemo(() => {
    if (currentMode !== "range" || !watchStartDate || !watchEndDate || watchStartDate > watchEndDate) {
      return 0
    }
    const [sy, sm, sd] = watchStartDate.split("-").map(Number)
    const [ey, em, ed] = watchEndDate.split("-").map(Number)
    const s = new Date(Date.UTC(sy, sm - 1, sd))
    const e = new Date(Date.UTC(ey, em - 1, ed))
    const diffTime = Math.abs(e.getTime() - s.getTime())
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1
  }, [currentMode, watchStartDate, watchEndDate])

  // --- React Query Hooks ---
  const holidaysParams = React.useMemo(() => ({
    year: selectedYear === "all" ? null : Number(selectedYear),
    search: debouncedSearchTerm || null,
    sortBy: sorting[0]?.id as any || null,
    sortOrder: sorting[0] ? (sorting[0].desc ? "desc" : "asc") as "asc" | "desc" : null,
    limit: pagination.pageSize,
    offset: pagination.pageIndex * pagination.pageSize,
  }), [selectedYear, debouncedSearchTerm, sorting, pagination])

  const { data: holidaysData, isLoading, isFetching, error: holidaysError } = useHolidays(holidaysParams)
  const holidays = React.useMemo(() => holidaysData?.holidays ?? [], [holidaysData])
  const totalCount = holidaysData?.total ?? 0

  const createHolidayMutation = useCreateHoliday()
  const updateHolidayMutation = useUpdateHoliday()
  const deleteHolidayMutation = useDeleteHoliday()
  const bulkDeleteHolidaysMutation = useBulkDeleteHolidays()
  const isDeleting = deleteHolidayMutation.isPending
  const isBulkDeleting = bulkDeleteHolidaysMutation.isPending

  // --- Error Toast Effects ---
  React.useEffect(() => {
    if (holidaysError) {
      console.error("Failed to load holidays:", holidaysError)
      toast.error("Failed to load holidays list")
    }
  }, [holidaysError])

  const handleOpenAdd = () => {
    setEditHolidayId(null)
    const today = new Date().toISOString().split("T")[0]
    reset({
      mode: "single",
      name: "",
      holidayDate: today,
      startDate: today,
      endDate: today,
    })
    setIsModalOpen(true)
  }

  const handleOpenEdit = (holiday: Holiday) => {
    setEditHolidayId(holiday.id)
    const dateStr = holiday.holidayDate ? holiday.holidayDate.split("T")[0] : ""
    reset({
      mode: "single",
      name: holiday.name,
      holidayDate: dateStr,
      startDate: dateStr,
      endDate: dateStr,
    })
    setIsModalOpen(true)
  }

  const onFormSubmit = async (data: HolidayFormInput) => {
    try {
      if (editHolidayId) {
        const payload = {
          name: data.name,
          holidayDate: data.holidayDate || data.startDate || "",
        }
        await updateHolidayMutation.mutateAsync({ id: editHolidayId, payload })
        toast.success("Holiday updated successfully!")
      } else {
        const payload =
          data.mode === "range"
            ? {
                name: data.name,
                startDate: data.startDate,
                endDate: data.endDate,
              }
            : {
                name: data.name,
                holidayDate: data.holidayDate,
              }
        await createHolidayMutation.mutateAsync(payload)
        toast.success(
          data.mode === "range" && countDays > 1
            ? `${countDays} holidays added successfully!`
            : "Holiday added successfully!"
        )
      }
      setIsModalOpen(false)
    } catch (error) {
      console.error(error)
      toast.error(getErrorMessage(error, "Failed to save holiday details"))
    }
  }

  const handleConfirmDelete = async () => {
    if (!holidayToDelete) return
    try {
      await deleteHolidayMutation.mutateAsync(holidayToDelete.id)
      toast.success("Holiday deleted successfully!")
      setHolidayToDelete(null)
    } catch (error) {
      console.error(error)
      toast.error(getErrorMessage(error, "Failed to delete holiday"))
    }
  }

  const handleConfirmBulkDelete = async () => {
    if (selectedIds.length === 0) return
    try {
      await bulkDeleteHolidaysMutation.mutateAsync(selectedIds)
      toast.success(
        `Successfully deleted ${selectedIds.length} holiday${selectedIds.length === 1 ? "" : "s"}!`
      )
      setRowSelection({})
      setIsBulkDeleteOpen(false)
    } catch (error) {
      console.error(error)
      toast.error(getErrorMessage(error, "Failed to delete holidays"))
    }
  }

  return (
    <div className="flex flex-1 flex-col min-w-0 w-full overflow-hidden">
      {/* Header section */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 px-4 lg:px-6 py-4 md:py-6">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <h2 className="text-2xl font-bold tracking-tight text-foreground">Holidays</h2>
          </div>
          <p className="text-sm text-muted-foreground">
            View and manage company calendar holidays and public events.
          </p>
        </div>
        {isAdmin && (
          <div className="flex items-center gap-2">
            <Button onClick={handleOpenAdd} className="w-full md:w-auto">
              <IconPlus className="size-4 mr-1" />
              <span>Add Holiday</span>
            </Button>
          </div>
        )}
      </div>

      {/* Filters Bar */}
      <div className="flex flex-col gap-4 min-w-0 w-full">
        <div className="flex flex-col md:flex-row md:flex-wrap md:items-center gap-4 px-4 lg:px-6">
          {/* Year Filter */}
          <div className="w-full md:w-32">
            <Select value={selectedYear} onValueChange={setSelectedYear}>
              <SelectTrigger id="year-filter" size="sm">
                <SelectValue placeholder="Year" />
              </SelectTrigger>
              <SelectContent side="bottom">
                <SelectItem value="all">All Years</SelectItem>
                {Array.from({ length: 6 }, (_, i) => new Date().getFullYear() - i).map((yr) => (
                  <SelectItem key={yr} value={String(yr)}>
                    {yr}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Search Input */}
          <div className="relative w-full md:w-64 md:ml-auto">
            <IconSearch className="absolute left-2.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
            <Input
              placeholder="Search holidays..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-8 h-9"
            />
          </div>
        </div>

        {/* Main content table area */}
        <div className="flex-1 pb-6 min-w-0 w-full overflow-hidden">
          {isLoading ? (
            <div className="flex h-32 items-center justify-center text-muted-foreground gap-2">
              <span className="animate-pulse">Loading holidays calendar...</span>
            </div>
          ) : (
            <div className={isFetching ? "opacity-60 pointer-events-none transition-opacity duration-200" : "transition-opacity duration-200"}>
              <HolidayTable
                data={holidays}
                totalCount={totalCount}
                pagination={pagination}
                onPaginationChange={setPagination}
                sorting={sorting}
                onSortingChange={setSorting}
                isAdmin={isAdmin}
                onEdit={handleOpenEdit}
                onDelete={setHolidayToDelete}
                rowSelection={rowSelection}
                onRowSelectionChange={setRowSelection}
              />
            </div>
          )}
        </div>
      </div>

      {/* Add / Edit Holiday Dialog */}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="sm:max-w-md">
          <form onSubmit={handleSubmit(onFormSubmit)} noValidate>
            <DialogHeader>
              <DialogTitle>{editHolidayId ? "Edit Holiday" : "Add Holiday"}</DialogTitle>
              <DialogDescription>
                {editHolidayId
                  ? "Update the holiday title or scheduled calendar date below."
                  : "Create single-day or multiple-day holidays for the company calendar."}
              </DialogDescription>
            </DialogHeader>

            {!editHolidayId && (
              <div className="pt-3">
                <Tabs
                  value={currentMode}
                  onValueChange={(val) => {
                    setValue("mode", val as "single" | "range", { shouldValidate: true })
                  }}
                  className="w-full"
                >
                  <TabsList className="grid w-full grid-cols-2">
                    <TabsTrigger value="single">Single Day</TabsTrigger>
                    <TabsTrigger value="range">Date Range</TabsTrigger>
                  </TabsList>
                </Tabs>
              </div>
            )}

            <FieldGroup className="py-4">
              <FieldSet>
                <Field>
                  <FieldLabel htmlFor="holiday-name">Holiday Title</FieldLabel>
                  <Input
                    id="holiday-name"
                    placeholder="e.g. Diwali Break / New Year"
                    {...register("name")}
                  />
                  {errors.name && <FieldError>{errors.name.message}</FieldError>}
                </Field>

                {currentMode === "single" || editHolidayId ? (
                  <Controller
                    control={control}
                    name="holidayDate"
                    render={({ field }) => (
                      <DatePicker
                        id="holiday-date"
                        label="Holiday Date"
                        placeholder="Select holiday date"
                        value={field.value}
                        onChange={(_date, dateStr) => field.onChange(dateStr)}
                        error={errors.holidayDate?.message}
                        required
                      />
                    )}
                  />
                ) : (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <Controller
                        control={control}
                        name="startDate"
                        render={({ field }) => (
                          <DatePicker
                            id="holiday-start-date"
                            label="Start Date"
                            placeholder="Select start date"
                            value={field.value}
                            onChange={(_date, dateStr) => {
                              field.onChange(dateStr)
                              if (watchEndDate && dateStr > watchEndDate) {
                                setValue("endDate", dateStr, { shouldValidate: true })
                              }
                            }}
                            error={errors.startDate?.message}
                            required
                          />
                        )}
                      />
                      <Controller
                        control={control}
                        name="endDate"
                        render={({ field }) => (
                          <DatePicker
                            id="holiday-end-date"
                            label="End Date"
                            placeholder="Select end date"
                            value={field.value}
                            onChange={(_date, dateStr) => field.onChange(dateStr)}
                            minDate={watchStartDate ? new Date(watchStartDate) : undefined}
                            error={errors.endDate?.message}
                            required
                          />
                        )}
                      />
                    </div>

                    {countDays > 0 && (
                      <p className="text-xs text-muted-foreground bg-muted/50 rounded-md px-3 py-2 border border-border/50">
                        This will create <strong>{countDays}</strong> holiday entries ({watchStartDate} to {watchEndDate}).
                      </p>
                    )}
                  </div>
                )}
              </FieldSet>
            </FieldGroup>

            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={() => setIsModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting
                  ? "Saving..."
                  : editHolidayId
                  ? "Save Changes"
                  : currentMode === "range" && countDays > 1
                  ? `Add ${countDays} Holidays`
                  : "Add Holiday"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Single Delete Confirmation Dialog */}
      <Dialog open={!!holidayToDelete} onOpenChange={(open) => !open && setHolidayToDelete(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete Holiday</DialogTitle>
            <DialogDescription>
              Are you sure you want to remove <strong>{holidayToDelete?.name}</strong> from the holiday list? This action will immediately remove the holiday from employee schedules and calendar displays. This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setHolidayToDelete(null)}
              disabled={isDeleting}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleConfirmDelete}
              disabled={isDeleting}
            >
              {isDeleting ? "Deleting..." : "Delete Holiday"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Floating Bulk Action Bar */}
      <BulkActionBar
        show={isAdmin && selectedIds.length > 0}
        selectedCount={selectedIds.length}
        entityName="holiday"
      >
        <Button
          size="sm"
          variant="destructive"
          onClick={() => setIsBulkDeleteOpen(true)}
          disabled={isBulkDeleting}
          className="h-8 rounded-full"
        >
          Delete Selected
        </Button>
      </BulkActionBar>

      {/* Bulk Delete Confirmation Dialog */}
      <Dialog open={isBulkDeleteOpen} onOpenChange={(open) => !open && setIsBulkDeleteOpen(false)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Bulk Delete Holidays</DialogTitle>
            <DialogDescription>
              Are you sure you want to permanently delete all <strong>{selectedIds.length}</strong> selected holiday{selectedIds.length === 1 ? "" : "s"}? This action will remove the holidays from employee schedules and calendar displays. This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsBulkDeleteOpen(false)}
              disabled={isBulkDeleting}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleConfirmBulkDelete}
              disabled={isBulkDeleting}
            >
              {isBulkDeleting ? "Deleting..." : "Delete Holidays"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

