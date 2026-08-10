import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import {
  getEmployees,
  getEmployeeById,
  inviteEmployee,
  updateEmployee,
  deleteEmployee,
  type Employee,
  type InviteEmployeePayload,
} from "@/lib/employees"

export function useEmployees(status?: "active" | "inactive", options?: { enabled?: boolean }) {
  return useQuery<Employee[]>({
    queryKey: ["employees", status],
    queryFn: () => getEmployees(status),
    ...options,
  })
}

export function useEmployeeDetails(id: string | null) {
  return useQuery<any>({
    queryKey: ["employee", id],
    queryFn: () => getEmployeeById(id!),
    enabled: !!id,
  })
}

export function useInviteEmployee() {
  const queryClient = useQueryClient()
  return useMutation<void, Error, InviteEmployeePayload>({
    mutationFn: inviteEmployee,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["employees"] })
    },
  })
}

export function useUpdateEmployee() {
  const queryClient = useQueryClient()
  return useMutation<any, Error, { id: string; payload: any }>({
    mutationFn: ({ id, payload }) => updateEmployee(id, payload),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["employees"] })
      queryClient.invalidateQueries({ queryKey: ["employee", variables.id] })
    },
  })
}

export function useDeleteEmployee() {
  const queryClient = useQueryClient()
  return useMutation<any, Error, string>({
    mutationFn: deleteEmployee,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["employees"] })
    },
  })
}
