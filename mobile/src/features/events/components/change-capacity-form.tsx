import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Notice } from '@/components/ui/notice';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';

import { formErrors } from '../form-errors';
import { useChangeCapacity } from '../queries';
import type { ChangeCapacityResult, EventDetail } from '../types';

const people = (count: number) => (count === 1 ? '1 person' : `${count} people`);
const places = (count: number) => (count === 1 ? '1 place' : `${count} places`);

function changedMessage({ event, promoted_count, moved_back_count }: ChangeCapacityResult): string {
  const message = `Capacity is now ${places(event.capacity)}.`;
  if (promoted_count > 0) return `${message} ${people(promoted_count)} moved off the waitlist.`;
  if (moved_back_count > 0) return `${message} ${people(moved_back_count)} moved back to the waitlist.`;
  return message;
}

/** A button that opens into a small form, for the organiser. */
export function ChangeCapacityForm({ event }: { event: EventDetail }) {
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [capacity, setCapacity] = useState('');
  const changeCapacity = useChangeCapacity(event.id);
  const errors = formErrors(changeCapacity.error);

  // Only to decide whether to ask first. The server still checks the number and does the moving.
  const losing = /^[1-9]\d*$/.test(capacity.trim()) ? Math.max(0, event.confirmed.length - Number(capacity)) : 0;

  const save = () => {
    if (changeCapacity.isPending) return;
    changeCapacity.mutate(
      { capacity },
      {
        onSuccess: () => {
          setCapacity('');
          setOpen(false);
        },
        onSettled: () => setConfirming(false),
      },
    );
  };

  if (!open) {
    return (
      <View style={[styles.form, changeCapacity.data && styles.wide]}>
        {changeCapacity.data ? <Notice tone="success" message={changedMessage(changeCapacity.data)} /> : null}
        <Button
          label="Change capacity"
          variant="secondary"
          onPress={() => {
            changeCapacity.reset();
            setOpen(true);
          }}
        />
      </View>
    );
  }

  const submit = () => (losing > 0 ? setConfirming(true) : save());

  return (
    <View style={[styles.form, styles.wide]}>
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
          label={changeCapacity.isPending ? 'Saving…' : 'Save capacity'}
          disabled={changeCapacity.isPending}
          onPress={submit}
        />
        <Button
          label="Close"
          variant="secondary"
          onPress={() => {
            changeCapacity.reset();
            setCapacity('');
            setOpen(false);
          }}
        />
      </View>

      <ConfirmDialog
        visible={confirming}
        title={`Reduce to ${places(Number(capacity))}?`}
        message={`${people(losing)} will lose a confirmed place and go to the front of the waitlist. The last to sign up move first.`}
        confirmLabel={changeCapacity.isPending ? 'Saving…' : 'Reduce capacity'}
        busy={changeCapacity.isPending}
        onConfirm={save}
        onClose={() => setConfirming(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: Spacing.three },
  wide: { width: '100%' },
  actions: { flexDirection: 'row', gap: Spacing.two },
});
