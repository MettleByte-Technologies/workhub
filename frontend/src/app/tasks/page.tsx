import * as React from "react"
import { useLocation, useNavigate } from "react-router-dom"
import { toast } from "sonner"
import axios from "axios"
import {
  IconPlus,
  IconLoader,
  IconChevronDown,
} from "@tabler/icons-react"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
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
import { Input } from "@/components/ui/input"
import { useAuth } from "@/hooks/use-auth"
import { useEmployees } from "@/features/employees/hooks/use-employees"
import { TaskTable } from "@/components/task-table"
import { TaskKanban } from "@/components/task-kanban"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"
import { TaskFormDrawer } from "@/components/task-form-drawer"
import { BulkActionBar } from "@/components/bulk-action-bar"
import { type PaginationState, type SortingState, type RowSelectionState } from "@tanstack/react-table"
import {
  useTasks,
  useDeleteTask,
  useUpdateTaskStatus,
  useBulkUpdateTaskStatus,
  useBulkDeleteTasks,
} from "@/features/tasks/hooks/use-tasks"
import { useDebounce } from "@/hooks/use-debounce"
import { type ProjectTask } from "@/lib/tasks"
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
  const isAdmin = auth.status === "authenticated" && auth.user?.role === "admin"

  const location = useLocation()
  const navigate = useNavigate()
  const currentView = location.pathname.endsWith("/board") ? "kanban" : "list"

  // Backend Filters State
  const [statusFilter, setStatusFilter] = React.useState("all")
  const [priorityFilter, setPriorityFilter] = React.useState("all")
  const [selectedEmployeeId, setSelectedEmployeeId] = React.useState("all")
  
  // Table Search, Pagination & Sorting States
  const [searchTerm, setSearchTerm] = React.useState("")
  const debouncedSearchTerm = useDebounce(searchTerm, 400)

  const [pagination, setPagination] = React.useState<PaginationState>({
    pageIndex: 0,
    pageSize: 10,
  })

  const [sorting, setSorting] = React.useState<SortingState>([])
  const [rowSelection, setRowSelection] = React.useState<RowSelectionState>({})
  const selectedIds = React.useMemo(() => Object.keys(rowSelection), [rowSelection])

  // Loaded lists
  const [currentEmployeeId, setCurrentEmployeeId] = React.useState<string | null>(null)

  // Drawer / Dialog States
  const [isDrawerOpen, setIsDrawerOpen] = React.useState(false)
  const [activeTaskId, setActiveTaskId] = React.useState<string | null>(null)
  const [activeTask, setActiveTask] = React.useState<ProjectTask | null>(null)
  const [taskToDelete, setTaskToDelete] = React.useState<string | null>(null)
  const [isBulkDeleteOpen, setIsBulkDeleteOpen] = React.useState(false)

  // Load employee profile context (if not admin)
  React.useEffect(() => {
    if (auth.status === "authenticated" && !isAdmin && auth.profile) {
      setCurrentEmployeeId(auth.profile.employeeId)
    }
  }, [auth, isAdmin])

  // --- React Query Hooks ---
  const { data: employeesData, error: employeesError } = useEmployees("active", { enabled: isAdmin })
  const employees = React.useMemo(() => employeesData ?? [], [employeesData])

  const assigneeIdParam = isAdmin
    ? selectedEmployeeId === "all"
      ? null
      : selectedEmployeeId
    : currentEmployeeId

  const tasksParams = React.useMemo(() => ({
    status: statusFilter === "all" ? null : statusFilter,
    priority: priorityFilter === "all" ? null : priorityFilter,
    assigneeId: assigneeIdParam,
    search: debouncedSearchTerm || null,
    sortBy: sorting[0]?.id as any || null,
    sortOrder: sorting[0] ? (sorting[0].desc ? "desc" : "asc") as "asc" | "desc" : null,
    limit: pagination.pageSize,
    offset: pagination.pageIndex * pagination.pageSize,
  }), [statusFilter, priorityFilter, assigneeIdParam, debouncedSearchTerm, sorting, pagination])

  const { data: tasksData, isLoading: isTasksLoading, isFetching: isTasksFetching, error: tasksError } = useTasks(
    tasksParams,
    { enabled: isAdmin || !!currentEmployeeId }
  )
  const tasks = React.useMemo(() => tasksData?.tasks ?? [], [tasksData])
  const totalCount = tasksData?.total ?? 0
  const isLoading = isTasksLoading

  const deleteTaskMutation = useDeleteTask()
  const isDeleting = deleteTaskMutation.isPending

  const updateTaskStatusMutation = useUpdateTaskStatus()
  const bulkUpdateStatusMutation = useBulkUpdateTaskStatus()
  const bulkDeleteTasksMutation = useBulkDeleteTasks()
  const isBulkActionPending = bulkUpdateStatusMutation.isPending || bulkDeleteTasksMutation.isPending

  // Reset page index & selection on filter or search changes
  React.useEffect(() => {
    setPagination((prev) => ({ ...prev, pageIndex: 0 }))
    setRowSelection({})
  }, [statusFilter, priorityFilter, selectedEmployeeId, debouncedSearchTerm])

  // Clear row selection on pagination or sorting changes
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

  React.useEffect(() => {
    if (employeesError) {
      console.error("Failed to load employees list:", employeesError)
    }
  }, [employeesError])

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
    <div className="flex flex-1 flex-col min-w-0 w-full">
      {/* Header Panel */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 px-4 lg:px-6 py-4 md:py-6">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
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
              <SelectItem value="blocked">Blocked</SelectItem>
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
              <SelectItem value="urgent">Urgent</SelectItem>
            </SelectContent>
          </Select>

          {/* Search bar */}
          <Input
            placeholder="Search tasks..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full sm:w-64 h-9 bg-background sm:ml-auto"
          />
        </div>
      </div>

      {/* Main Table Area */}
      <div className="flex-1 px-4 lg:px-6 pb-6 min-w-0 w-full">
        {isLoading ? (
          <div className="flex h-32 items-center justify-center text-muted-foreground gap-2">
            <IconLoader className="size-5 animate-spin" />
            <span className="animate-pulse">Loading tasks...</span>
          </div>
        ) : (
          <Tabs 
            value={currentView} 
            onValueChange={(val) => {
              if (val === "kanban") {
                navigate("/tasks/board")
              } else {
                navigate("/tasks")
              }
            }}
            className="w-full flex flex-col h-full min-w-0"
          >
            <div className="flex justify-between items-center mb-4">
              <TabsList>
                <TabsTrigger value="list">List</TabsTrigger>
                <TabsTrigger value="kanban">Kanban</TabsTrigger>
              </TabsList>
            </div>
            {currentView === "list" ? (
              <TabsContent value="list" className="mt-0 focus-visible:outline-none flex-1 min-w-0 w-full">
                <div className={cn("min-w-0 w-full", isTasksFetching ? "opacity-60 pointer-events-none transition-opacity duration-200" : "transition-opacity duration-200")}>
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
                </div>
              </TabsContent>
            ) : (
              <TabsContent value="kanban" className="mt-0 focus-visible:outline-none flex-1 min-w-0 w-full">
                <div className={cn("min-w-0 w-full", isTasksFetching ? "opacity-60 pointer-events-none transition-opacity duration-200" : "transition-opacity duration-200")}>
                  <TaskKanban
                    data={tasks}
                    isAdmin={isAdmin}
                    onEdit={handleOpenEdit}
                    onDelete={(task) => setTaskToDelete(task.id)}
                    onStatusChange={handleStatusChange}
                  />
                </div>
              </TabsContent>
            )}
          </Tabs>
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

      {/* Task Form Drawer */}
      <TaskFormDrawer
        open={isDrawerOpen}
        onOpenChange={setIsDrawerOpen}
        projectId={null}
        taskId={activeTaskId}
        initialData={activeTask}
        members={[]}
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
