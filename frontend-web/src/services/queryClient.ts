import { QueryClient } from '@tanstack/react-query'

/** Single instance, so that logging out can empty the cache from anywhere. */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000, // 5 minutes
      retry: 2,
      refetchOnWindowFocus: false,
    },
  },
})
