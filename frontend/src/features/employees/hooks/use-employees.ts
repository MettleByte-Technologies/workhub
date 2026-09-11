import { useQuery, useMutation, useQueryClient, keepPreviousData } from "@tanstack/react-query"
import {
  getEmployees,
  getEmployeeById,
  inviteEmployee,
  resendEmployeeInvite,
  updateEmployee,
  updateEmployeeStatus,
  deleteEmployee,
  bulkDeleteEmployees,
  getEmployeeDashboardStats,
  getEmployeeComponents,
  type Employee,
  type InviteEmployeePayload,
  type EmployeeDashboardStats,
  type EmployeeComponentItem,
} from "@/lib/employees"
import { type GetEmployeesParams } from "@/lib/employees"

export function useEmployees(
  status?: "active" | "inactive",
  options?: { enabled?: boolean }
): Omit<ReturnType<typeof useQuery<{ employees: Employee[]; total: number }>>, "data"> & { data: Employee[] | undefined }
export function useEmployees(
  params: GetEmployeesParams,
  options?: { enabled?: boolean }
): ReturnType<typeof useQuery<{ employees: Employee[]; total: number }>>
export function useEmployees(
  paramsOrStatus?: "active" | "inactive" | GetEmployeesParams,
  options?: { enabled?: boolean }
): any {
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
    }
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

export function useUpdateEmployeeStatus() {
  const queryClient = useQueryClient()
  return useMutation<any, Error, { id: string; status: "active" | "inactive" }>({
    mutationFn: ({ id, status }) => updateEmployeeStatus(id, status),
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

export function useBulkDeleteEmployees() {
  const queryClient = useQueryClient()
  return useMutation<void, Error, string[]>({
    mutationFn: bulkDeleteEmployees,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["employees"] })
    },
  })
}

export function useResendEmployeeInvite() {
  const queryClient = useQueryClient()
  return useMutation<any, Error, { id: string; password?: string }>({
    mutationFn: ({ id, password }) => resendEmployeeInvite(id, password ? { password } : undefined),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["employees"] })
    },
  })
}

export function useEmployeeDashboardStats(
  id: string | null,
  params?: { year?: number; month?: number },
  options?: { enabled?: boolean }
) {
  return useQuery<EmployeeDashboardStats>({
    queryKey: ["employee-dashboard-stats", id, params],
    queryFn: () => getEmployeeDashboardStats(id!, params),
    enabled: !!id && (options?.enabled ?? true),
  })
}

export function useEmployeeComponents(
  id: string | null,
  options?: { enabled?: boolean }
) {
  return useQuery<EmployeeComponentItem[]>({
    queryKey: ["employee-components", id],
    queryFn: () => getEmployeeComponents(id!),
    enabled: !!id && (options?.enabled ?? true),
  })
}

