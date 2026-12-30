import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type NoticeProps = { tone: 'success' | 'warning' | 'danger'; message: string };

export function Notice({ tone, message }: NoticeProps) {
  const theme = useTheme();

  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={[styles.notice, { borderColor: theme[tone] }]}>
      <ThemedText themeColor={tone}>{message}</ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  notice: { borderWidth: 1, borderRadius: Spacing.two, padding: Spacing.three },
});
