import { useLocation } from 'react-router-dom'
import SuccessMessage from './ui/SuccessMessage.jsx'

export default function PagePlaceholder({ children, description, title }) {
  const location = useLocation()

  return (
    <section className="space-y-6">
      {location.state?.success && (
        <SuccessMessage>{location.state.success}</SuccessMessage>
      )}
      <header className="space-y-2">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-text-secondary">
          Flatmate Finder
        </p>
        <h1 className="text-3xl font-bold tracking-tight text-accent sm:text-4xl">{title}</h1>
        <p className="max-w-2xl text-base leading-7 text-text-secondary">{description}</p>
      </header>
      <div className="rounded-card border border-accent/10 bg-surface p-5 shadow-panel sm:p-8">
        <p className="font-semibold text-accent">App foundation ready</p>
        <p className="mt-2 text-sm leading-6 text-text-secondary">
          This route is in place. Its feature interface will be added in a later stage.
        </p>
        {children}
      </div>
    </section>
  )
}
