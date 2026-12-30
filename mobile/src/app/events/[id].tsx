import { Link, useLocalSearchParams } from 'expo-router';

import { ThemedText } from '@/components/themed-text';
import { LoadState } from '@/components/ui/load-state';
import { Screen } from '@/components/ui/screen';
import { EventDetailView } from '@/features/events/components/event-detail-view';
import { useEvent } from '@/features/events/queries';
import { ApiError } from '@/lib/api-client';

export default function EventScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();

  return <Screen>{/^\d{1,15}$/.test(id) ? <EventById key={id} id={Number(id)} /> : <EventNotFound />}</Screen>;
}

function EventById({ id }: { id: number }) {
  const event = useEvent(id);

  if (event.data) return <EventDetailView event={event.data} />;
  if (event.error instanceof ApiError && event.error.status === 404) return <EventNotFound />;
  return <LoadState error={event.error} onRetry={() => event.refetch()} />;
}

function EventNotFound() {
  return (
    <>
      <ThemedText type="subtitle" accessibilityRole="header">
        Event not found
      </ThemedText>
      <Link href="/">
        <ThemedText type="linkPrimary" themeColor="accent">
          Back to all events
        </ThemedText>
      </Link>
    </>
  );
}
