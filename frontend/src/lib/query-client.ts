import { QueryClient } from "@tanstack/react-query"

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false, // Prevents aggressive automatic background fetches on window focus
      retry: 1, // Only retry failed requests once
      staleTime: 5 * 60 * 1000, // 5 minutes cache stale time
    },
  },
})
