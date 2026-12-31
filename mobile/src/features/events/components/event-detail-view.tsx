import { useState } from 'react';
import { View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Notice } from '@/components/ui/notice';
import { Spacing } from '@/constants/theme';
import { formatEventDate } from '@/lib/format-date';
import { formatMoment } from '@/lib/local-time';

import { availabilityLabel } from '../availability';
import { useCancelSignup } from '../queries';
import type { CancelResult, EventDetail, Signup } from '../types';
import { ChangeCapacityForm } from './change-capacity-form';
import { ClosingForm } from './closing-form';
import { SignUpForm } from './sign-up-form';
import { SignupList } from './signup-list';

type Message = { tone: 'success' | 'warning'; text: string };
type Result = { title: string; message: string };

/** `before` is the event as it was when the form was sent. */
function signedUpMessage(signup: Signup, event: EventDetail, before: EventDetail | null): Message {
  const position = event.waitlist.findIndex((waiting) => waiting.id === signup.id) + 1;
  if (position > 0) return { tone: 'warning', text: `You're number ${position} on the waitlist.` };

  const isIn: Message = { tone: 'success', text: `You're in, ${signup.name}. Your place is confirmed.` };
  if (event.confirmed.some((person) => person.id === signup.id)) return isIn;

  // Closing ends the waitlist, so anyone still on it has missed out.
  if (!event.is_open && signup.status === 'waitlisted') {
    return { tone: 'warning', text: `Sign-ups have closed, and ${signup.name} did not get a place.` };
  }

  // On neither list. If the lists have been refreshed since, the person has been removed.
  if (event !== before) return { tone: 'warning', text: `${signup.name} is no longer signed up for this event.` };

  // Otherwise the refresh failed, and the server's answer is the newest thing we know.
  return signup.status === 'confirmed' ? isIn : { tone: 'warning', text: "You're on the waitlist." };
}

function cancelledResult({ cancelled, promoted }: CancelResult): Result {
  const message = `${cancelled.name}'s sign-up is cancelled.`;
  return {
    title: 'Sign-up cancelled',
    message: promoted ? `${message} ${promoted.name} now has a confirmed place.` : message,
  };
}

export function EventDetailView({ event }: { event: EventDetail }) {
  const [signedUp, setSignedUp] = useState<Signup | null>(null);
  const [beforeSignUp, setBeforeSignUp] = useState<EventDetail | null>(null);
  const [toCancel, setToCancel] = useState<Signup | null>(null);
  const [cancelResult, setCancelResult] = useState<Result | null>(null);
  const cancelSignup = useCancelSignup();

  const message = signedUp ? signedUpMessage(signedUp, event, beforeSignUp) : null;

  const confirmCancel = () => {
    if (!toCancel || cancelSignup.isPending) return;
    cancelSignup.mutate(toCancel.id, {
      onSuccess: (result) => {
        setSignedUp(null);
        setCancelResult(cancelledResult(result));
      },
      onError: (error) => setCancelResult({ title: 'Not cancelled', message: error.message }),
    });
  };

  const closeDialog = () => {
    setToCancel(null);
    setCancelResult(null);
  };

  const onCancel = event.is_past ? undefined : setToCancel;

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
        {event.is_open && event.closes_at ? (
          <ThemedText type="small">Sign-ups close at {formatMoment(event.closes_at)}</ThemedText>
        ) : null}
      </View>

      {event.is_past ? (
        <ThemedText>This event has already taken place, so the lists can no longer change.</ThemedText>
      ) : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two }}>
          {event.is_open ? <ChangeCapacityForm event={event} /> : null}
          <ClosingForm event={event} />
        </View>
      )}

      {event.is_open ? (
        <SignUpForm
          event={event}
          onSubmit={() => {
            setSignedUp(null);
            setBeforeSignUp(event);
          }}
          onSignedUp={setSignedUp}
        />
      ) : null}

      {message ? <Notice tone={message.tone} message={message.text} /> : null}

      <SignupList title="Confirmed" emptyText="Nobody has signed up yet." signups={event.confirmed} onCancel={onCancel} />
      {event.is_open ? (
        <SignupList title="Waitlist" emptyText="Nobody is waiting." signups={event.waitlist} numbered onCancel={onCancel} />
      ) : null}

      <ConfirmDialog
        visible={toCancel !== null}
        title="Cancel this sign-up?"
        message={`${toCancel?.name ?? 'This person'} will lose their place. ${
          event.is_open
            ? 'Signing up again means joining the back of the queue.'
            : 'Sign-ups are closed, so nobody will take it and they cannot sign up again.'
        }`}
        confirmLabel={cancelSignup.isPending ? 'Cancelling…' : 'Cancel sign-up'}
        busy={cancelSignup.isPending}
        onConfirm={confirmCancel}
        result={cancelResult}
        onClose={closeDialog}
      />
    </>
  );
}
