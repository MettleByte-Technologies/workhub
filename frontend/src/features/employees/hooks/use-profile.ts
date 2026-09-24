import { useQuery } from "@tanstack/react-query"
import apiClient from "@/lib/api-client"
import { employeeProfileResponseSchema } from "../employees.schema"

export async function fetchEmployeeProfile(): Promise<any> {
  const res = await apiClient.get("/employees/profile")
  const parsed = employeeProfileResponseSchema.safeParse(res.data)
  if (!parsed.success) {
    throw new Error("Failed to parse employee profile response")
  }
  return parsed.data?.data || parsed.data
}

export function useEmployeeProfile(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: ["profile"],
    queryFn: fetchEmployeeProfile,
    ...options,
  })
}
