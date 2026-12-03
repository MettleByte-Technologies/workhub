import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import {
  getBankConfig,
  upsertBankConfig,
  getBankConfigs,
  createBankConfig,
  updateBankConfig,
  setDefaultBankConfig,
  deleteBankConfig,
  type BankConfig,
  type BankType,
  type BankConfigAccount,
  type BankConfigAccountPayload,
} from "@/lib/finance"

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
      queryClient.invalidateQueries({ queryKey: ["bankConfigs"] })
    },
  })
}

export function useBankConfigs(options?: { bank?: BankType; enabled?: boolean }) {
  return useQuery<BankConfigAccount[]>({
    queryKey: ["bankConfigs", options?.bank ?? "all"],
    queryFn: () => getBankConfigs(options?.bank),
    enabled: options?.enabled ?? true,
  })
}

export function useCreateBankConfig() {
  const queryClient = useQueryClient()
  return useMutation<BankConfigAccount, Error, BankConfigAccountPayload>({
    mutationFn: createBankConfig,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["bankConfigs"] })
      queryClient.invalidateQueries({ queryKey: ["bankConfig"] })
    },
  })
}

export function useUpdateBankConfig() {
  const queryClient = useQueryClient()
  return useMutation<
    BankConfigAccount,
    Error,
    { id: string; payload: BankConfigAccountPayload }
  >({
    mutationFn: ({ id, payload }) => updateBankConfig(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["bankConfigs"] })
      queryClient.invalidateQueries({ queryKey: ["bankConfig"] })
    },
  })
}

export function useSetDefaultBankConfig() {
  const queryClient = useQueryClient()
  return useMutation<void, Error, string>({
    mutationFn: setDefaultBankConfig,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["bankConfigs"] })
      queryClient.invalidateQueries({ queryKey: ["bankConfig"] })
    },
  })
}

export function useDeleteBankConfig() {
  const queryClient = useQueryClient()
  return useMutation<void, Error, string>({
    mutationFn: deleteBankConfig,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["bankConfigs"] })
      queryClient.invalidateQueries({ queryKey: ["bankConfig"] })
    },
  })
}
