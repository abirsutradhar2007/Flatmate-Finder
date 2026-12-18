export default function ErrorMessage({ children, className = '' }) {
  return (
    <div
      className={`rounded-xl border border-error/30 bg-white px-4 py-3 text-sm font-medium text-error ${className}`}
      role="alert"
    >
      {children}
    </div>
  )
}
