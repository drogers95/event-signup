import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';

import { formErrors } from '../form-errors';
import { useSignUp } from '../queries';
import type { EventDetail, Signup } from '../types';

type SignUpFormProps = {
  event: EventDetail;
  /** A new attempt has started, so any earlier message is out of date. */
  onSubmit: () => void;
  onSignedUp: (signup: Signup) => void;
};

export function SignUpForm({ event, onSubmit, onSignedUp }: SignUpFormProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const signUp = useSignUp(event.id);
  const errors = formErrors(signUp.error);

  const submit = () => {
    if (signUp.isPending) return;
    onSubmit();
    signUp.mutate(
      { name, email },
      {
        onSuccess: (signup) => {
          setName('');
          setEmail('');
          onSignedUp(signup);
        },
      },
    );
  };

  const label = event.places_left > 0 ? 'Sign up' : 'Join waitlist';

  return (
    <View style={styles.form}>
      <TextField
        label="Your name"
        value={name}
        onChangeText={setName}
        error={errors.field('name')}
        autoComplete="name"
        maxLength={120}
      />
      <TextField
        label="Email"
        value={email}
        onChangeText={setEmail}
        error={errors.field('email')}
        autoComplete="email"
        autoCapitalize="none"
        inputMode="email"
        maxLength={255}
        onSubmitEditing={submit}
      />
      {errors.form ? <Notice tone="danger" message={errors.form} /> : null}
      <Button label={signUp.isPending ? 'Sending…' : label} disabled={signUp.isPending} onPress={submit} />
    </View>
  );
}

const styles = StyleSheet.create({ form: { gap: Spacing.three } });
