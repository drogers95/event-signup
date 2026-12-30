import { useState } from 'react';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { LoadState } from '@/components/ui/load-state';
import { Notice } from '@/components/ui/notice';
import { Screen } from '@/components/ui/screen';
import { CreateEventForm } from '@/features/events/components/create-event-form';
import { EventCard } from '@/features/events/components/event-card';
import { useEvents } from '@/features/events/queries';

export default function EventsScreen() {
  const events = useEvents();
  const [formOpen, setFormOpen] = useState(false);
  const [createdName, setCreatedName] = useState<string | null>(null);

  return (
    <Screen>
      {createdName ? <Notice tone="success" message={`${createdName} has been created.`} /> : null}

      {formOpen ? (
        <CreateEventForm
          onCreated={(name) => {
            setCreatedName(name);
            setFormOpen(false);
          }}
          onClose={() => setFormOpen(false)}
        />
      ) : (
        <Button
          label="New event"
          onPress={() => {
            setCreatedName(null);
            setFormOpen(true);
          }}
        />
      )}

      {!events.data ? (
        <LoadState error={events.error} onRetry={() => events.refetch()} />
      ) : events.data.length === 0 ? (
        <ThemedText>No events yet. Create the first one.</ThemedText>
      ) : (
        events.data.map((event) => <EventCard key={event.id} event={event} />)
      )}
    </Screen>
  );
}
