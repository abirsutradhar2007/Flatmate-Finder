export default function LoadingIndicator({ label = 'Loading', fullScreen = true }) {
  const layout = fullScreen
    ? 'grid min-h-screen place-items-center bg-background p-6'
    : 'flex min-h-32 items-center justify-center p-6'

  return (
    <div className={layout} role="status" aria-live="polite">
      <div className="flex items-center gap-3 text-sm font-semibold text-accent">
        <span
          aria-hidden="true"
          className="size-5 animate-spin rounded-full border-2 border-accent/25 border-t-accent"
        />
        {label}
      </div>
    </div>
  )
}
