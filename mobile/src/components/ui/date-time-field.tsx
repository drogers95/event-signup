import type { DateTimeFieldProps } from './date-field.types';
import { TextField } from './text-field';

/** A date and time, or only a time, on this device's clock. */
export function DateTimeField({ label, value, onChange, error, timeOnly }: DateTimeFieldProps) {
  return (
    <TextField
      label={label}
      value={value}
      onChangeText={onChange}
      error={error}
      placeholder={timeOnly ? 'HH:MM' : 'YYYY-MM-DD HH:MM'}
      keyboardType="numbers-and-punctuation"
      autoCorrect={false}
    />
  );
}
