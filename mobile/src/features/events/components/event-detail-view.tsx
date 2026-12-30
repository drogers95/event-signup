import { useState } from 'react';
import { View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Notice } from '@/components/ui/notice';
import { Spacing } from '@/constants/theme';
import { formatEventDate } from '@/lib/format-date';

import { availabilityLabel } from '../availability';
import { useCancelSignup } from '../queries';
import type { CancelResult, EventDetail, Signup } from '../types';
import { SignUpForm } from './sign-up-form';
import { SignupList } from './signup-list';

type Message = { tone: 'success' | 'warning' | 'danger'; text: string };

function signedUpMessage(signup: Signup, event: EventDetail): Message {
  // The server decides the status: the last place may have gone while the person was typing.
  // Someone on the waitlist may also be promoted while this message is on screen.
  if (signup.status === 'confirmed' || event.confirmed.some((person) => person.id === signup.id)) {
    return { tone: 'success', text: `You're in, ${signup.name}. Your place is confirmed.` };
  }
  const position = event.waitlist.findIndex((waiting) => waiting.id === signup.id) + 1;
  return {
    tone: 'warning',
    text: position > 0 ? `You're number ${position} on the waitlist.` : "You're on the waitlist.",
  };
}

function cancelledMessage({ cancelled, promoted }: CancelResult): Message {
  const text = `${cancelled.name}'s sign-up is cancelled.`;
  return { tone: 'success', text: promoted ? `${text} ${promoted.name} now has a confirmed place.` : text };
}

export function EventDetailView({ event }: { event: EventDetail }) {
  const [signedUp, setSignedUp] = useState<Signup | null>(null);
  const [toCancel, setToCancel] = useState<Signup | null>(null);
  const [cancelMessage, setCancelMessage] = useState<Message | null>(null);
  const cancelSignup = useCancelSignup();

  const message = signedUp ? signedUpMessage(signedUp, event) : cancelMessage;

  const confirmCancel = () => {
    if (!toCancel || cancelSignup.isPending) return;
    cancelSignup.mutate(toCancel.id, {
      onSuccess: (result) => setCancelMessage(cancelledMessage(result)),
      onError: (error) => setCancelMessage({ tone: 'danger', text: error.message }),
      onSettled: () => {
        setSignedUp(null);
        setToCancel(null);
      },
    });
  };

  const onCancel = event.is_open ? setToCancel : undefined;

  return (
    <>
      <View style={{ gap: Spacing.one }}>
        <ThemedText type="subtitle" accessibilityRole="header">
          {event.name}
        </ThemedText>
        <ThemedText themeColor="textSecondary">{formatEventDate(event.date)}</ThemedText>
        <ThemedText type="smallBold">
          {availabilityLabel(event)} · Capacity {event.capacity}
        </ThemedText>
      </View>

      {message ? <Notice tone={message.tone} message={message.text} /> : null}

      {event.is_open ? (
        <SignUpForm event={event} onSignedUp={setSignedUp} />
      ) : (
        <ThemedText>This event has already taken place, so the lists can no longer change.</ThemedText>
      )}

      <SignupList title="Confirmed" emptyText="Nobody has signed up yet." signups={event.confirmed} onCancel={onCancel} />
      <SignupList title="Waitlist" emptyText="Nobody is waiting." signups={event.waitlist} numbered onCancel={onCancel} />

      <ConfirmDialog
        visible={toCancel !== null}
        title="Cancel this sign-up?"
        message={`${toCancel?.name ?? 'This person'} will lose their place. Signing up again means joining the back of the queue.`}
        confirmLabel={cancelSignup.isPending ? 'Cancelling…' : 'Cancel sign-up'}
        busy={cancelSignup.isPending}
        onConfirm={confirmCancel}
        onClose={() => setToCancel(null)}
      />
    </>
  );
}
