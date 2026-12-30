export type DateFieldProps = {
  label: string;
  /** 'YYYY-MM-DD', or '' when empty */
  value: string;
  onChange: (value: string) => void;
  error?: string;
};
