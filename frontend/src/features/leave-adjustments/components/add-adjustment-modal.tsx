import * as React from "react"
import { useForm, Controller } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { toast } from "sonner"
import axios from "axios"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Combobox,
  ComboboxInput,
  ComboboxContent,
  ComboboxList,
  ComboboxItem,
  ComboboxEmpty,} from "@/components/ui/combobox"
import { MonthYearPicker } from "@/components/month-year-picker"
import {
  useCreateLeaveAdjustment,
  useUpdateLeaveAdjustment,
} from "../hooks/use-leave-adjustments"
import type { LeaveAdjustment } from "@/lib/leave-adjustments"

const addAdjustmentSchema = z.object({
  employeeId: z.string().min(1, "Please select an employee"),
  type: z.enum(["credit", "deduction"]),
  effectiveDate: z.string().min(1, "Please select month and year"),
  days: z.coerce.number().positive("Adjustment days must be greater than 0"),
  reason: z.string().max(1000, "Reason must be at most 1000 characters").optional().nullable(),
})

type AddAdjustmentFormValues = z.infer<typeof addAdjustmentSchema>

interface AddAdjustmentModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  employees: Array<{ id: string; firstName: string; lastName: string }>
  adjustment?: LeaveAdjustment | null
  currentYear?: number
  onSuccess?: () => void
}

const getErrorMessage = (error: unknown, fallback: string): string => {
  if (axios.isAxiosError(error) && error.response?.data?.error?.message) {
    return error.response.data.error.message
  }
  if (error instanceof Error) {
    return error.message
  }
  return fallback
}

export function AddAdjustmentModal({
  open,
  onOpenChange,
  employees,
  adjustment,
  currentYear = new Date().getFullYear(),
  onSuccess,
}: AddAdjustmentModalProps) {
  const createAdjustmentMutation = useCreateLeaveAdjustment()
  const updateAdjustmentMutation = useUpdateLeaveAdjustment()
  const modalContainerRef = React.useRef<HTMLDivElement | null>(null)

  const isEdit = Boolean(adjustment)

  const employeeOptions = React.useMemo(
    () =>
      employees.map((emp) => ({
        value: emp.id,
        label: `${emp.firstName} ${emp.lastName}`,
      })),
    [employees]
  )

  const {
    handleSubmit,
    control,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<AddAdjustmentFormValues>({
    resolver: zodResolver(addAdjustmentSchema) as any,
    defaultValues: {
      employeeId: "",
      type: "credit",
      effectiveDate: new Date().toISOString().split("T")[0],
      days: 1,
      reason: "",
    },
  })

  // Populate form with existing adjustment or empty default when opening
  React.useEffect(() => {
    if (open) {
      if (adjustment) {
        // Attempt to find employeeId if missing on adjustment object
        let empId = adjustment.employeeId || ""
        if (!empId && adjustment.employeeName) {
          const matched = employees.find(
            (e) => `${e.firstName} ${e.lastName}` === adjustment.employeeName
          )
          if (matched) empId = matched.id
        }

        const effectiveMonthStr = String(adjustment.fromMonth).padStart(2, "0")
        const dateString = `${currentYear}-${effectiveMonthStr}-01`

        reset({
          employeeId: empId,
          type: adjustment.adjustmentDays < 0 ? "deduction" : "credit",
          effectiveDate: dateString,
          days: Math.abs(adjustment.adjustmentDays),
          reason: adjustment.reason || "",
        })
      } else {
        reset({
          employeeId: "",
          type: "credit",
          effectiveDate: new Date().toISOString().split("T")[0],
          days: 1,
          reason: "",
        })
      }
    }
  }, [open, adjustment, currentYear, employees, reset])

  const onSubmit = async (values: AddAdjustmentFormValues) => {
    try {
      const date = new Date(values.effectiveDate)
      const year = date.getFullYear()
      const fromMonth = date.getMonth() + 1
      const signedDays =
        values.type === "deduction" ? -Math.abs(values.days) : Math.abs(values.days)

      if (isEdit && adjustment) {
        await updateAdjustmentMutation.mutateAsync({
          id: adjustment.adjustmentId,
          payload: {
            adjustmentDays: signedDays,
            reason: values.reason || null,
          },
        })
        toast.success("Leave adjustment updated successfully!")
      } else {
        await createAdjustmentMutation.mutateAsync({
          employeeId: values.employeeId,
          year,
          fromMonth,
          adjustmentDays: signedDays,
          reason: values.reason || null,
        })
        toast.success("Leave adjustment added successfully!")
      }

      onOpenChange(false)
      if (onSuccess) {
        onSuccess()
      }
    } catch (error) {
      console.error(error)
      toast.error(
        getErrorMessage(
          error,
          isEdit ? "Failed to update leave adjustment" : "Failed to add leave adjustment"
        )
      )
    }
  }

  const isPending =
    createAdjustmentMutation.isPending || updateAdjustmentMutation.isPending

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="sm:max-w-md"
        onPointerDownOutside={(e) => {
          const target = e.target as HTMLElement | null
          if (target?.closest?.('[data-slot="combobox-content"]')) {
            e.preventDefault()
          }
        }}
        onInteractOutside={(e) => {
          const target = e.target as HTMLElement | null
          if (target?.closest?.('[data-slot="combobox-content"]')) {
            e.preventDefault()
          }
        }}
      >
        <div ref={modalContainerRef}>
          <form onSubmit={handleSubmit(onSubmit)} noValidate>
            <DialogHeader>
              <DialogTitle>
                {isEdit ? "Edit Leave Adjustment" : "Add Leave Adjustment"}
              </DialogTitle>
              <DialogDescription>
                {isEdit
                  ? "Update the leave adjustment amount or reason."
                  : "Adjust leave balance for an employee with a credit or deduction."}
              </DialogDescription>
            </DialogHeader>

            <FieldGroup className="py-4">
              <FieldSet>
                {/* Employee Selection */}
                <Field>
                  <FieldLabel htmlFor="employee-select" className="after:content-['*'] after:ml-0.5 after:text-destructive">
                    Employee
                  </FieldLabel>
                  <Controller
                    control={control}
                    name="employeeId"
                    render={({ field }) => (
                      <Combobox
                        items={employeeOptions}
                        value={field.value}
                        onValueChange={(val) => field.onChange(val || "")}
                        itemToStringLabel={(item: any) => {
                          if (!item) return ""
                          if (typeof item === "object" && "label" in item) {
                            return item.label ?? ""
                          }
                          return (
                            employeeOptions.find((o) => o.value === item)?.label ??
                            String(item)
                          )
                        }}
                        disabled={isEdit}
                      >
                        <ComboboxInput
                          placeholder="Select an employee"
                          disabled={isEdit}
                        />
                        <ComboboxContent container={modalContainerRef}>
                          <ComboboxList>
                            {(item: { value: string; label: string }) => (
                              <ComboboxItem key={item.value} value={item.value}>
                                {item.label}
                              </ComboboxItem>
                            )}
                          </ComboboxList>
                          <ComboboxEmpty>No employees found.</ComboboxEmpty>
                        </ComboboxContent>
                      </Combobox>
                    )}
                  />
                  {errors.employeeId && <FieldError>{errors.employeeId.message}</FieldError>}
                </Field>

                {/* Adjustment Type & Adjustment Days (Grid) */}
                <div className="grid grid-cols-2 gap-3">
                  {/* Adjustment Type */}
                  <Field>
                    <FieldLabel htmlFor="adjustment-type" className="after:content-['*'] after:ml-0.5 after:text-destructive">
                      Adjustment Type
                    </FieldLabel>
                    <Controller
                      control={control}
                      name="type"
                      render={({ field }) => (
                        <Select value={field.value} onValueChange={field.onChange}>
                          <SelectTrigger id="adjustment-type" className="w-full">
                            <SelectValue placeholder="Select type" />
                          </SelectTrigger>
                          <SelectContent side="bottom">
                            <SelectItem value="credit">Credit (+)</SelectItem>
                            <SelectItem value="deduction">Deduction (-)</SelectItem>
                          </SelectContent>
                        </Select>
                      )}
                    />
                    {errors.type && <FieldError>{errors.type.message}</FieldError>}
                  </Field>

                  {/* Adjustment Days */}
                  <Field>
                    <FieldLabel htmlFor="adjustment-days" className="after:content-['*'] after:ml-0.5 after:text-destructive">
                      Adjustment Days
                    </FieldLabel>
                    <Controller
                      control={control}
                      name="days"
                      render={({ field }) => (
                        <Input
                          id="adjustment-days"
                          type="number"
                          step="0.5"
                          min="0.5"
                          placeholder="e.g. 1"
                          value={field.value ?? ""}
                          onChange={(e) => field.onChange(e.target.value)}
                          className={errors.days ? "border-destructive" : ""}
                        />
                      )}
                    />
                    {errors.days && <FieldError>{errors.days.message}</FieldError>}
                  </Field>
                </div>

                {/* Month & Year Picker */}
                <Field>
                  <Controller
                    control={control}
                    name="effectiveDate"
                    render={({ field }) => (
                      <MonthYearPicker
                        id="effective-month"
                        label="Effective Month & Year"
                        required
                        disabled={isEdit}
                        value={field.value}
                        onChange={(_date, dateStr) => field.onChange(dateStr)}
                        displayFormat="MMMM yyyy"
                        error={errors.effectiveDate?.message}
                      />
                    )}
                  />
                </Field>

                {/* Reason */}
                <Field>
                  <FieldLabel htmlFor="adjustment-reason">Reason</FieldLabel>
                  <Controller
                    control={control}
                    name="reason"
                    render={({ field }) => (
                      <Textarea
                        id="adjustment-reason"
                        placeholder="e.g. Carryover from 2025, Disciplinary action"
                        value={field.value ?? ""}
                        onChange={field.onChange}
                        rows={3}
                        className={errors.reason ? "border-destructive" : ""}
                      />
                    )}
                  />
                  {errors.reason && <FieldError>{errors.reason.message}</FieldError>}
                </Field>
              </FieldSet>
            </FieldGroup>

            <DialogFooter className="gap-2 sm:gap-0">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={isSubmitting || isPending}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting || isPending}
              >
                {isSubmitting || isPending
                  ? isEdit
                    ? "Saving..."
                    : "Adding..."
                  : isEdit
                  ? "Save Changes"
                  : "Add Adjustment"}
              </Button>
            </DialogFooter>
          </form>
        </div>
      </DialogContent>
    </Dialog>
  )
}
