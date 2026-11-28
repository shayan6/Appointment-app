import type { HTMLAttributes } from 'react';

export interface UiTextFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint?: string;
  /** Shown under the field, which is then marked invalid */
  error?: string;
  /** A textarea instead of a one-line input */
  multiline?: boolean;
  type?: 'text' | 'tel';
  inputMode?: HTMLAttributes<HTMLInputElement>['inputMode'];
  autoComplete?: string;
  /** "ltr" for phone numbers, which read left to right on the Urdu page too */
  dir?: 'ltr' | 'rtl';
  maxLength?: number;
}

/** A labelled text input with an optional hint and error, linked for screen readers. */
export function UiTextField({
  id,
  label,
  value,
  onChange,
  hint,
  error,
  multiline = false,
  type = 'text',
  inputMode,
  autoComplete,
  dir,
  maxLength,
}: UiTextFieldProps) {
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;
  const className = `mt-1 w-full rounded-lg border bg-white px-3 py-3 text-base outline-none focus:ring-2 focus:ring-teal-600 ${
    error ? 'border-red-600' : 'border-neutral-300'
  } ${dir === 'ltr' ? 'rtl:text-right' : ''}`;

  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium">
        {label}
      </label>
      {multiline ? (
        <textarea
          id={id}
          value={value}
          rows={3}
          maxLength={maxLength}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          onChange={(event) => onChange(event.target.value)}
          className={className}
        />
      ) : (
        <input
          id={id}
          type={type}
          value={value}
          inputMode={inputMode}
          autoComplete={autoComplete}
          dir={dir}
          maxLength={maxLength}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          onChange={(event) => onChange(event.target.value)}
          className={className}
        />
      )}
      {hint && (
        <p id={hintId} className="mt-1 text-sm text-neutral-500">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="mt-1 text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
