export type DateFieldProps = {
  label: string;
  /** 'YYYY-MM-DD', or '' when empty */
  value: string;
  onChange: (value: string) => void;
  error?: string;
};

/** With `timeOnly` the value is 'HH:MM', otherwise a date and time. */
export type DateTimeFieldProps = DateFieldProps & { timeOnly?: boolean };
