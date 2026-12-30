import { QueryClient } from '@tanstack/react-query';

import { ApiError } from './api-client';

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // By default requests pause silently when the browser is offline. We want the error.
        networkMode: 'always',
        // A 4xx gives the same answer every time, so only retry the rest, once.
        retry: (failures, error) =>
          failures < 1 && !(error instanceof ApiError && error.status >= 400 && error.status < 500),
      },
      mutations: { networkMode: 'always' },
    },
  });
}
