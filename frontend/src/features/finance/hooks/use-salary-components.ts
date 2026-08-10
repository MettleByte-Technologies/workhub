import { useQuery } from "@tanstack/react-query"
import { getSalaryComponents, type SalaryComponent } from "@/lib/finance"

export function useSalaryComponents(options?: { enabled?: boolean }) {
  return useQuery<SalaryComponent[]>({
    queryKey: ["salaryComponents"],
    queryFn: getSalaryComponents,
    ...options,
  })
}
