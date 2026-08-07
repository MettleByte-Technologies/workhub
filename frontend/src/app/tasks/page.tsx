import * as React from "react"
import { toast } from "sonner"
import axios from "axios"
import {
  IconPlus,
  IconLoader,
  IconClipboardList,
} from "@tabler/icons-react"

import { Button } from "@/components/ui/button"
import {
  Select,
  SelectContent,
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
import { useAuth } from "@/hooks/use-auth"
import { getEmployees, type Employee, getEmployeeProfile } from "@/lib/employees"
import { TaskTable } from "@/components/task-table"
import { TaskFormDrawer } from "@/components/task-form-drawer"
import {
  getTasks,
  deleteTask,
  updateTaskStatus,
  type ProjectTask,
} from "@/lib/tasks"

const getErrorMessage = (error: unknown, fallback: string): string => {
  if (axios.isAxiosError(error) && error.response?.data?.error?.message) {
    return error.response.data.error.message
  }
  if (error instanceof Error) {
    return error.message
  }
  return fallback
}

export default function TasksPage() {
  const auth = useAuth()
  const isAdmin = auth.status === "authenticated" && auth.user.role === "admin"

  const [tasks, setTasks] = React.useState<ProjectTask[]>([])
  const [isLoading, setIsLoading] = React.useState(true)

  // Backend Filters State
  const [statusFilter, setStatusFilter] = React.useState("all")
  const [priorityFilter, setPriorityFilter] = React.useState("all")
  const [selectedEmployeeId, setSelectedEmployeeId] = React.useState("all")
  
  // Loaded lists
  const [employees, setEmployees] = React.useState<Employee[]>([])
  const [currentEmployeeId, setCurrentEmployeeId] = React.useState<string | null>(null)

  // Drawer / Dialog States
  const [isDrawerOpen, setIsDrawerOpen] = React.useState(false)
  const [activeTaskId, setActiveTaskId] = React.useState<string | null>(null)
  const [taskToDelete, setTaskToDelete] = React.useState<string | null>(null)
  const [isDeleting, setIsDeleting] = React.useState(false)

  // Load employee profile context (if not admin)
  React.useEffect(() => {
    if (auth.status === "authenticated" && !isAdmin) {
      const loadProfile = async () => {
        try {
          const profile = await getEmployeeProfile()
          setCurrentEmployeeId(profile.employee_id)
        } catch (error) {
          console.error(error)
          toast.error("Failed to load employee profile context")
        }
      }
      loadProfile()
    }
  }, [auth, isAdmin])

  // Load employees list (if admin)
  React.useEffect(() => {
    if (isAdmin) {
      const loadEmployees = async () => {
        try {
          const list = await getEmployees()
          setEmployees(list)
        } catch (error) {
          console.error("Failed to load employees list:", error)
        }
      }
      loadEmployees()
    }
  }, [isAdmin])

  // Fetch Tasks list
  const fetchTasksList = React.useCallback(async () => {
    if (!isAdmin && !currentEmployeeId) return

    setIsLoading(true)
    try {
      const assigneeIdParam = isAdmin
        ? selectedEmployeeId === "all"
          ? null
          : selectedEmployeeId
        : currentEmployeeId

      const params = {
        status: statusFilter === "all" ? null : statusFilter,
        priority: priorityFilter === "all" ? null : priorityFilter,
        assigneeId: assigneeIdParam,
        limit: 100, // Fetch up to 100 tasks to allow client-side pagination/filtering
        offset: 0,
      }

      const data = await getTasks(params)
      setTasks(data.tasks)
    } catch (error) {
      console.error(error)
      toast.error(getErrorMessage(error, "Failed to load tasks"))
    } finally {
      setIsLoading(false)
    }
  }, [
    isAdmin,
    currentEmployeeId,
    selectedEmployeeId,
    statusFilter,
    priorityFilter,
  ])

  React.useEffect(() => {
    fetchTasksList()
  }, [fetchTasksList])

  // Handlers
  const handleOpenCreate = () => {
    setActiveTaskId(null)
    setIsDrawerOpen(true)
  }

  const handleOpenEdit = (task: ProjectTask) => {
    setActiveTaskId(task.id)
    setIsDrawerOpen(true)
  }

  const handleConfirmDelete = async () => {
    if (!taskToDelete) return
    setIsDeleting(true)
    try {
      await deleteTask(taskToDelete)
      toast.success("Task deleted successfully!")
      setTaskToDelete(null)
      fetchTasksList()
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
      // Optimistically update locally
      setTasks((prev) =>
        prev.map((t) => (t.id === taskId ? { ...t, status: newStatus } : t))
      )
    } catch (error) {
      console.error(error)
      toast.error(getErrorMessage(error, "Failed to update task status"))
    }
  }

  return (
    <div className="flex flex-1 flex-col">
      {/* Header Panel */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 px-4 lg:px-6 py-4 md:py-6">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <IconClipboardList className="size-6 text-primary" />
            <h2 className="text-2xl font-bold tracking-tight text-foreground">Tasks</h2>
          </div>
          <p className="text-sm text-muted-foreground">
            {isAdmin
              ? "Monitor and manage organization-wide tasks and deliverable schedules."
              : "Review and update status of your assigned tasks and deliverables."}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button onClick={handleOpenCreate} className="w-full md:w-auto">
            <IconPlus className="size-4 mr-1" />
            <span>Add Task</span>
          </Button>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="flex flex-col gap-4 px-4 lg:px-6 mb-6">
        <div className="flex flex-wrap items-center gap-4 w-full">
          {/* Employee filter (Admin only) */}
          {isAdmin && (
            <Select value={selectedEmployeeId} onValueChange={setSelectedEmployeeId}>
              <SelectTrigger id="employee-filter" className="w-full sm:w-48 h-9">
                <SelectValue placeholder="All Employees" />
              </SelectTrigger>
              <SelectContent side="bottom">
                <SelectItem value="all">All Employees</SelectItem>
                {employees.map((emp) => (
                  <SelectItem key={emp.id} value={emp.id}>
                    {emp.firstName} {emp.lastName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          {/* Status filter */}
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger id="status-filter" className="w-full sm:w-40 h-9">
              <SelectValue placeholder="All Statuses" />
            </SelectTrigger>
            <SelectContent side="bottom">
              <SelectItem value="all">All Statuses</SelectItem>
              <SelectItem value="todo">To Do</SelectItem>
              <SelectItem value="in_progress">In Progress</SelectItem>
              <SelectItem value="in_review">In Review</SelectItem>
              <SelectItem value="done">Done</SelectItem>
              <SelectItem value="cancelled">Cancelled</SelectItem>
            </SelectContent>
          </Select>

          {/* Priority filter */}
          <Select value={priorityFilter} onValueChange={setPriorityFilter}>
            <SelectTrigger id="priority-filter" className="w-full sm:w-40 h-9">
              <SelectValue placeholder="All Priorities" />
            </SelectTrigger>
            <SelectContent side="bottom">
              <SelectItem value="all">All Priorities</SelectItem>
              <SelectItem value="low">Low</SelectItem>
              <SelectItem value="medium">Medium</SelectItem>
              <SelectItem value="high">High</SelectItem>
              <SelectItem value="critical">Critical</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Main Table Area */}
      <div className="flex-1 pb-6">
        {isLoading ? (
          <div className="flex h-32 items-center justify-center text-muted-foreground gap-2">
            <IconLoader className="size-5 animate-spin" />
            <span className="animate-pulse">Loading tasks...</span>
          </div>
        ) : (
          <TaskTable
            data={tasks}
            isAdmin={isAdmin}
            onEdit={handleOpenEdit}
            onDelete={(task) => setTaskToDelete(task.id)}
            onStatusChange={handleStatusChange}
          />
        )}
      </div>

      {/* Task Form Drawer */}
      <TaskFormDrawer
        open={isDrawerOpen}
        onOpenChange={setIsDrawerOpen}
        projectId={null}
        taskId={activeTaskId}
        members={[]}
        onSuccess={fetchTasksList}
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
