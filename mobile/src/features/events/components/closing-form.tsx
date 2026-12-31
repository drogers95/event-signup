import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { DateTimeField } from '@/components/ui/date-time-field';
import { Notice } from '@/components/ui/notice';
import { Spacing } from '@/constants/theme';
import { formatMoment, localToUtc } from '@/lib/local-time';

import { formErrors } from '../form-errors';
import { useCloseSignups, useReopenSignups } from '../queries';
import type { EventDetail } from '../types';

const waiting = (count: number) => `${count === 1 ? '1 person' : `${count} people`} on the waitlist`;

/** For the organiser: close sign-ups now, set when they close, or reopen them. */
export function ClosingForm({ event }: { event: EventDetail }) {
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [closesAt, setClosesAt] = useState('');
  const close = useCloseSignups(event.id);
  const reopen = useReopenSignups(event.id);
  const busy = close.isPending || reopen.isPending;
  const errors = formErrors(close.error ?? reopen.error);
  const error = errors.form ?? (editing ? undefined : errors.field('closes_at'));

  const reset = () => {
    close.reset();
    reopen.reset();
    setClosesAt('');
    setEditing(false);
  };

  const closeNow = () => {
    if (busy) return;
    reopen.reset();
    close.mutate({}, { onSettled: () => setConfirming(false) });
  };

  const save = () => {
    if (busy) return;
    reopen.reset();
    close.mutate({ closes_at: localToUtc(closesAt) }, { onSuccess: reset });
  };

  const removeTime = () => {
    if (busy) return;
    close.reset();
    reopen.mutate(undefined, { onSuccess: reset });
  };

  if (!event.is_open) {
    return (
      <View style={[styles.form, styles.wide]}>
        <ThemedText>
          {event.closes_at ? `Sign-ups closed at ${formatMoment(event.closes_at)}.` : 'Sign-ups are closed.'}
        </ThemedText>
        {event.not_placed_count > 0 ? (
          <ThemedText>{waiting(event.not_placed_count)} did not get a place.</ThemedText>
        ) : null}
        {error ? <Notice tone="danger" message={error} /> : null}
        <Button label="Reopen sign-ups" variant="secondary" disabled={busy} onPress={removeTime} />
      </View>
    );
  }

  return (
    <View style={[styles.form, (editing || error) && styles.wide]}>
      {editing ? (
        <DateTimeField
          label="Sign-ups close (your time)"
          value={closesAt}
          onChange={setClosesAt}
          error={errors.field('closes_at')}
        />
      ) : null}
      {error ? <Notice tone="danger" message={error} /> : null}

      {editing ? (
        <View style={styles.actions}>
          <Button label="Save closing time" disabled={busy} onPress={save} />
          {event.closes_at ? (
            <Button label="Remove closing time" variant="secondary" disabled={busy} onPress={removeTime} />
          ) : null}
          <Button label="Close" accessibilityLabel="Close this form" variant="secondary" onPress={reset} />
        </View>
      ) : (
        <View style={styles.actions}>
          <Button
            label={event.closes_at ? 'Change closing time' : 'Set closing time'}
            variant="secondary"
            onPress={() => {
              reset();
              setEditing(true);
            }}
          />
          <Button label="Close sign-ups" variant="secondary" onPress={() => setConfirming(true)} />
        </View>
      )}

      <ConfirmDialog
        visible={confirming}
        title="Close sign-ups now?"
        message={`${
          event.waitlist.length > 0 ? `${waiting(event.waitlist.length)} will not get a place.` : 'Nobody else can sign up.'
        } You can reopen sign-ups until the event is over.`}
        confirmLabel={close.isPending ? 'Closing…' : 'Close now'}
        busy={busy}
        onConfirm={closeNow}
        onClose={() => setConfirming(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: Spacing.three },
  wide: { width: '100%' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
});
