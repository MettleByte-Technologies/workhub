import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import {
  getSalaryComponents,
  createSalaryComponent,
  updateSalaryComponent,
  deleteSalaryComponent,
  type SalaryComponent,
} from "@/lib/finance"

export function useSalaryComponents(options?: { enabled?: boolean }) {
  return useQuery<SalaryComponent[]>({
    queryKey: ["salaryComponents"],
    queryFn: getSalaryComponents,
    ...options,
  })
}

export function useCreateSalaryComponent() {
  const queryClient = useQueryClient()
  return useMutation<void, Error, Parameters<typeof createSalaryComponent>[0]>({
    mutationFn: createSalaryComponent,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["salaryComponents"] })
    },
  })
}

export function useUpdateSalaryComponent() {
  const queryClient = useQueryClient()
  return useMutation<void, Error, { id: string; payload: Parameters<typeof updateSalaryComponent>[1] }>({
    mutationFn: ({ id, payload }) => updateSalaryComponent(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["salaryComponents"] })
    },
  })
}

export function useDeleteSalaryComponent() {
  const queryClient = useQueryClient()
  return useMutation<void, Error, string>({
    mutationFn: deleteSalaryComponent,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["salaryComponents"] })
    },
  })
}
