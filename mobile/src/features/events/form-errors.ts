import { ApiError } from '@/lib/api-client';

/** Splits a failed request into messages for each field and one for the top of the form. */
export function formErrors(error: Error | null) {
  const fields = error instanceof ApiError ? error.fieldErrors : {};
  const hasFieldErrors = Object.keys(fields).length > 0;

  return {
    field: (name: string): string | undefined => fields[name]?.[0],
    form: error && !hasFieldErrors ? error.message : null,
  };
}
