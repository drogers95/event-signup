import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { apiRequest } from '@/lib/api-client';

import type {
  CancelResult,
  CreateEventInput,
  EventDetail,
  EventSummary,
  RaiseCapacityInput,
  RaiseCapacityResult,
  Signup,
  SignUpInput,
} from './types';

export const eventKeys = {
  all: ['events'] as const,
  detail: (id: number) => ['events', id] as const,
};

export function useEvents() {
  return useQuery({
    queryKey: eventKeys.all,
    queryFn: () => apiRequest<EventSummary[]>('/events'),
  });
}

export function useEvent(id: number) {
  return useQuery({
    queryKey: eventKeys.detail(id),
    queryFn: () => apiRequest<EventDetail>(`/events/${id}`),
    refetchInterval: 10_000,
  });
}

// ['events'] is a prefix of ['events', id], so this refreshes the list and any open detail.
function useRefreshEvents() {
  const client = useQueryClient();
  return () => client.invalidateQueries({ queryKey: eventKeys.all });
}

export function useCreateEvent() {
  return useMutation({
    mutationFn: (body: CreateEventInput) =>
      apiRequest<EventSummary>('/events', { method: 'POST', body }),
    onSettled: useRefreshEvents(),
  });
}

export function useSignUp(eventId: number) {
  return useMutation({
    mutationFn: (body: SignUpInput) =>
      apiRequest<Signup>(`/events/${eventId}/signups`, { method: 'POST', body }),
    onSettled: useRefreshEvents(),
  });
}

export function useRaiseCapacity(eventId: number) {
  return useMutation({
    mutationFn: (body: RaiseCapacityInput) =>
      apiRequest<RaiseCapacityResult>(`/events/${eventId}/raise-capacity`, { method: 'POST', body }),
    onSettled: useRefreshEvents(),
  });
}

export function useCancelSignup() {
  return useMutation({
    mutationFn: (signupId: number) =>
      apiRequest<CancelResult>(`/signups/${signupId}/cancel`, { method: 'POST' }),
    onSettled: useRefreshEvents(),
  });
}
