import * as React from "react"
import { IconPlus } from "@tabler/icons-react"
import { toast } from "sonner"
import axios from "axios"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { useAuth } from "@/hooks/use-auth"
import { TaskTable } from "@/components/task-table"
import { TaskFormDrawer } from "@/components/task-form-drawer"
import { type PaginationState, type SortingState } from "@tanstack/react-table"
import {
  type ProjectTask,
} from "@/lib/tasks"
import {
  useProjectTasks,
  useDeleteTask,
  useUpdateTaskStatus,
} from "@/features/tasks/hooks/use-tasks"
import type { ProjectMemberDetail } from "@/lib/projects"

const getErrorMessage = (error: unknown, fallback: string): string => {
  if (axios.isAxiosError(error) && error.response?.data?.error?.message) {
    return error.response.data.error.message
  }
  if (error instanceof Error) {
    return error.message
  }
  return fallback
}

interface ProjectTasksTabProps {
  projectId: string
  members: ProjectMemberDetail[]
}

export function ProjectTasksTab({ projectId, members }: ProjectTasksTabProps) {
  const auth = useAuth()
  const isAdmin = auth.status === "authenticated" && auth.user?.role === "admin"

  // Drawer States
  const [isDrawerOpen, setIsDrawerOpen] = React.useState(false)
  const [activeTaskId, setActiveTaskId] = React.useState<string | null>(null)

  // Table states
  const [pagination, setPagination] = React.useState<PaginationState>({
    pageIndex: 0,
    pageSize: 10,
  })
  const [sorting, setSorting] = React.useState<SortingState>([])
  const [taskToDelete, setTaskToDelete] = React.useState<string | null>(null)

  // --- React Query Hooks ---
  const { data: tasksData, isLoading: isTasksLoading, error: tasksError } = useProjectTasks(projectId, {
    limit: pagination.pageSize,
    offset: pagination.pageIndex * pagination.pageSize,
  })
  const tasks = React.useMemo(() => tasksData?.tasks ?? [], [tasksData])
  const totalCount = tasksData?.total ?? 0
  const isLoading = isTasksLoading

  const deleteTaskMutation = useDeleteTask()
  const isDeleting = deleteTaskMutation.isPending

  const updateTaskStatusMutation = useUpdateTaskStatus()

  // --- Error Toast Effects ---
  React.useEffect(() => {
    if (tasksError) {
      console.error("Failed to load tasks:", tasksError)
      toast.error("Failed to load tasks")
    }
  }, [tasksError])

  // Handlers
  const handleOpenCreate = () => {
    setActiveTaskId(null)
    setIsDrawerOpen(true)
  }

  const handleOpenEdit = (taskId: string) => {
    setActiveTaskId(taskId)
    setIsDrawerOpen(true)
  }

  const handleConfirmDelete = async () => {
    if (!taskToDelete) return
    try {
      await deleteTaskMutation.mutateAsync(taskToDelete)
      toast.success("Task deleted successfully!")
      setTaskToDelete(null)
    } catch (error) {
      console.error(error)
      toast.error(getErrorMessage(error, "Failed to delete task"))
    }
  }

  const handleStatusChange = async (
    taskId: string,
    newStatus: ProjectTask["status"]
  ) => {
    try {
      await updateTaskStatusMutation.mutateAsync({ id: taskId, status: newStatus })
      toast.success("Task status updated!")
    } catch (error) {
      console.error(error)
      toast.error(getErrorMessage(error, "Failed to update task status"))
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div className="flex flex-col gap-0.5">
          <h3 className="text-lg font-semibold text-foreground">
            Project Deliverables & Tasks
          </h3>
          <p className="text-xs text-muted-foreground">
            Manage work items, timeline expectations, and member assignments.
          </p>
        </div>
        <Button size="sm" onClick={handleOpenCreate}>
          <IconPlus className="size-4 mr-1" />
          <span>Add Task</span>
        </Button>
      </div>

      <div className="mt-2">
        {isLoading ? (
          <div className="flex h-32 items-center justify-center text-muted-foreground gap-2">
            <span className="animate-pulse">Loading tasks...</span>
          </div>
        ) : (
          <TaskTable
            data={tasks}
            totalCount={totalCount}
            pagination={pagination}
            onPaginationChange={setPagination}
            sorting={sorting}
            onSortingChange={setSorting}
            isAdmin={isAdmin}
            onEdit={(task) => handleOpenEdit(task.id)}
            onDelete={(task) => setTaskToDelete(task.id)}
            onStatusChange={handleStatusChange}
          />
        )}
      </div>

      {/* Task Creation / Edit Drawer */}
      <TaskFormDrawer
        open={isDrawerOpen}
        onOpenChange={setIsDrawerOpen}
        projectId={projectId}
        taskId={activeTaskId}
        members={members}
        onSuccess={() => {}}
      />

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={!!taskToDelete}
        onOpenChange={(open) => !open && setTaskToDelete(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete Task</DialogTitle>
            <DialogDescription>
              Are you sure you want to permanently delete this task? This action
              cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setTaskToDelete(null)}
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
              {isDeleting ? "Deleting..." : "Delete Task"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
