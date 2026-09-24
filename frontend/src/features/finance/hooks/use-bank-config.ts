import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { getBankConfig, upsertBankConfig, type BankConfig } from "@/lib/finance"

export function useBankConfig(options?: { enabled?: boolean }) {
  return useQuery<BankConfig | null>({
    queryKey: ["bankConfig"],
    queryFn: getBankConfig,
    ...options,
  })
}

export function useUpsertBankConfig() {
  const queryClient = useQueryClient()
  return useMutation<void, Error, BankConfig>({
    mutationFn: upsertBankConfig,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["bankConfig"] })
    },
  })
}
