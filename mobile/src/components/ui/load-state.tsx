import { ActivityIndicator, View } from 'react-native';

import { Spacing } from '@/constants/theme';

import { Button } from './button';
import { Notice } from './notice';

/** What to show while there is no data yet: a spinner, or the error with a way to retry. */
export function LoadState({ error, onRetry }: { error: Error | null; onRetry: () => void }) {
  if (!error) {
    return <ActivityIndicator accessibilityLabel="Loading" size="large" />;
  }

  return (
    <View style={{ gap: Spacing.three }}>
      <Notice tone="danger" message={error.message} />
      <Button label="Retry" onPress={onRetry} />
    </View>
  );
}
