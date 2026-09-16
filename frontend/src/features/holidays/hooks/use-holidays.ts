import { useQuery, useMutation, useQueryClient, keepPreviousData } from "@tanstack/react-query"
import {
  getHolidays,
  createHoliday,
  updateHoliday,
  deleteHoliday,
  bulkDeleteHolidays,
  type GetHolidaysParams,
} from "@/lib/holidays"

export function useHolidays(
  params?: GetHolidaysParams,
  options?: { enabled?: boolean }
) {
  return useQuery({
    queryKey: ["holidays", params],
    queryFn: () => getHolidays(params),
    placeholderData: keepPreviousData,
    ...options,
  })
}

export function useCreateHoliday() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: createHoliday,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["holidays"] })
    },
  })
}

export function useUpdateHoliday() {
  const queryClient = useQueryClient()
  return useMutation<void, Error, { id: string; payload: { name: string; holidayDate: string } }>({
    mutationFn: ({ id, payload }) => updateHoliday(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["holidays"] })
    },
  })
}

export function useDeleteHoliday() {
  const queryClient = useQueryClient()
  return useMutation<void, Error, string>({
    mutationFn: deleteHoliday,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["holidays"] })
    },
  })
}

export function useBulkDeleteHolidays() {
  const queryClient = useQueryClient()
  return useMutation<void, Error, string[]>({
    mutationFn: bulkDeleteHolidays,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["holidays"] })
    },
  })
}

