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
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Field,
  FieldGroup,
  FieldLabel,
  FieldError,
  FieldSet,
} from "@/components/ui/field"
import {
  getTaskById,
  createTask,
  updateTask,
  updateTaskAssignees,
} from "@/lib/tasks"
import {
  getProjects,
  getProjectMembers,
} from "@/lib/projects"
import { taskFormSchema, type TaskFormInput } from "@/features/tasks/tasks.schema"

const getErrorMessage = (error: unknown, fallback: string): string => {
  if (axios.isAxiosError(error) && error.response?.data?.error?.message) {
    return error.response.data.error.message
  }
  if (error instanceof Error) {
    return error.message
  }
  return fallback
}

// Simplified member type so the drawer can be reused in different contexts
export interface TaskMember {
  employeeId: string
  firstName: string
  lastName: string
}

export interface TaskFormDrawerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  projectId?: string | null
  taskId?: string | null
  members?: TaskMember[]
  onSuccess?: () => void
}

export function TaskFormDrawer({
  open,
  onOpenChange,
  projectId = null,
  taskId = null,
  members = [],
  onSuccess,
}: TaskFormDrawerProps) {
  const isEditing = !!taskId
  const [isLoadingDetails, setIsLoadingDetails] = React.useState(false)
  const [localMembers, setLocalMembers] = React.useState<TaskMember[]>(members)
  const [projects, setProjects] = React.useState<any[]>([])
  const [selectedProjectId, setSelectedProjectId] = React.useState<string>("")

  const {
    register,
    handleSubmit,
    setValue,
    reset,
    control,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<TaskFormInput>({
    resolver: zodResolver(taskFormSchema),
    defaultValues: {
      name: "",
      description: "",
      priority: "medium",
      status: "todo",
      dueDate: "",
      assigneeIds: [],
    },
  })

  const watchedAssigneeIds = watch("assigneeIds") || []

  // Load projects list if in global creation mode (no projectId or taskId specified)
  React.useEffect(() => {
    if (open && !projectId && !taskId) {
      const loadProjects = async () => {
        try {
          const list = await getProjects()
          setProjects(list)
        } catch (error) {
          console.error("Failed to load projects list:", error)
        }
      }
      loadProjects()
    }
  }, [open, projectId, taskId])

  // Load project members when chosen project changes (in global creation mode)
  React.useEffect(() => {
    if (open && !projectId && !taskId && selectedProjectId) {
      const loadMembers = async () => {
        try {
          const list = await getProjectMembers(selectedProjectId)
          setLocalMembers(list)
        } catch (error) {
          console.error("Failed to load project members:", error)
        }
      }
      loadMembers()
    }
  }, [open, projectId, taskId, selectedProjectId])

  // Load task details when in edit mode
  React.useEffect(() => {
    if (!open) return

    if (taskId) {
      const loadTask = async () => {
        setIsLoadingDetails(true)
        try {
          const task = await getTaskById(taskId)
          // Fetch members for this task's project
          const list = await getProjectMembers(task.projectId)
          setLocalMembers(list)
          reset({
            name: task.name,
            description: task.description || "",
            priority: task.priority,
            status: task.status,
            dueDate: task.dueDate ? task.dueDate.split("T")[0] : "",
            assigneeIds: task.assignees.map((a) => a.employeeId),
          })
        } catch (error) {
          console.error(error)
          toast.error("Failed to load task details for editing")
          onOpenChange(false)
        } finally {
          setIsLoadingDetails(false)
        }
      }
      loadTask()
    } else {
      // Create mode defaults
      setSelectedProjectId("")
      setLocalMembers(members)
      reset({
        name: "",
        description: "",
        priority: "medium",
        status: "todo",
        dueDate: new Date().toISOString().split("T")[0],
        assigneeIds: [],
      })
    }
  }, [open, taskId, reset, onOpenChange, members])

  const onFormSubmit = async (data: TaskFormInput) => {
    try {
      if (isEditing) {
        // Update task details
        await updateTask(taskId!, {
          name: data.name,
          description: data.description || null,
          priority: data.priority,
          status: data.status || "todo",
          dueDate: data.dueDate || null,
        })

        // Update assignees separately
        await updateTaskAssignees(
          taskId!,
          data.assigneeIds && data.assigneeIds.length > 0 ? data.assigneeIds : []
        )

        toast.success("Task updated successfully!")
      } else {
        const finalProjectId = projectId || selectedProjectId
        if (!finalProjectId) {
          toast.error("Please select a project")
          return
        }

        await createTask({
          projectId: finalProjectId,
          name: data.name,
          description: data.description || null,
          priority: data.priority,
          dueDate: data.dueDate || null,
          assigneeIds:
            data.assigneeIds && data.assigneeIds.length > 0
              ? data.assigneeIds
              : null,
        })
        toast.success("Task created successfully!")
      }

      onOpenChange(false)
      onSuccess?.()
    } catch (error) {
      console.error(error)
      toast.error(getErrorMessage(error, "Failed to save task"))
    }
  }

  const handleToggleAssignee = (empId: string) => {
    const current = watchedAssigneeIds
    if (current.includes(empId)) {
      setValue("assigneeIds", current.filter((id) => id !== empId))
    } else {
      setValue("assigneeIds", [...current, empId])
    }
  }

  return (
    <FormDrawer
      open={open}
      onOpenChange={onOpenChange}
      title={isEditing ? "Edit Task" : "Create Task"}
      submitLabel={isEditing ? "Save Changes" : "Create Task"}
      onSubmit={handleSubmit(onFormSubmit)}
      isSubmitting={isSubmitting || isLoadingDetails}
    >
      {isLoadingDetails ? (
        <div className="flex h-48 items-center justify-center text-muted-foreground gap-2">
          <IconLoader className="size-5 animate-spin" />
          <span>Fetching task details...</span>
        </div>
      ) : (
        <FieldGroup>
          <FieldSet>
            {/* Project Select (only in create mode when projectId is not passed) */}
            {!projectId && !isEditing && (
              <Field>
                <FieldLabel htmlFor="project-select">
                  Project <span className="text-destructive">*</span>
                </FieldLabel>
                <Select
                  value={selectedProjectId}
                  onValueChange={setSelectedProjectId}
                >
                  <SelectTrigger id="project-select" className="h-9">
                    <SelectValue placeholder="Select a project" />
                  </SelectTrigger>
                  <SelectContent>
                    {projects.map((proj) => (
                      <SelectItem key={proj.id} value={proj.id}>
                        {proj.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            )}

            {/* Task Name */}
            <Field>
              <FieldLabel htmlFor="task-name">
                Task Name <span className="text-destructive">*</span>
              </FieldLabel>
              <Input
                id="task-name"
                placeholder="e.g. Implement login page"
                {...register("name")}
              />
              {errors.name && <FieldError>{errors.name.message}</FieldError>}
            </Field>

            {/* Description */}
            <Field>
              <FieldLabel htmlFor="task-description">Description</FieldLabel>
              <textarea
                id="task-description"
                rows={3}
                placeholder="Provide details about the task scope, requirements..."
                className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                {...register("description")}
              />
              {errors.description && (
                <FieldError>{errors.description.message}</FieldError>
              )}
            </Field>

            {/* Priority & Status */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field>
                <FieldLabel>Priority <span className="text-destructive">*</span></FieldLabel>
                <Controller
                  control={control}
                  name="priority"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger className="h-9">
                        <SelectValue placeholder="Select priority" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="low">Low</SelectItem>
                        <SelectItem value="medium">Medium</SelectItem>
                        <SelectItem value="high">High</SelectItem>
                        <SelectItem value="critical">Critical</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                />
                {errors.priority && (
                  <FieldError>{errors.priority.message}</FieldError>
                )}
              </Field>

              {isEditing && (
                <Field>
                  <FieldLabel>Status</FieldLabel>
                  <Controller
                    control={control}
                    name="status"
                    render={({ field }) => (
                      <Select
                        value={field.value || "todo"}
                        onValueChange={field.onChange}
                      >
                        <SelectTrigger className="h-9">
                          <SelectValue placeholder="Select status" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="todo">To Do</SelectItem>
                          <SelectItem value="in_progress">In Progress</SelectItem>
                          <SelectItem value="in_review">In Review</SelectItem>
                          <SelectItem value="done">Done</SelectItem>
                          <SelectItem value="cancelled">Cancelled</SelectItem>
                        </SelectContent>
                      </Select>
                    )}
                  />
                </Field>
              )}
            </div>

            {/* Due Date */}
            <Controller
              control={control}
              name="dueDate"
              render={({ field }) => (
                <DatePicker
                  id="task-due-date"
                  label="Due Date"
                  placeholder="Select due date"
                  value={field.value}
                  onChange={(_date, dateStr) => field.onChange(dateStr)}
                  error={errors.dueDate?.message}
                />
              )}
            />

            {/* Assign Members */}
            <Field>
              <FieldLabel>Assign Members</FieldLabel>
              <p className="text-xs text-muted-foreground -mt-1 mb-2">
                Select project members to assign to this task.
              </p>
              <div className="border rounded-lg p-3 max-h-56 overflow-y-auto bg-muted/10 flex flex-col gap-2 no-scrollbar">
                {localMembers.length === 0 ? (
                  <div className="text-xs text-muted-foreground py-2 text-center">
                    No members available for assignment.
                  </div>
                ) : (
                  localMembers.map((m) => {
                    const isChecked = watchedAssigneeIds.includes(m.employeeId)
                    return (
                      <div
                        key={m.employeeId}
                        className="flex items-center justify-between p-2 rounded-lg hover:bg-muted/30 transition-all duration-150"
                      >
                        <div className="flex items-center gap-3">
                          <Avatar size="sm" className="size-6">
                            <AvatarFallback className="text-[9px]">
                              {m.firstName.charAt(0)}
                              {m.lastName.charAt(0)}
                            </AvatarFallback>
                          </Avatar>
                          <span className="text-sm font-medium text-foreground">
                            {m.firstName} {m.lastName}
                          </span>
                        </div>
                        <Checkbox
                          checked={isChecked}
                          onCheckedChange={() => handleToggleAssignee(m.employeeId)}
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

