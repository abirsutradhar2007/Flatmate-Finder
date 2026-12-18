const variants = {
  primary: 'bg-cta text-cta-ink hover:bg-cta-hover',
  secondary: 'border border-accent/30 bg-primary text-accent hover:bg-primary/70',
  outline: 'border border-input-border bg-transparent text-accent hover:bg-surface',
  danger: 'bg-error text-white hover:bg-accent-hover',
}

export default function Button({
  children,
  className = '',
  disabled = false,
  type = 'button',
  variant = 'primary',
  ...props
}) {
  return (
    <button
      className={`inline-flex min-h-11 items-center justify-center rounded-xl px-5 py-2.5 text-sm font-semibold shadow-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:bg-disabled disabled:text-disabled-text disabled:shadow-none ${variants[variant] ?? variants.primary} ${className}`}
      disabled={disabled}
      type={type}
      {...props}
    >
      {children}
    </button>
  )
}
