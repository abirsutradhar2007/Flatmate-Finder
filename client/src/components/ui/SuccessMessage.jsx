export default function SuccessMessage({ children, className = '' }) {
  return (
    <div
      className={`rounded-xl border border-success/30 bg-white px-4 py-3 text-sm font-medium text-success ${className}`}
      role="status"
    >
      {children}
    </div>
  )
}
