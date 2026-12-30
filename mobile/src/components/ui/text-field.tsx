import { StyleSheet, TextInput, type TextInputProps } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { Field } from './field';

type TextFieldProps = Omit<TextInputProps, 'style'> & { label: string; error?: string };

export function TextField({ label, error, ...input }: TextFieldProps) {
  const theme = useTheme();

  return (
    <Field label={label} error={error}>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={theme.textSecondary}
        style={[styles.input, { color: theme.text, borderColor: error ? theme.danger : theme.border }]}
        {...input}
      />
    </Field>
  );
}

const styles = StyleSheet.create({
  input: {
    minHeight: 44,
    borderWidth: 1,
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.three,
    fontSize: 16,
  },
});
