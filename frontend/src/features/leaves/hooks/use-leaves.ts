import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import {
  getLeaves,
  getLeaveById,
  createLeave,
  updateLeave,
  deleteLeave,
  approveLeave,
  rejectLeave,
  bulkUpdateLeaveStatus,
  uploadCSVImportFile,
  startCSVImport,
  getCSVImportJobStatus,
  type Leave,
  type UpdateLeavePayload,
  type UploadCSVResponse,
  type ImportJob,
} from "@/lib/leaves"

export function useLeaves(
  params?: {
    status?: string | null
    employeeId?: string | null
    limit?: number
    offset?: number
  },
  options?: { enabled?: boolean }
) {
  return useQuery({
    queryKey: ["leaves", params],
    queryFn: () => getLeaves(params),
    ...options,
  })
}

export function useLeaveDetails(id: string | null, options?: { enabled?: boolean }) {
  return useQuery<Leave>({
    queryKey: ["leave", id],
    queryFn: () => getLeaveById(id!),
    enabled: !!id && (options?.enabled ?? true),
    ...options,
  })
}

export function useCreateLeave() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: createLeave,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["leaves"] })
    },
  })
}

export function useUpdateLeave() {
  const queryClient = useQueryClient()
  return useMutation<void, Error, { id: string; payload: UpdateLeavePayload }>({
    mutationFn: ({ id, payload }) => updateLeave(id, payload),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["leaves"] })
      queryClient.invalidateQueries({ queryKey: ["leave", variables.id] })
    },
  })
}

export function useDeleteLeave() {
  const queryClient = useQueryClient()
  return useMutation<void, Error, string>({
    mutationFn: deleteLeave,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["leaves"] })
    },
  })
}

export function useApproveLeave() {
  const queryClient = useQueryClient()
  return useMutation<void, Error, string>({
    mutationFn: approveLeave,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["leaves"] })
    },
  })
}

export function useRejectLeave() {
  const queryClient = useQueryClient()
  return useMutation<void, Error, string>({
    mutationFn: rejectLeave,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["leaves"] })
    },
  })
}

export function useBulkUpdateLeaveStatus() {
  const queryClient = useQueryClient()
  return useMutation<void, Error, { ids: string[]; status: "approved" | "rejected" }>({
    mutationFn: ({ ids, status }) => bulkUpdateLeaveStatus(ids, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["leaves"] })
    },
  })
}

export function useUploadCSVImportFile() {
  return useMutation<UploadCSVResponse, Error, File>({
    mutationFn: uploadCSVImportFile,
  })
}

export function useStartCSVImport() {
  return useMutation<
    { jobId: string; status: string },
    Error,
    {
      fileKey: string
      mappings: {
        email: string
        fromDate: string
        toDate: string
        totalDays?: string | null
        reason?: string | null
      }
    }
  >({
    mutationFn: startCSVImport,
  })
}

export function useCSVImportJobStatus(jobId: string | null, options?: { enabled?: boolean }) {
  return useQuery<ImportJob>({
    queryKey: ["import-job", jobId],
    queryFn: () => getCSVImportJobStatus(jobId!),
    enabled: !!jobId && (options?.enabled ?? true),
    refetchInterval: (query) => {
      const state = query.state.data;
      if (!state) return 1000;
      // Stop polling if completed or failed
      if (state.status === "completed" || state.status === "failed") {
        return false;
      }
      return 1000; // poll every 1 second
    },
  })
}

