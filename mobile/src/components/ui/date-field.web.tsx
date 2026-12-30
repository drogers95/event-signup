import { Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';

import type { DateFieldProps } from './date-field.types';
import { Field } from './field';

/** The browser's own date picker. */
export function DateField({ label, value, onChange, error }: DateFieldProps) {
  const theme = useTheme();
  const colorScheme = useColorScheme();

  return (
    <Field label={label} error={error}>
      <input
        type="date"
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        style={{
          minHeight: 44,
          boxSizing: 'border-box',
          border: `1px solid ${error ? theme.danger : theme.border}`,
          borderRadius: Spacing.two,
          padding: `0 ${Spacing.three}px`,
          font: '16px system-ui, sans-serif',
          color: theme.text,
          background: 'transparent',
          colorScheme: colorScheme === 'dark' ? 'dark' : 'light',
        }}
      />
    </Field>
  );
}
