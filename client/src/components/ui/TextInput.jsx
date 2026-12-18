import { useId } from 'react'

export default function TextInput({
  error,
  helperText,
  id,
  label,
  required = false,
  ...props
}) {
  const generatedId = useId()
  const inputId = id ?? generatedId
  const descriptionId = error
    ? `${inputId}-error`
    : helperText
      ? `${inputId}-description`
      : undefined

  return (
    <div className="grid gap-1.5">
      <label className="text-sm font-semibold text-accent" htmlFor={inputId}>
        {label}
        {required && <span aria-hidden="true" className="ml-1 text-error">*</span>}
      </label>
      <input
        aria-describedby={descriptionId}
        aria-invalid={Boolean(error)}
        className={`min-h-11 w-full rounded-xl border bg-white/70 px-3.5 py-2.5 text-base text-text-primary outline-none transition focus-visible:border-accent focus-visible:ring-2 focus-visible:ring-accent/25 disabled:cursor-not-allowed disabled:bg-disabled disabled:text-disabled-text ${error ? 'border-error' : 'border-input-border'}`}
        id={inputId}
        required={required}
        {...props}
      />
      {error && (
        <p className="text-sm font-medium text-error" id={`${inputId}-error`}>
          {error}
        </p>
      )}
      {!error && helperText && (
        <p className="text-sm text-text-secondary" id={`${inputId}-description`}>
          {helperText}
        </p>
      )}
    </div>
  )
}
