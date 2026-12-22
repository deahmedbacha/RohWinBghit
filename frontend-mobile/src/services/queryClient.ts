import { QueryClient } from '@tanstack/react-query'

/** Shared instance, so the session store can empty the cache at logout. */
export const queryClient = new QueryClient({
    defaultOptions: {
        queries: {
            staleTime: 5 * 60 * 1000,
            retry: 2,
        },
    },
})
