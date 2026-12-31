import { Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';

import type { DateTimeFieldProps } from './date-field.types';
import { Field } from './field';

// Half a time must not pass for no time, or it would be ignored without a word.
const typed = (input: HTMLInputElement) => (input.validity.badInput ? 'incomplete' : input.value);

/**
 * The browser's own date and time picker, on this device's clock. It keeps its own value: a
 * half-typed time reads as empty, and writing that back would wipe what the person has typed.
 */
export function DateTimeField({ label, value, onChange, error, timeOnly }: DateTimeFieldProps) {
  const theme = useTheme();
  const colorScheme = useColorScheme();

  return (
    <Field label={label} error={error}>
      <input
        type={timeOnly ? 'time' : 'datetime-local'}
        aria-label={label}
        defaultValue={value}
        onChange={(event) => onChange(typed(event.target))}
        onBlur={(event) => onChange(typed(event.target))}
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
