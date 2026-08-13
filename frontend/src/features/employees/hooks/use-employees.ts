import { useQuery, useMutation, useQueryClient, keepPreviousData } from "@tanstack/react-query"
import {
  getEmployees,
  getEmployeeById,
  inviteEmployee,
  updateEmployee,
  deleteEmployee,
  type Employee,
  type InviteEmployeePayload,
} from "@/lib/employees"
import { type GetEmployeesParams } from "@/lib/employees"

export function useEmployees(
  paramsOrStatus?: "active" | "inactive" | GetEmployeesParams,
  options?: { enabled?: boolean }
) {
  const isLegacy = typeof paramsOrStatus === "string" || !paramsOrStatus
  const params: GetEmployeesParams = typeof paramsOrStatus === "string"
    ? { status: paramsOrStatus, limit: 100 }
    : paramsOrStatus || {}

  const query = useQuery<{ employees: Employee[]; total: number }>({
    queryKey: ["employees", params],
    queryFn: () => getEmployees(params),
    placeholderData: keepPreviousData,
    ...options,
  })

  if (isLegacy) {
    return {
      ...query,
      data: query.data?.employees,
    } as unknown as Omit<typeof query, "data"> & { data: Employee[] | undefined }
  }

  return query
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
