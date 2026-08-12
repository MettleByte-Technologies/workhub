import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import {
  getWorkLogs,
  getWorkLogById,
  createWorkLog,
  updateWorkLog,
  deleteWorkLog,
  bulkUpdateWorkLogs,
  getMyProjects,
  type UpdateWorkLogPayload,
} from "@/lib/work-logs"

export function useWorkLogs(
  params?: {
    employeeId?: string | null
    fromDate?: string | null
    toDate?: string | null
    status?: string | null
    search?: string | null
    limit?: number
    offset?: number
  },
  options?: { enabled?: boolean }
) {
  return useQuery({
    queryKey: ["workLogs", params],
    queryFn: () => getWorkLogs(params),
    ...options,
  })
}

export function useWorkLogDetails(id: string | null, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: ["workLog", id],
    queryFn: () => getWorkLogById(id!),
    enabled: !!id && (options?.enabled ?? true),
    ...options,
  })
}

export function useMyProjects(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: ["myProjects"],
    queryFn: getMyProjects,
    ...options,
  })
}

export function useCreateWorkLog() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: createWorkLog,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["workLogs"] })
    },
  })
}

export function useUpdateWorkLog() {
  const queryClient = useQueryClient()
  return useMutation<void, Error, { id: string; payload: UpdateWorkLogPayload }>({
    mutationFn: ({ id, payload }) => updateWorkLog(id, payload),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["workLogs"] })
      queryClient.invalidateQueries({ queryKey: ["workLog", variables.id] })
    },
  })
}

export function useDeleteWorkLog() {
  const queryClient = useQueryClient()
  return useMutation<void, Error, string>({
    mutationFn: deleteWorkLog,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["workLogs"] })
    },
  })
}

export function useBulkUpdateWorkLogs() {
  const queryClient = useQueryClient()
  return useMutation<void, Error, { ids: string[]; action: "approved" | "rejected" }>({
    mutationFn: ({ ids, action }) => bulkUpdateWorkLogs(ids, action),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["workLogs"] })
    },
  })
}
