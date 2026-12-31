import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { apiRequest } from '@/lib/api-client';

import type {
  CancelResult,
  ChangeCapacityInput,
  ChangeCapacityResult,
  CreateEventInput,
  EventDetail,
  EventSummary,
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

export function useChangeCapacity(eventId: number) {
  return useMutation({
    mutationFn: (body: ChangeCapacityInput) =>
      apiRequest<ChangeCapacityResult>(`/events/${eventId}/capacity`, { method: 'PUT', body }),
    onSettled: useRefreshEvents(),
  });
}

/** Without a time, sign-ups close now, by the server's clock. */
export function useCloseSignups(eventId: number) {
  return useMutation({
    mutationFn: (body: { closes_at?: string }) =>
      apiRequest<EventSummary>(`/events/${eventId}/close`, { method: 'POST', body }),
    onSettled: useRefreshEvents(),
  });
}

/** Also removes a closing time that has not come yet. */
export function useReopenSignups(eventId: number) {
  return useMutation({
    mutationFn: () => apiRequest<EventSummary>(`/events/${eventId}/reopen`, { method: 'POST' }),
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
