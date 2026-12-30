import type { EventSummary } from './types';

export function availabilityLabel(event: EventSummary): string {
  if (!event.is_open) return 'Closed';
  if (event.places_left === 0) {
    return event.waitlist_count > 0 ? `Full, ${event.waitlist_count} waiting` : 'Full';
  }
  return event.places_left === 1 ? '1 place left' : `${event.places_left} places left`;
}
