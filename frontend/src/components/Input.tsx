import { useId, useMemo } from 'react';
import type { InputHTMLAttributes, ReactNode, Ref, TextareaHTMLAttributes } from 'react';
import { FieldControlContext, mergeDescribedBy, useFieldControl } from './fieldContext';
import { inputBaseClass, inputErrorClass } from './inputStyles';

export interface FieldProps {
  label?: ReactNode;
  htmlFor?: string;
  required?: boolean;
  error?: string | null;
  hint?: string;
  children: ReactNode;
  className?: string;
}

export function Field({ label, htmlFor, required, error, hint, children, className = '' }: FieldProps) {
  const reactId = useId();
  const controlId = htmlFor ?? `${reactId}-control`;
  const errorId = `${reactId}-error`;
  const hintId = `${reactId}-hint`;
  const describedBy = error ? errorId : hint ? hintId : undefined;
  const context = useMemo(
    () => ({
      controlId,
      describedBy,
      invalid: Boolean(error),
      required: Boolean(required),
    }),
    [controlId, describedBy, error, required],
  );

  return (
    <div className={`space-y-1.5 ${className}`}>
      {label && (
        <label htmlFor={controlId} className="block text-[13px] font-medium text-slate-700 dark:text-slate-300">
          {label}
          {required && (
            <span aria-hidden="true" className="text-red-500">
              {' '}*
            </span>
          )}
        </label>
      )}
      <FieldControlContext.Provider value={context}>
        {children}
        {error ? (
          <p id={errorId} role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
            {error}
          </p>
        ) : hint ? (
          <p id={hintId} className="text-xs text-slate-500 dark:text-slate-400">
            {hint}
          </p>
        ) : null}
      </FieldControlContext.Provider>
    </div>
  );
}

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  error?: boolean;
  leading?: ReactNode;
  trailing?: ReactNode;
  ref?: Ref<HTMLInputElement>;
}

export function Input({
  className = '',
  error,
  leading,
  trailing,
  ref,
  id,
  'aria-describedby': ariaDescribedBy,
  'aria-invalid': ariaInvalid,
  'aria-required': ariaRequired,
  ...props
}: InputProps) {
  const field = useFieldControl();
  const resolvedId = id ?? field?.controlId;
  const describedBy = mergeDescribedBy(ariaDescribedBy, field?.describedBy);
  const invalid = ariaInvalid ?? (error || field?.invalid || undefined);
  const required = ariaRequired ?? (field?.required || undefined);

  const input = (
    <input
      ref={ref}
      id={resolvedId}
      aria-invalid={invalid}
      aria-describedby={describedBy}
      aria-required={required}
      className={`${inputBaseClass} ${leading ? 'pl-8' : ''} ${trailing ? 'pr-10' : ''} ${inputErrorClass(error || field?.invalid)} ${className}`}
      {...props}
    />
  );
  if (leading === undefined && trailing === undefined) return input;
  return (
    <div className="relative">
      {input}
      {leading !== undefined && (
        <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm font-medium text-slate-500 dark:text-slate-400">
          {leading}
        </span>
      )}
      {trailing !== undefined && (
        <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-[13px] font-medium text-slate-500 dark:text-slate-400">
          {trailing}
        </span>
      )}
    </div>
  );
}

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  error?: boolean;
  ref?: Ref<HTMLTextAreaElement>;
}

export function Textarea({
  className = '',
  error,
  ref,
  id,
  'aria-describedby': ariaDescribedBy,
  'aria-invalid': ariaInvalid,
  'aria-required': ariaRequired,
  ...props
}: TextareaProps) {
  const field = useFieldControl();
  const resolvedId = id ?? field?.controlId;
  const describedBy = mergeDescribedBy(ariaDescribedBy, field?.describedBy);
  const invalid = ariaInvalid ?? (error || field?.invalid || undefined);
  const required = ariaRequired ?? (field?.required || undefined);

  return (
    <textarea
      ref={ref}
      id={resolvedId}
      aria-invalid={invalid}
      aria-describedby={describedBy}
      aria-required={required}
      className={`${inputBaseClass} h-auto min-h-[72px] py-2 leading-relaxed resize-none ${inputErrorClass(error || field?.invalid)} ${className}`}
      {...props}
    />
  );
}
