import type { SelectHTMLAttributes } from 'react';
import { CaretDown } from '@phosphor-icons/react';
import { mergeDescribedBy, useFieldControl } from './fieldContext';
import { inputBaseClass, inputErrorClass } from './inputStyles';

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  error?: boolean;
}

export function Select({
  className = '',
  error,
  children,
  id,
  'aria-describedby': ariaDescribedBy,
  'aria-invalid': ariaInvalid,
  'aria-required': ariaRequired,
  ...props
}: SelectProps) {
  const field = useFieldControl();
  const resolvedId = id ?? field?.controlId;
  const describedBy = mergeDescribedBy(ariaDescribedBy, field?.describedBy);
  const invalid = ariaInvalid ?? (error || field?.invalid || undefined);
  const required = ariaRequired ?? (field?.required || undefined);

  return (
    <div className="relative">
      <select
        id={resolvedId}
        aria-invalid={invalid}
        aria-describedby={describedBy}
        aria-required={required}
        className={`${inputBaseClass} appearance-none pr-9 cursor-pointer ${inputErrorClass(error || field?.invalid)} ${className}`}
        {...props}
      >
        {children}
      </select>
      <CaretDown
        size={14}
        weight="bold"
        aria-hidden="true"
        className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500"
      />
    </div>
  );
}
