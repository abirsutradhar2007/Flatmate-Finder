import { X } from '@phosphor-icons/react'
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'

const sizeClasses = {
  sm: 'size-10 text-sm rounded-xl',
  md: 'size-12 text-base rounded-2xl',
  lg: 'size-14 text-lg rounded-2xl',
  xl: 'size-24 text-2xl rounded-3xl sm:size-28 sm:text-3xl',
}

function getInitials(name) {
  if (typeof name !== 'string') {
    return 'F'
  }
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) {
    return 'F'
  }
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase()
  }
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

export default function ProfileAvatar({
  src,
  name,
  size = 'md',
  zoomable = true,
  className = '',
}) {
  const [failedSrc, setFailedSrc] = useState(null)
  const [isZoomOpen, setIsZoomOpen] = useState(false)
  const validSrc = typeof src === 'string' && src.trim().length > 0 && failedSrc !== src
    ? src.trim()
    : null
  const dimensions = sizeClasses[size] ?? sizeClasses.md
  const label = name ? `${name}'s profile photo` : 'Profile photo'

  useEffect(() => {
    if (!isZoomOpen) {
      return undefined
    }
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setIsZoomOpen(false)
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isZoomOpen])

  if (!validSrc) {
    return (
      <div
        aria-label={label}
        className={`grid shrink-0 select-none place-items-center border border-accent/15 bg-gradient-to-br from-primary to-surface font-bold text-accent shadow-sm ${dimensions} ${className}`}
        role="img"
      >
        {getInitials(name)}
      </div>
    )
  }

  if (!zoomable) {
    return (
      <img
        alt={label}
        className={`shrink-0 border border-accent/15 bg-surface/50 object-cover shadow-sm ${dimensions} ${className}`}
        onError={() => setFailedSrc(src)}
        src={validSrc}
      />
    )
  }

  return (
    <>
      <button
        aria-label={`View ${label}`}
        className={`group/avatar relative shrink-0 overflow-hidden border border-accent/15 bg-surface/50 p-0 shadow-sm transition-transform duration-200 hover:scale-105 hover:border-accent/35 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${dimensions} ${className}`}
        onClick={(event) => {
          event.preventDefault()
          event.stopPropagation()
          setIsZoomOpen(true)
        }}
        title="Click to view full photo"
        type="button"
      >
        <img
          alt={label}
          className="h-full w-full object-cover transition-opacity duration-200 group-hover/avatar:opacity-90"
          onError={() => setFailedSrc(src)}
          src={validSrc}
        />
      </button>

      {isZoomOpen && typeof document !== 'undefined' && createPortal(
        <div
          aria-label={label}
          aria-modal="true"
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#23100e]/80 p-6 backdrop-blur-md"
          onClick={() => setIsZoomOpen(false)}
          role="dialog"
        >
          <button
            aria-label="Close full photo"
            className="absolute right-5 top-5 grid size-11 place-items-center rounded-full border border-white/20 bg-white/10 text-white backdrop-blur-sm transition-colors hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            onClick={(event) => {
              event.stopPropagation()
              setIsZoomOpen(false)
            }}
            type="button"
          >
            <X aria-hidden="true" size={22} weight="bold" />
          </button>

          <div
            className="animate-zoom-in flex flex-col items-center gap-4"
            onClick={(event) => event.stopPropagation()}
          >
            <img
              alt={label}
              className="aspect-square w-[min(22rem,82vw)] rounded-full border-4 border-white/90 bg-background object-cover shadow-2xl sm:w-[min(26rem,80vw)]"
              onError={() => {
                setFailedSrc(src)
                setIsZoomOpen(false)
              }}
              src={validSrc}
            />
            {name && (
              <p className="rounded-full bg-white/12 px-4 py-1.5 font-display text-lg font-medium text-background backdrop-blur-sm">
                {name}
              </p>
            )}
          </div>
        </div>,
        document.body,
      )}
    </>
  )
}
