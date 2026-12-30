import { ThemedText } from '@/components/themed-text';
import { LoadState } from '@/components/ui/load-state';
import { Screen } from '@/components/ui/screen';
import { useEvents } from '@/features/events/queries';

export default function EventsScreen() {
  const events = useEvents();

  return (
    <Screen>
      {events.data ? (
        events.data.map((event) => <ThemedText key={event.id}>{event.name}</ThemedText>)
      ) : (
        <LoadState error={events.error} onRetry={() => events.refetch()} />
      )}
    </Screen>
  );
}
