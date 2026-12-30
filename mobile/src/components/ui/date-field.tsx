import type { DateFieldProps } from './date-field.types';
import { TextField } from './text-field';

export function DateField({ label, value, onChange, error }: DateFieldProps) {
  return (
    <TextField
      label={label}
      value={value}
      onChangeText={onChange}
      error={error}
      placeholder="YYYY-MM-DD"
      keyboardType="numbers-and-punctuation"
      autoCorrect={false}
    />
  );
}
