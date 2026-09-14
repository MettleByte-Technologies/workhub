import { useQuery, useMutation, useQueryClient, keepPreviousData } from "@tanstack/react-query"
import {
  getTasks,
  getProjectTasks,
  getTaskById,
  createTask,
  updateTask,
  deleteTask,
  updateTaskStatus,
  updateTaskAssignees,
  bulkUpdateTaskStatus,
  bulkDeleteTasks,
  type TaskDetail,
  type UpdateTaskPayload,
  type GetTasksParams,
  type GetProjectTasksParams,
} from "@/lib/tasks"

export function useTasks(params?: GetTasksParams, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: ["tasks", params],
    queryFn: () => getTasks(params),
    placeholderData: keepPreviousData,
    ...options,
  })
}

export function useProjectTasks(projectId: string | null, params?: GetProjectTasksParams, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: ["projectTasks", projectId, params],
    queryFn: () => getProjectTasks(projectId!, params),
    enabled: !!projectId && (options?.enabled ?? true),
    ...options,
  })
}

export function useTaskDetails(id: string | null, options?: { enabled?: boolean }) {
  return useQuery<TaskDetail>({
    queryKey: ["task", id],
    queryFn: () => getTaskById(id!),
    enabled: !!id && (options?.enabled ?? true),
    ...options,
  })
}

export function useCreateTask() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: createTask,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks"] })
      queryClient.invalidateQueries({ queryKey: ["projectTasks"] })
    },
  })
}

export function useUpdateTask() {
  const queryClient = useQueryClient()
  return useMutation<void, Error, { id: string; payload: UpdateTaskPayload }>({
    mutationFn: ({ id, payload }) => updateTask(id, payload),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["tasks"] })
      queryClient.invalidateQueries({ queryKey: ["projectTasks"] })
      queryClient.invalidateQueries({ queryKey: ["task", variables.id] })
    },
  })
}

export function useUpdateTaskStatus() {
  const queryClient = useQueryClient()
  return useMutation<void, Error, { id: string; status: string }>({
    mutationFn: ({ id, status }) => updateTaskStatus(id, status),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["tasks"] })
      queryClient.invalidateQueries({ queryKey: ["projectTasks"] })
      queryClient.invalidateQueries({ queryKey: ["task", variables.id] })
    },
  })
}

export function useUpdateTaskAssignees() {
  const queryClient = useQueryClient()
  return useMutation<void, Error, { id: string; assigneeIds: string[] }>({
    mutationFn: ({ id, assigneeIds }) => updateTaskAssignees(id, assigneeIds),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["tasks"] })
      queryClient.invalidateQueries({ queryKey: ["projectTasks"] })
      queryClient.invalidateQueries({ queryKey: ["task", variables.id] })
    },
  })
}

export function useDeleteTask() {
  const queryClient = useQueryClient()
  return useMutation<void, Error, string>({
    mutationFn: deleteTask,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks"] })
      queryClient.invalidateQueries({ queryKey: ["projectTasks"] })
    },
  })
}

export function useBulkUpdateTaskStatus() {
  const queryClient = useQueryClient()
  return useMutation<void, Error, { ids: string[]; status: string }>({
    mutationFn: ({ ids, status }) => bulkUpdateTaskStatus(ids, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks"] })
      queryClient.invalidateQueries({ queryKey: ["projectTasks"] })
    },
  })
}

export function useBulkDeleteTasks() {
  const queryClient = useQueryClient()
  return useMutation<void, Error, string[]>({
    mutationFn: (ids) => bulkDeleteTasks(ids),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks"] })
      queryClient.invalidateQueries({ queryKey: ["projectTasks"] })
    },
  })
}
