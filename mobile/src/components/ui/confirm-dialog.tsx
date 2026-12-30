import { Modal, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { Button } from './button';

type ConfirmDialogProps = {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  busy?: boolean;
  /** Once set, the question is replaced by the outcome, so it is seen wherever the page is scrolled. */
  result?: { title: string; message: string } | null;
  onConfirm: () => void;
  onClose: () => void;
};

/** Used in place of Alert.alert(), which does nothing in react-native-web. */
export function ConfirmDialog(props: ConfirmDialogProps) {
  const theme = useTheme();

  return (
    <Modal visible={props.visible} transparent animationType="none" onRequestClose={props.onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.dialog, { backgroundColor: theme.background, borderColor: theme.border }]}>
          <ThemedText accessibilityRole="header" style={styles.title}>
            {props.result?.title ?? props.title}
          </ThemedText>
          <ThemedText accessibilityLiveRegion="polite">{props.result?.message ?? props.message}</ThemedText>
          <View style={styles.actions}>
            {props.result ? (
              <Button label="Done" onPress={props.onClose} />
            ) : (
              <>
                <Button label="Go back" variant="secondary" onPress={props.onClose} />
                <Button label={props.confirmLabel} variant="danger" disabled={props.busy} onPress={props.onConfirm} />
              </>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.three,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  dialog: {
    width: '100%',
    maxWidth: 420,
    borderWidth: 1,
    borderRadius: Spacing.three,
    padding: Spacing.four,
    gap: Spacing.three,
  },
  title: { fontSize: 20, fontWeight: 700 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', flexWrap: 'wrap', gap: Spacing.two },
});
