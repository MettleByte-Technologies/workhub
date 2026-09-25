import * as React from "react"
import { useForm, Controller, useWatch } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { IconLoader } from "@tabler/icons-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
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
  FieldDescription,
} from "@/components/ui/field"
import { salaryComponentSchema } from "@/features/finance/finance.schema"
import { type SalaryComponent } from "@/lib/finance"

const MONTHS = [
  { value: 1, label: "January" },
  { value: 2, label: "February" },
  { value: 3, label: "March" },
  { value: 4, label: "April" },
  { value: 5, label: "May" },
  { value: 6, label: "June" },
  { value: 7, label: "July" },
  { value: 8, label: "August" },
  { value: 9, label: "September" },
  { value: 10, label: "October" },
  { value: 11, label: "November" },
  { value: 12, label: "December" },
]

export type SalaryComponentFormData = z.input<typeof salaryComponentSchema>

interface SalaryComponentDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  mode: "add" | "edit"
  initialData?: SalaryComponent | null
  onSubmit: (data: SalaryComponentFormData) => Promise<void>
}

export function SalaryComponentDialog({
  open,
  onOpenChange,
  mode,
  initialData,
  onSubmit,
}: SalaryComponentDialogProps) {
  const isEdit = mode === "edit"

  const form = useForm<SalaryComponentFormData>({
    resolver: zodResolver(salaryComponentSchema),
    defaultValues: {
      name: "",
      category: "addition",
      schedule: "every_month",
      releaseMonth: null,
      isInformational: false,
      isBasic: false,
      isActive: true,
    },
  })

  const {
    register,
    handleSubmit,
    control,
    reset,
    setValue,
    formState: { errors, isSubmitting },
  } = form

  // useWatch scoped to this dialog so it does not trigger parent page re-renders
  const schedule = useWatch({ control, name: "schedule" })

  React.useEffect(() => {
    if (open) {
      if (isEdit && initialData) {
        reset({
          name: initialData.name,
          category: initialData.category,
          schedule: initialData.schedule,
          releaseMonth: initialData.releaseMonth,
          isInformational: initialData.isInformational,
          isBasic: initialData.isBasic,
          isActive: initialData.isActive,
        })
      } else {
        reset({
          name: "",
          category: "addition",
          schedule: "every_month",
          releaseMonth: null,
          isInformational: false,
          isBasic: false,
          isActive: true,
        })
      }
    }
  }, [open, isEdit, initialData, reset])

  const onFormSubmit = async (values: SalaryComponentFormData) => {
    await onSubmit(values)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={handleSubmit(onFormSubmit)} noValidate>
          <DialogHeader>
            <DialogTitle>
              {isEdit ? "Edit Salary Component" : "Add Salary Component"}
            </DialogTitle>
            <DialogDescription>
              {isEdit
                ? "Modify details of the company salary component."
                : "Create a new company salary calculation component."}
            </DialogDescription>
          </DialogHeader>

          <div className="-mx-4 no-scrollbar max-h-[calc(100dvh-12rem)] overflow-y-auto px-4">
            <FieldGroup className="py-4">
              <FieldSet>
                {/* Component Name */}
                <Field data-invalid={!!errors.name}>
                  <FieldLabel htmlFor="comp-name">Component Name</FieldLabel>
                  <Input
                    id="comp-name"
                    required
                    placeholder="e.g. HRA, Professional Tax"
                    aria-invalid={!!errors.name}
                    {...register("name")}
                  />
                  {errors.name && (
                    <FieldError>{String(errors.name.message)}</FieldError>
                  )}
                </Field>

                {/* Category */}
                <Field data-invalid={!!errors.category}>
                  <FieldLabel htmlFor="comp-category">Category</FieldLabel>
                  <Controller
                    name="category"
                    control={control}
                    render={({ field }) => (
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger id="comp-category" aria-invalid={!!errors.category}>
                          <SelectValue placeholder="Select Category" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectGroup>
                            <SelectItem value="addition">Addition (Earning)</SelectItem>
                            <SelectItem value="deduction">Deduction</SelectItem>
                          </SelectGroup>
                        </SelectContent>
                      </Select>
                    )}
                  />
                  {errors.category && (
                    <FieldError>{String(errors.category.message)}</FieldError>
                  )}
                </Field>

                {/* Schedule */}
                <Field data-invalid={!!errors.schedule}>
                  <FieldLabel htmlFor="comp-schedule">Schedule</FieldLabel>
                  <Controller
                    name="schedule"
                    control={control}
                    render={({ field }) => (
                      <Select
                        value={field.value}
                        onValueChange={(val) => {
                          field.onChange(val)
                          if (val === "every_month") {
                            setValue("releaseMonth", null)
                          }
                        }}
                      >
                        <SelectTrigger id="comp-schedule" aria-invalid={!!errors.schedule}>
                          <SelectValue placeholder="Select Schedule" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectGroup>
                            <SelectItem value="every_month">Every Month</SelectItem>
                            <SelectItem value="annual">Annual (One-time)</SelectItem>
                          </SelectGroup>
                        </SelectContent>
                      </Select>
                    )}
                  />
                  {errors.schedule && (
                    <FieldError>{String(errors.schedule.message)}</FieldError>
                  )}
                </Field>

                {/* Release Month (Conditional on Annual) */}
                {schedule === "annual" && (
                  <Field data-invalid={!!errors.releaseMonth}>
                    <FieldLabel htmlFor="comp-release-month">Release Month</FieldLabel>
                    <Controller
                      name="releaseMonth"
                      control={control}
                      render={({ field }) => (
                        <Select
                          value={field.value ? String(field.value) : ""}
                          onValueChange={(val) => field.onChange(val ? Number(val) : null)}
                        >
                          <SelectTrigger id="comp-release-month" aria-invalid={!!errors.releaseMonth}>
                            <SelectValue placeholder="Select Month" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectGroup>
                              {MONTHS.map((m) => (
                                <SelectItem key={m.value} value={String(m.value)}>
                                  {m.label}
                                </SelectItem>
                              ))}
                            </SelectGroup>
                          </SelectContent>
                        </Select>
                      )}
                    />
                    {errors.releaseMonth && (
                      <FieldError>{String(errors.releaseMonth.message)}</FieldError>
                    )}
                  </Field>
                )}

                {/* Informational Checkbox */}
                <Field orientation="horizontal" className="items-center justify-between">
                  <div className="flex flex-col gap-0.5">
                    <FieldLabel htmlFor="comp-informational">Informational Component</FieldLabel>
                    <FieldDescription>
                      Used for tracking payouts/deductions that don't affect net pay.
                    </FieldDescription>
                  </div>
                  <Controller
                    name="isInformational"
                    control={control}
                    render={({ field }) => (
                      <Checkbox
                        id="comp-informational"
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    )}
                  />
                </Field>

                {/* Basic Salary Checkbox */}
                <Field
                  orientation="horizontal"
                  className="items-center justify-between"
                  data-invalid={!!errors.isBasic}
                >
                  <div className="flex flex-col gap-0.5">
                    <FieldLabel htmlFor="comp-basic">Basic Salary Component</FieldLabel>
                    <FieldDescription>
                      Mark this component as the employee's Basic Salary.
                    </FieldDescription>
                  </div>
                  <Controller
                    name="isBasic"
                    control={control}
                    render={({ field }) => (
                      <Checkbox
                        id="comp-basic"
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    )}
                  />
                </Field>
                {errors.isBasic && (
                  <FieldError>{String(errors.isBasic.message)}</FieldError>
                )}

                {/* Status Toggle (Edit Mode Only) */}
                {isEdit && (
                  <Field data-invalid={!!errors.isActive}>
                    <FieldLabel htmlFor="comp-status">Status</FieldLabel>
                    <Controller
                      name="isActive"
                      control={control}
                      render={({ field }) => (
                        <Select
                          value={field.value ? "true" : "false"}
                          onValueChange={(val) => field.onChange(val === "true")}
                        >
                          <SelectTrigger id="comp-status" aria-invalid={!!errors.isActive}>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectGroup>
                              <SelectItem value="true">Active</SelectItem>
                              <SelectItem value="false">Inactive</SelectItem>
                            </SelectGroup>
                          </SelectContent>
                        </Select>
                      )}
                    />
                    {errors.isActive && (
                      <FieldError>{String(errors.isActive.message)}</FieldError>
                    )}
                  </Field>
                )}
              </FieldSet>
            </FieldGroup>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <IconLoader data-icon="inline-start" className="animate-spin" />
                  {isEdit ? "Saving..." : "Adding..."}
                </>
              ) : isEdit ? (
                "Save Changes"
              ) : (
                "Add Component"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
