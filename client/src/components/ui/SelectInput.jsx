import { useId } from 'react'

export default function SelectInput({
  children,
  error,
  id,
  label,
  required = false,
  ...props
}) {
  const generatedId = useId()
  const selectId = id ?? generatedId

  return (
    <div className="grid gap-1.5">
      <label className="text-sm font-semibold text-accent" htmlFor={selectId}>
        {label}
        {required && <span aria-hidden="true" className="ml-1 text-error">*</span>}
      </label>
      <select
        aria-describedby={error ? `${selectId}-error` : undefined}
        aria-invalid={Boolean(error)}
        className={`min-h-11 w-full rounded-xl border bg-white/70 px-3.5 py-2.5 text-base text-text-primary outline-none transition focus-visible:border-accent focus-visible:ring-2 focus-visible:ring-accent/25 disabled:cursor-not-allowed disabled:bg-disabled disabled:text-disabled-text ${error ? 'border-error' : 'border-input-border'}`}
        id={selectId}
        required={required}
        {...props}
      >
        {children}
      </select>
      {error && (
        <p className="text-sm font-medium text-error" id={`${selectId}-error`}>
          {error}
        </p>
      )}
    </div>
  )
}
