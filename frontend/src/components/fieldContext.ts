import { createContext, useContext } from 'react';

/**
 * Internal context shared by `Field` and the form controls it wraps
 * (`Input`, `Textarea`, `Select`). It wires up `id`, `aria-invalid`,
 * `aria-describedby` and `aria-required` automatically, while explicit props
 * on the control always win.
 */
export interface FieldControlContextValue {
  /** id applied to the control when it does not receive an explicit `id` */
  controlId?: string;
  /** space-separated ids of the error/hint text rendered by the enclosing Field */
  describedBy?: string;
  /** true when the enclosing Field is currently showing an error */
  invalid?: boolean;
  /** true when the enclosing Field is marked required */
  required?: boolean;
}

export const FieldControlContext = createContext<FieldControlContextValue | null>(null);

export function useFieldControl(): FieldControlContextValue | null {
  return useContext(FieldControlContext);
}

/**
 * Merge an explicit `aria-describedby` value with the ids contributed by the
 * enclosing `Field`. Explicit ids come first; duplicates are removed.
 */
export function mergeDescribedBy(
  explicit: string | undefined,
  fromField: string | undefined,
): string | undefined {
  if (!explicit) return fromField || undefined;
  if (!fromField) return explicit;
  const ids = `${explicit} ${fromField}`.trim().split(/\s+/);
  return Array.from(new Set(ids)).join(' ');
}
