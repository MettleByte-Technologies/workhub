import * as React from "react"
import { useForm, Controller } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { toast } from "sonner"
import axios from "axios"
import { IconLoader } from "@tabler/icons-react"

import { FormDrawer } from "@/components/form-drawer"
import { DatePicker } from "@/components/date-picker"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import {
  Avatar,
  AvatarFallback,
} from "@/components/ui/avatar"
import {
  Field,
  FieldGroup,
  FieldLabel,
  FieldError,
  FieldSet,
} from "@/components/ui/field"
import { type Project } from "@/lib/projects"
import { useEmployees } from "@/features/employees/hooks/use-employees"
import { useProjectDetails, useCreateProject, useUpdateProject } from "@/features/projects/hooks/use-projects"
import { projectFormSchema, type ProjectFormInput } from "@/features/projects/projects.schema"

const getErrorMessage = (error: unknown, fallback: string): string => {
  if (axios.isAxiosError(error) && error.response?.data?.error?.message) {
    return error.response.data.error.message
  }
  if (error instanceof Error) {
    return error.message
  }
  return fallback
}

const colorOptions = [
  { label: "Blue", hex: "#3B82F6" },
  { label: "Indigo", hex: "#6366F1" },
  { label: "Purple", hex: "#8B5CF6" },
  { label: "Pink", hex: "#EC4899" },
  { label: "Red", hex: "#EF4444" },
  { label: "Orange", hex: "#F97316" },
  { label: "Amber", hex: "#F59E0B" },
  { label: "Green", hex: "#10B981" },
  { label: "Teal", hex: "#14B8A6" },
  { label: "Slate", hex: "#64748B" },
]

export interface ProjectFormDrawerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  projectId?: string | null // null/undefined for create mode, project id string for edit mode
  onSuccess?: () => void
}

export function ProjectFormDrawer({
  open,
  onOpenChange,
  projectId = null,
  onSuccess,
}: ProjectFormDrawerProps) {
  const [projectStatus, setProjectStatus] = React.useState<Project["status"]>("planned")

  // --- React Query Hooks ---
  const { data: employeesData, error: employeesError } = useEmployees("active", { enabled: open })
  const employees = React.useMemo(() => employeesData ?? [], [employeesData])

  const { data: projectDetails, isLoading: isDetailsLoading, error: detailsError } = useProjectDetails(
    open && projectId ? projectId : null
  )
  const isLoadingDetails = !!projectId && isDetailsLoading

  const createProjectMutation = useCreateProject()
  const updateProjectMutation = useUpdateProject()

  const {
    register,
    handleSubmit,
    setValue,
    reset,
    control,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<ProjectFormInput>({
    resolver: zodResolver(projectFormSchema),
    defaultValues: {
      title: "",
      description: "",
      colorHex: "#3B82F6",
      startDate: "",
      endDate: "",
      memberIds: [],
    },
  })

  const watchedColor = watch("colorHex")
  const watchedMemberIds = watch("memberIds") || []

  // --- Fetch detailed project updates ---
  React.useEffect(() => {
    if (open && projectId && projectDetails) {
      setProjectStatus(projectDetails.status)
      reset({
        title: projectDetails.title,
        description: projectDetails.description || "",
        colorHex: projectDetails.colorHex || "#3B82F6",
        startDate: projectDetails.startDate ? projectDetails.startDate.split("T")[0] : "",
        endDate: projectDetails.endDate ? projectDetails.endDate.split("T")[0] : "",
        memberIds: projectDetails.members.map((m) => m.employeeId),
      })
    }
  }, [open, projectId, projectDetails, reset])

  // --- Reset to defaults in create mode when open changes ---
  React.useEffect(() => {
    if (open && !projectId) {
      setProjectStatus("planned")
      reset({
        title: "",
        description: "",
        colorHex: "#3B82F6",
        startDate: new Date().toISOString().split("T")[0],
        endDate: "",
        memberIds: [],
      })
    }
  }, [open, projectId, reset])

  // --- Error handling effects ---
  React.useEffect(() => {
    if (employeesError) {
      console.error("Failed to load employees list:", employeesError)
    }
  }, [employeesError])

  React.useEffect(() => {
    if (detailsError) {
      console.error("Failed to load project details for editing:", detailsError)
      toast.error("Failed to load project details for editing")
      onOpenChange(false)
    }
  }, [detailsError, onOpenChange])

  const onFormSubmit = async (data: ProjectFormInput) => {
    try {
      const payload = {
        title: data.title,
        description: data.description || null,
        colorHex: data.colorHex || "#3B82F6",
        startDate: data.startDate || null,
        endDate: data.endDate || null,
        memberIds: data.memberIds && data.memberIds.length > 0 ? data.memberIds : null,
      }

      if (projectId) {
        await updateProjectMutation.mutateAsync({
          id: projectId,
          payload: {
            ...payload,
            status: projectStatus,
          },
        })
        toast.success("Project updated successfully!")
      } else {
        await createProjectMutation.mutateAsync(payload)
        toast.success("Project created successfully!")
      }

      onOpenChange(false)
      if (onSuccess) {
        onSuccess()
      }
    } catch (error) {
      console.error(error)
      toast.error(getErrorMessage(error, "Failed to save project details"))
    }
  }

  const handleToggleMember = (empId: string) => {
    const current = watchedMemberIds
    if (current.includes(empId)) {
      setValue("memberIds", current.filter((id) => id !== empId))
    } else {
      setValue("memberIds", [...current, empId])
    }
  }

  return (
    <FormDrawer
      open={open}
      onOpenChange={onOpenChange}
      title={projectId ? "Edit Project" : "Create Project"}
      submitLabel={projectId ? "Save Changes" : "Create Project"}
      onSubmit={handleSubmit(onFormSubmit)}
      isSubmitting={isSubmitting || isLoadingDetails}
    >
      {isLoadingDetails ? (
        <div className="flex h-48 items-center justify-center text-muted-foreground gap-2">
          <IconLoader className="size-5 animate-spin" />
          <span>Fetching project details...</span>
        </div>
      ) : (
        <FieldGroup>
          <FieldSet>
            {/* Title */}
            <Field>
              <FieldLabel htmlFor="project-title">
                Project Title <span className="text-destructive">*</span>
              </FieldLabel>
              <Input
                id="project-title"
                placeholder="e.g. Website Overhaul"
                {...register("title")}
              />
              {errors.title && <FieldError>{errors.title.message}</FieldError>}
            </Field>

            {/* Description */}
            <Field>
              <FieldLabel htmlFor="project-description">Description</FieldLabel>
              <textarea
                id="project-description"
                rows={3}
                placeholder="Provide details about the project goals, scopes, deliverables..."
                className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                {...register("description")}
              />
              {errors.description && <FieldError>{errors.description.message}</FieldError>}
            </Field>

            {/* Theme Color Selector */}
            <Field>
              <FieldLabel>Theme</FieldLabel>
              <div className="flex flex-wrap gap-2 py-1">
                {colorOptions.map((opt) => (
                  <button
                    key={opt.hex}
                    type="button"
                    onClick={() => setValue("colorHex", opt.hex)}
                    className="size-7 rounded-full border border-foreground/15 relative hover:scale-105 active:scale-95 duration-100 transition-all shrink-0 cursor-pointer"
                    style={{ backgroundColor: opt.hex }}
                    title={opt.label}
                  >
                    {watchedColor === opt.hex && (
                      <div className="absolute inset-0 flex items-center justify-center text-white text-[10px] font-bold">
                        ✓
                      </div>
                    )}
                  </button>
                ))}
              </div>
              {errors.colorHex && <FieldError>{errors.colorHex.message}</FieldError>}
            </Field>

            {/* Timeline Dates */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Controller
                control={control}
                name="startDate"
                render={({ field }) => (
                  <DatePicker
                    id="start-date"
                    label="Start Date"
                    placeholder="Select start date"
                    value={field.value}
                    onChange={(_date, dateStr) => field.onChange(dateStr)}
                    error={errors.startDate?.message}
                  />
                )}
              />
              <Controller
                control={control}
                name="endDate"
                render={({ field }) => (
                  <DatePicker
                    id="end-date"
                    label="End Date"
                    placeholder="Select deadline date"
                    value={field.value}
                    onChange={(_date, dateStr) => field.onChange(dateStr)}
                    error={errors.endDate?.message}
                  />
                )}
              />
            </div>

            {/* Team Members List (Checkbox Area) */}
            <Field>
              <FieldLabel>Assign Initial Team Members</FieldLabel>
              <p className="text-xs text-muted-foreground -mt-1 mb-2">
                Grant initial group access to employees. Members can be added or removed later.
              </p>
              <div className="border rounded-lg p-3 max-h-56 overflow-y-auto bg-muted/10 flex flex-col gap-2 no-scrollbar">
                {employees.length === 0 ? (
                  <div className="text-xs text-muted-foreground py-2 text-center">
                    Loading active company employees...
                  </div>
                ) : (
                  employees.map((emp) => {
                    const isChecked = watchedMemberIds.includes(emp.id)
                    return (
                      <div
                        key={emp.id}
                        className="flex items-center justify-between p-2 rounded-lg hover:bg-muted/30 transition-all duration-150"
                      >
                        <div className="flex items-center gap-3">
                          <Avatar size="sm" className="size-6">
                            <AvatarFallback className="text-[9px]">
                              {emp.firstName.charAt(0)}{emp.lastName.charAt(0)}
                            </AvatarFallback>
                          </Avatar>
                          <div className="flex flex-col">
                            <span className="text-sm font-medium text-foreground">
                              {emp.firstName} {emp.lastName}
                            </span>
                            {emp.designation && (
                              <span className="text-[10px] text-muted-foreground">
                                {emp.designation}
                              </span>
                            )}
                          </div>
                        </div>
                        <Checkbox
                          checked={isChecked}
                          onCheckedChange={() => handleToggleMember(emp.id)}
                        />
                      </div>
                    )
                  })
                )}
              </div>
            </Field>
          </FieldSet>
        </FieldGroup>
      )}
    </FormDrawer>
  )
}
