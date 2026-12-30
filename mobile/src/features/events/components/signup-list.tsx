import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import type { Signup } from '../types';

type SignupListProps = {
  title: string;
  emptyText: string;
  signups: Signup[];
  /** Show each person's place in the queue. */
  numbered?: boolean;
  /** Left out when the event is closed. */
  onCancel?: (signup: Signup) => void;
};

export function SignupList({ title, emptyText, signups, numbered, onCancel }: SignupListProps) {
  const theme = useTheme();

  return (
    <View style={styles.list}>
      <ThemedText accessibilityRole="header" style={styles.title}>
        {title} ({signups.length})
      </ThemedText>
      {signups.length === 0 ? <ThemedText themeColor="textSecondary">{emptyText}</ThemedText> : null}
      {signups.map((signup, index) => (
        <View key={signup.id} style={[styles.row, { backgroundColor: theme.backgroundElement }]}>
          <View style={styles.person}>
            <ThemedText>{numbered ? `${index + 1}. ${signup.name}` : signup.name}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {signup.email_masked}
            </ThemedText>
          </View>
          {onCancel ? (
            <Button
              label="Cancel"
              variant="secondary"
              accessibilityLabel={`Cancel ${signup.name}'s sign-up`}
              onPress={() => onCancel(signup)}
            />
          ) : null}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: Spacing.two },
  title: { fontSize: 20, fontWeight: 700 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.three,
    borderRadius: Spacing.two,
  },
  person: { flex: 1 },
});
