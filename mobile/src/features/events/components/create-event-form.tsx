import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { DateField } from '@/components/ui/date-field';
import { DateTimeField } from '@/components/ui/date-time-field';
import { Notice } from '@/components/ui/notice';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { localToUtc } from '@/lib/local-time';

import { formErrors } from '../form-errors';
import { useCreateEvent } from '../queries';

type CreateEventFormProps = { onCreated: (name: string) => void; onClose: () => void };

/** The server owns the rules, so this sends what was typed and shows what comes back. */
export function CreateEventForm({ onCreated, onClose }: CreateEventFormProps) {
  const theme = useTheme();
  const [name, setName] = useState('');
  const [date, setDate] = useState('');
  const [capacity, setCapacity] = useState('');
  const [time, setTime] = useState('');
  const createEvent = useCreateEvent();
  const errors = formErrors(createEvent.error);

  const submit = () => {
    if (createEvent.isPending) return;
    createEvent.mutate(
      { name, date, capacity, closes_at: time === '' ? null : localToUtc(`${date}T${time}`) },
      { onSuccess: (event) => onCreated(event.name) },
    );
  };

  return (
    <View style={[styles.form, { borderColor: theme.border }]}>
      <TextField label="Event name" value={name} onChangeText={setName} error={errors.field('name')} maxLength={120} />
      <DateField label="Date" value={date} onChange={setDate} error={errors.field('date')} />
      <View style={styles.time}>
        <DateTimeField
          timeOnly
          label="Closing time on that date (optional, your time)"
          value={time}
          onChange={setTime}
          error={errors.field('closes_at')}
        />
        <ThemedText type="small" themeColor="textSecondary">
          Sign-ups stop at this time. Leave it blank to keep them open until the day ends, at midnight UTC.
        </ThemedText>
      </View>
      <TextField
        label="Number of places"
        value={capacity}
        onChangeText={setCapacity}
        error={errors.field('capacity')}
        inputMode="numeric"
        onSubmitEditing={submit}
      />
      {errors.form ? <Notice tone="danger" message={errors.form} /> : null}
      <View style={styles.actions}>
        <Button
          label={createEvent.isPending ? 'Creating…' : 'Create event'}
          disabled={createEvent.isPending}
          onPress={submit}
        />
        <Button label="Close" variant="secondary" onPress={onClose} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  form: { borderWidth: 1, borderRadius: Spacing.three, padding: Spacing.three, gap: Spacing.three },
  time: { gap: Spacing.one },
  actions: { flexDirection: 'row', gap: Spacing.two },
});
