import * as React from "react"
import {
  IconPlus,
  IconChevronDown,
} from "@tabler/icons-react"
import { toast } from "sonner"
import axios from "axios"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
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
import { BulkActionBar } from "@/components/bulk-action-bar"
import { type PaginationState, type SortingState, type RowSelectionState } from "@tanstack/react-table"
import {
  type ProjectTask,
} from "@/lib/tasks"
import {
  useProjectTasks,
  useDeleteTask,
  useUpdateTaskStatus,
  useBulkUpdateTaskStatus,
  useBulkDeleteTasks,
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
  const [activeTask, setActiveTask] = React.useState<ProjectTask | null>(null)

  // Table states
  const [pagination, setPagination] = React.useState<PaginationState>({
    pageIndex: 0,
    pageSize: 10,
  })
  const [sorting, setSorting] = React.useState<SortingState>([])
  const [rowSelection, setRowSelection] = React.useState<RowSelectionState>({})
  const selectedIds = React.useMemo(() => Object.keys(rowSelection), [rowSelection])
  const [taskToDelete, setTaskToDelete] = React.useState<string | null>(null)
  const [isBulkDeleteOpen, setIsBulkDeleteOpen] = React.useState(false)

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
  const bulkUpdateStatusMutation = useBulkUpdateTaskStatus()
  const bulkDeleteTasksMutation = useBulkDeleteTasks()
  const isBulkActionPending = bulkUpdateStatusMutation.isPending || bulkDeleteTasksMutation.isPending

  // Reset row selection when pagination or sorting changes
  React.useEffect(() => {
    setRowSelection({})
  }, [pagination.pageIndex, pagination.pageSize, sorting])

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
    setActiveTask(null)
    setIsDrawerOpen(true)
  }

  const handleOpenEdit = (task: ProjectTask) => {
    setActiveTaskId(task.id)
    setActiveTask(task)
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

  const handleBulkStatusChange = async (status: ProjectTask["status"]) => {
    if (selectedIds.length === 0) return
    try {
      await bulkUpdateStatusMutation.mutateAsync({ ids: selectedIds, status })
      toast.success(`Updated status for ${selectedIds.length} task${selectedIds.length === 1 ? "" : "s"}!`)
      setRowSelection({})
    } catch (error) {
      console.error(error)
      toast.error(getErrorMessage(error, "Failed to update task statuses"))
    }
  }

  const handleConfirmBulkDelete = async () => {
    if (selectedIds.length === 0) return
    try {
      await bulkDeleteTasksMutation.mutateAsync(selectedIds)
      toast.success(`${selectedIds.length} task${selectedIds.length === 1 ? "" : "s"} deleted successfully!`)
      setIsBulkDeleteOpen(false)
      setRowSelection({})
    } catch (error) {
      console.error(error)
      toast.error(getErrorMessage(error, "Failed to delete tasks"))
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
            rowSelection={rowSelection}
            onRowSelectionChange={setRowSelection}
            isAdmin={isAdmin}
            onEdit={handleOpenEdit}
            onDelete={(task) => setTaskToDelete(task.id)}
            onStatusChange={handleStatusChange}
          />
        )}
      </div>

      {/* Floating Bulk Action Bar */}
      <BulkActionBar
        show={selectedIds.length > 0}
        selectedCount={selectedIds.length}
        entityName="task"
      >
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              size="sm"
              variant="outline"
              disabled={isBulkActionPending}
              className="h-8 rounded-full gap-1.5"
            >
              <span>Change Status</span>
              <IconChevronDown className="size-3.5" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="center" className="w-36">
            <DropdownMenuItem onClick={() => handleBulkStatusChange("todo")}>
              To Do
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => handleBulkStatusChange("in_progress")}>
              In Progress
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => handleBulkStatusChange("in_review")}>
              In Review
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => handleBulkStatusChange("done")}>
              Done
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => handleBulkStatusChange("blocked")}>
              Blocked
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <Button
          size="sm"
          variant="destructive"
          onClick={() => setIsBulkDeleteOpen(true)}
          disabled={isBulkActionPending}
          className="h-8 rounded-full"
        >
          Delete Selected
        </Button>
      </BulkActionBar>

      {/* Task Creation / Edit Drawer */}
      <TaskFormDrawer
        open={isDrawerOpen}
        onOpenChange={setIsDrawerOpen}
        projectId={projectId}
        taskId={activeTaskId}
        initialData={activeTask}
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

      {/* Bulk Delete Confirmation Dialog */}
      <Dialog
        open={isBulkDeleteOpen}
        onOpenChange={(open) => !open && setIsBulkDeleteOpen(false)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete Selected Tasks</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete all <strong>{selectedIds.length}</strong> selected task{selectedIds.length === 1 ? "" : "s"}? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsBulkDeleteOpen(false)}
              disabled={bulkDeleteTasksMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleConfirmBulkDelete}
              disabled={bulkDeleteTasksMutation.isPending}
            >
              {bulkDeleteTasksMutation.isPending ? "Deleting..." : "Delete Tasks"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
