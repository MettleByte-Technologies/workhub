import * as React from "react"
import { useForm, Controller } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { toast } from "sonner"
import axios from "axios"
import { IconPlus, IconBeach } from "@tabler/icons-react"
import { DatePicker } from "@/components/date-picker"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Field,
  FieldGroup,
  FieldLabel,
  FieldError,
  FieldSet,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { useAuth } from "@/hooks/use-auth"
import {
  getHolidays,
  createHoliday,
  updateHoliday,
  deleteHoliday,
  type Holiday,
} from "@/lib/holidays"
import { holidayFormSchema, type HolidayFormInput } from "@/features/holidays/holidays.schema"
import { HolidayTable } from "@/components/holiday-table"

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
  const [holidays, setHolidays] = React.useState<Holiday[]>([])
  const [isLoading, setIsLoading] = React.useState(true)

  const auth = useAuth()
  const isAdmin = auth.status === "authenticated" && auth.user.role === "admin"

  // Modal / Form States
  const [isModalOpen, setIsModalOpen] = React.useState(false)
  const [editHolidayId, setEditHolidayId] = React.useState<string | null>(null)

  // Delete Modal States
  const [holidayToDelete, setHolidayToDelete] = React.useState<Holiday | null>(null)
  const [isDeleting, setIsDeleting] = React.useState(false)

  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { errors, isSubmitting },
  } = useForm<HolidayFormInput>({
    resolver: zodResolver(holidayFormSchema),
    defaultValues: {
      name: "",
      holidayDate: new Date().toISOString().split("T")[0],
    },
  })

  const fetchHolidays = React.useCallback(async () => {
    setIsLoading(true)
    try {
      const data = await getHolidays()
      setHolidays(data)
    } catch (error) {
      console.error(error)
      toast.error(getErrorMessage(error, "Failed to load holidays list"))
    } finally {
      setIsLoading(false)
    }
  }, [])

  React.useEffect(() => {
    fetchHolidays()
  }, [fetchHolidays])

  const handleOpenAdd = () => {
    setEditHolidayId(null)
    reset({
      name: "",
      holidayDate: new Date().toISOString().split("T")[0],
    })
    setIsModalOpen(true)
  }

  const handleOpenEdit = (holiday: Holiday) => {
    setEditHolidayId(holiday.id)
    reset({
      name: holiday.name,
      holidayDate: holiday.holidayDate ? holiday.holidayDate.split("T")[0] : "",
    })
    setIsModalOpen(true)
  }

  const onFormSubmit = async (data: HolidayFormInput) => {
    try {
      if (editHolidayId) {
        await updateHoliday(editHolidayId, data)
        toast.success("Holiday updated successfully!")
      } else {
        await createHoliday(data)
        toast.success("Holiday added successfully!")
      }
      setIsModalOpen(false)
      fetchHolidays()
    } catch (error) {
      console.error(error)
      toast.error(getErrorMessage(error, "Failed to save holiday details"))
    }
  }

  const handleConfirmDelete = async () => {
    if (!holidayToDelete) return
    setIsDeleting(true)
    try {
      await deleteHoliday(holidayToDelete.id)
      toast.success("Holiday deleted successfully!")
      setHolidayToDelete(null)
      fetchHolidays()
    } catch (error) {
      console.error(error)
      toast.error(getErrorMessage(error, "Failed to delete holiday"))
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <div className="flex flex-1 flex-col">
      {/* Header section */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 px-4 lg:px-6 py-4 md:py-6">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <IconBeach className="size-6 text-primary" />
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

      {/* Main content table area */}
      <div className="flex-1 pb-6">
        {isLoading ? (
          <div className="flex h-32 items-center justify-center text-muted-foreground gap-2">
            <span className="animate-pulse">Loading holidays calendar...</span>
          </div>
        ) : (
          <HolidayTable
            data={holidays}
            isAdmin={isAdmin}
            onEdit={handleOpenEdit}
            onDelete={setHolidayToDelete}
          />
        )}
      </div>

      {/* Add / Edit Holiday Dialog */}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="sm:max-w-md">
          <form onSubmit={handleSubmit(onFormSubmit)} noValidate>
            <DialogHeader>
              <DialogTitle>{editHolidayId ? "Edit Holiday" : "Add Holiday"}</DialogTitle>
              <DialogDescription>
                {editHolidayId
                  ? "Update the holiday name or scheduled calendar date below."
                  : "Create a new company holiday in the system."}
              </DialogDescription>
            </DialogHeader>

            <FieldGroup className="py-4">
              <FieldSet>
                <Field>
                  <FieldLabel htmlFor="holiday-name">Holiday Name</FieldLabel>
                  <Input
                    id="holiday-name"
                    placeholder="e.g. Christmas Day"
                    {...register("name")}
                  />
                  {errors.name && <FieldError>{errors.name.message}</FieldError>}
                </Field>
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
              </FieldSet>
            </FieldGroup>

            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={() => setIsModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? "Saving..." : editHolidayId ? "Save Changes" : "Add Holiday"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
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
    </div>
  )
}
