import { useQuery, useMutation, useQueryClient, keepPreviousData } from "@tanstack/react-query"
import {
  getLeaveAdjustments,
  createLeaveAdjustment,
  updateLeaveAdjustment,
  deleteLeaveAdjustment,
  type LeaveAdjustment,
  type GetLeaveAdjustmentsParams,
  type CreateLeaveAdjustmentPayload,
  type UpdateLeaveAdjustmentPayload,
} from "@/lib/leave-adjustments"

export function useLeaveAdjustments(
  params?: GetLeaveAdjustmentsParams,
  options?: { enabled?: boolean }
) {
  return useQuery<LeaveAdjustment[]>({
    queryKey: ["leave-adjustments", params],
    queryFn: () => getLeaveAdjustments(params),
    placeholderData: keepPreviousData,
    ...options,
  })
}

export function useCreateLeaveAdjustment() {
  const queryClient = useQueryClient()
  return useMutation<void, Error, CreateLeaveAdjustmentPayload>({
    mutationFn: (payload) => createLeaveAdjustment(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["leave-adjustments"] })
      queryClient.invalidateQueries({ queryKey: ["leaves", "summary"] })
    },
  })
}

export function useUpdateLeaveAdjustment() {
  const queryClient = useQueryClient()
  return useMutation<void, Error, { id: string; payload: UpdateLeaveAdjustmentPayload }>({
    mutationFn: ({ id, payload }) => updateLeaveAdjustment(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["leave-adjustments"] })
      queryClient.invalidateQueries({ queryKey: ["leaves", "summary"] })
    },
  })
}

export function useDeleteLeaveAdjustment() {
  const queryClient = useQueryClient()
  return useMutation<void, Error, string>({
    mutationFn: (id) => deleteLeaveAdjustment(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["leave-adjustments"] })
      queryClient.invalidateQueries({ queryKey: ["leaves", "summary"] })
    },
  })
}
