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
import {
  getProjectTasks,
  deleteTask,
  updateTaskStatus,
  type ProjectTask,
} from "@/lib/tasks"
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

  const [tasks, setTasks] = React.useState<ProjectTask[]>([])
  const [isLoading, setIsLoading] = React.useState(true)


  // Drawer States
  const [isDrawerOpen, setIsDrawerOpen] = React.useState(false)
  const [activeTaskId, setActiveTaskId] = React.useState<string | null>(null)

  // Delete Dialog States
  const [taskToDelete, setTaskToDelete] = React.useState<string | null>(null)
  const [isDeleting, setIsDeleting] = React.useState(false)

  // Fetch Tasks
  const fetchTasks = React.useCallback(async () => {
    setIsLoading(true)
    try {
      const data = await getProjectTasks(projectId)
      setTasks(data.tasks)
    } catch (error) {
      console.error(error)
      toast.error(getErrorMessage(error, "Failed to load tasks"))
    } finally {
      setIsLoading(false)
    }
  }, [projectId])

  React.useEffect(() => {
    fetchTasks()
  }, [fetchTasks])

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
    setIsDeleting(true)
    try {
      await deleteTask(taskToDelete)
      toast.success("Task deleted successfully!")
      setTaskToDelete(null)
      fetchTasks()
    } catch (error) {
      console.error(error)
      toast.error(getErrorMessage(error, "Failed to delete task"))
    } finally {
      setIsDeleting(false)
    }
  }

  const handleStatusChange = async (
    taskId: string,
    newStatus: ProjectTask["status"]
  ) => {
    try {
      await updateTaskStatus(taskId, newStatus)
      toast.success("Task status updated!")
      // Optimistically update the status locally to avoid loading flicker
      setTasks((prev) =>
        prev.map((t) => (t.id === taskId ? { ...t, status: newStatus } : t))
      )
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
        onSuccess={fetchTasks}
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
