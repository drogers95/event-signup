import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';

import { formErrors } from '../form-errors';
import { useRaiseCapacity } from '../queries';
import type { RaiseCapacityResult } from '../types';

function raisedMessage({ event, promoted_count: promoted }: RaiseCapacityResult): string {
  const places = `There are now ${event.capacity} places.`;
  if (promoted === 0) return places;
  return `${places} ${promoted === 1 ? '1 person' : `${promoted} people`} moved off the waitlist.`;
}

/** A button that opens into a small form, for the organiser. */
export function RaiseCapacityForm({ eventId }: { eventId: number }) {
  const [open, setOpen] = useState(false);
  const [capacity, setCapacity] = useState('');
  const raiseCapacity = useRaiseCapacity(eventId);
  const errors = formErrors(raiseCapacity.error);

  const submit = () => {
    if (raiseCapacity.isPending) return;
    raiseCapacity.mutate(
      { capacity },
      {
        onSuccess: () => {
          setCapacity('');
          setOpen(false);
        },
      },
    );
  };

  if (!open) {
    return (
      <View style={styles.form}>
        {raiseCapacity.data ? <Notice tone="success" message={raisedMessage(raiseCapacity.data)} /> : null}
        <Button
          label="Add places"
          variant="secondary"
          onPress={() => {
            raiseCapacity.reset();
            setOpen(true);
          }}
        />
      </View>
    );
  }

  return (
    <View style={styles.form}>
      <TextField
        label="New number of places"
        value={capacity}
        onChangeText={setCapacity}
        error={errors.field('capacity')}
        inputMode="numeric"
        onSubmitEditing={submit}
      />
      {errors.form ? <Notice tone="danger" message={errors.form} /> : null}
      <View style={styles.actions}>
        <Button
          label={raiseCapacity.isPending ? 'Saving…' : 'Save places'}
          disabled={raiseCapacity.isPending}
          onPress={submit}
        />
        <Button
          label="Close"
          variant="secondary"
          onPress={() => {
            raiseCapacity.reset();
            setOpen(false);
          }}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: Spacing.three },
  actions: { flexDirection: 'row', gap: Spacing.two },
});
