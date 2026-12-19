import {
  CaretLeft,
  CaretRight,
  ChatCircleDots,
  CheckCircle,
  Compass,
  HandWaving,
  HouseLine,
  Quotes,
  Sparkle,
  Star,
} from '@phosphor-icons/react'
import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet } from 'react-router-dom'

const HERO_QUOTES = [
  {
    text: 'A house is made of walls and beams; a home is built with good company, quiet mornings, and shared laughter.',
    author: 'Flatmate Living Journal',
    tag: 'Community',
  },
  {
    text: 'Matching your sleep rhythm and cleanliness habits matters just as much as splitting the rent fairly.',
    author: 'Maya R., Product Designer',
    tag: 'Compatibility',
  },
  {
    text: 'The best flatmates turn an ordinary apartment into a place you genuinely look forward to coming home to.',
    author: 'Arjun S., Software Engineer',
    tag: 'Stories',
  },
  {
    text: 'Skip the awkward broker calls. Meet people whose pace of life actually clicks with yours first.',
    author: 'Neha K., Grad Student',
    tag: 'Zero Spam',
  },
]

const MARQUEE_ITEMS = [
  'Compatibility-First Matching',
  'Zero Brokerage Fees',
  'Verified Email Accounts',
  'Private Mutual Chat',
  'Budget & City Filters',
  'Quiet Hours Aligned',
  'Student & Pro Friendly',
  'Curated Room Spotlights',
]

const HOW_IT_WORKS = [
  {
    step: '01',
    icon: HandWaving,
    title: 'Share your daily rhythm',
    description: 'Set your city, budget range, sleep schedule, and living preferences in under two minutes.',
    surface: 'bg-white/80',
  },
  {
    step: '02',
    icon: Compass,
    title: 'Discover ranked matches',
    description: 'Browse flatmates ordered by a real compatibility score so every conversation starts strong.',
    surface: 'bg-surface/65',
  },
  {
    step: '03',
    icon: ChatCircleDots,
    title: 'Connect & feel at home',
    description: 'Send a request, unlock private messaging once matched, and plan your next chapter safely.',
    surface: 'bg-primary/50',
  },
]

const COMMUNITY_QUOTES = [
  {
    quote: 'I used to dread scrolling through messy group posts. Here I matched with someone who loves Sunday coffee and keeps the kitchen spotless.',
    name: 'Ananya Patel',
    role: 'UX Researcher · Moved in 3 months ago',
    surface: 'bg-white/85',
  },
  {
    quote: 'Having a compatibility score before messaging saved me hours of awkward intros. We signed a lease within two weeks.',
    name: 'Rohan Mehta',
    role: 'Data Analyst · Found a flat in Pune',
    surface: 'bg-surface/60',
  },
  {
    quote: 'Clean, calm, and zero broker noise. It feels like a modern home community instead of a cluttered classifieds board.',
    name: 'Kabir Verma',
    role: 'Architect · Shared 2BHK host',
    surface: 'bg-primary/45',
  },
]

function scrollToAuthCard() {
  const el = document.getElementById('auth-card')
  if (el) {
    el.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }
}

export default function PublicLayout() {
  const [activeQuoteIndex, setActiveQuoteIndex] = useState(0)
  const [isPaused, setIsPaused] = useState(false)

  useEffect(() => {
    if (isPaused) {
      return undefined
    }
    const timer = setInterval(() => {
      setActiveQuoteIndex((current) => (current + 1) % HERO_QUOTES.length)
    }, 6000)
    return () => clearInterval(timer)
  }, [isPaused])

  const activeQuote = HERO_QUOTES[activeQuoteIndex]

  function handlePrevQuote() {
    setActiveQuoteIndex((current) => (current - 1 + HERO_QUOTES.length) % HERO_QUOTES.length)
  }

  function handleNextQuote() {
    setActiveQuoteIndex((current) => (current + 1) % HERO_QUOTES.length)
  }

  return (
    <div className="relative min-h-screen overflow-x-clip text-text-primary">
      {/* Ambient soft organic background shapes */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -left-28 -top-24 h-96 w-96 rounded-full bg-primary/55 blur-3xl" />
        <div className="absolute -right-24 top-12 h-[28rem] w-[28rem] rounded-full bg-cta/25 blur-3xl" />
        <div className="absolute left-1/3 top-[38rem] h-80 w-80 rounded-full bg-surface/55 blur-3xl" />
      </div>

      {/* Top Sticky Navbar */}
      <header className="sticky top-0 z-30 border-b border-accent/10 bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
          <Link
            className="inline-flex items-center gap-2.5 rounded-xl text-accent focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
            to="/"
          >
            <span className="grid size-10 place-items-center rounded-xl bg-gradient-to-br from-accent to-accent-hover font-display text-lg font-bold text-background shadow-sm">
              F
            </span>
            <div className="flex flex-col leading-none">
              <span className="text-base font-extrabold tracking-tight text-accent sm:text-lg">
                Flatmate Finder
              </span>
              <span className="mt-0.5 hidden text-[0.68rem] font-semibold uppercase tracking-[0.14em] text-text-secondary sm:block">
                Smart Co-Living
              </span>
            </div>
          </Link>

          <nav aria-label="Page sections" className="hidden items-center gap-7 md:flex">
            <a
              className="text-sm font-semibold text-text-secondary transition-colors hover:text-accent"
              href="#how-it-works"
            >
              How it works
            </a>
            <a
              className="text-sm font-semibold text-text-secondary transition-colors hover:text-accent"
              href="#stories"
            >
              Quotes &amp; Stories
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <NavLink
              className={({ isActive }) => (
                `rounded-xl px-3.5 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                  isActive
                    ? 'bg-primary text-accent'
                    : 'text-text-secondary hover:bg-white/60 hover:text-accent'
                }`
              )}
              onClick={scrollToAuthCard}
              to="/login"
            >
              Sign in
            </NavLink>
          </div>
        </div>
      </header>

      <main className="relative z-10">
        {/* Hero Split Section */}
        <section className="mx-auto grid max-w-7xl items-start gap-10 px-4 pb-14 pt-8 sm:px-6 md:pt-12 lg:grid-cols-12 lg:gap-12 lg:px-8 lg:pb-20 lg:pt-14">
          {/* Left Showcase Column */}
          <div className="animate-fade-up space-y-6 lg:col-span-7 lg:pr-4">
            <div className="inline-flex items-center gap-2 rounded-full border border-accent/15 bg-white/75 px-3.5 py-1.5 text-xs font-bold uppercase tracking-[0.12em] text-accent shadow-sm backdrop-blur-sm">
              <Sparkle aria-hidden="true" className="text-cta-ink" size={14} weight="fill" />
              <span>Find a flatmate who feels like home</span>
            </div>

            <div className="space-y-4">
              <h1 className="font-display text-4xl font-semibold leading-[1.08] tracking-tight text-accent sm:text-5xl lg:text-[3.5rem]">
                Good living starts with the{' '}
                <span className="relative inline-block">
                  <span className="relative z-10">right roommate.</span>
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-1 -z-0 h-3 rounded-full bg-primary/90 sm:h-4"
                  />
                </span>
              </h1>
              <p className="max-w-xl text-base leading-7 text-text-secondary sm:text-lg">
                Match by budget, city, sleep schedule, and daily habits — then chat privately before sharing a single key.
              </p>
            </div>

            {/* Editorial Hero Image Card with floating glass ad-badge */}
            <div className="group relative overflow-hidden rounded-[1.75rem] border border-accent/12 bg-white/60 shadow-[var(--shadow-panel)]">
              <div className="aspect-[16/9] w-full overflow-hidden bg-surface/60 sm:aspect-[2/1]">
                <img
                  alt="Two friendly young roommates relaxing in a sunlit modern shared living room over coffee"
                  className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                  src="/images/hero-living-room.jpg"
                />
              </div>
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#3a1a16]/65 via-[#3a1a16]/10 to-transparent"
              />
              {/* Floating spotlight pills */}
              <div className="absolute inset-x-4 bottom-4 flex flex-wrap items-end justify-between gap-3">
                <div className="rounded-2xl border border-white/30 bg-white/90 px-3.5 py-2.5 shadow-md backdrop-blur-md">
                  <p className="flex items-center gap-1.5 text-[0.7rem] font-bold uppercase tracking-[0.12em] text-success">
                    <CheckCircle aria-hidden="true" size={14} weight="fill" />
                    Lifestyle Verified
                  </p>
                  <p className="mt-0.5 text-sm font-bold text-accent">
                    Compatibility Score Matching
                  </p>
                </div>
                <div className="hidden items-center gap-2 rounded-full border border-white/30 bg-accent/90 px-3.5 py-2 text-xs font-semibold text-background shadow-md backdrop-blur-md sm:flex">
                  <HouseLine aria-hidden="true" size={15} weight="duotone" />
                  <span>Zero broker spam · Free to join</span>
                </div>
              </div>
            </div>

            {/* Interactive Rotating Quote Spotlight */}
            <article
              aria-label="Featured living quote"
              className="rounded-2xl border border-accent/12 bg-white/75 p-5 shadow-sm backdrop-blur-md transition-colors hover:bg-white/90"
              onMouseEnter={() => setIsPaused(true)}
              onMouseLeave={() => setIsPaused(false)}
            >
              <div className="flex items-start gap-3.5">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/80 text-accent">
                  <Quotes aria-hidden="true" size={22} weight="fill" />
                </span>
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-surface/80 px-2.5 py-0.5 text-[0.68rem] font-bold uppercase tracking-[0.12em] text-accent">
                      {activeQuote.tag}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        aria-label="Previous quote"
                        className="grid size-7 place-items-center rounded-full border border-accent/15 text-text-secondary transition-colors hover:bg-primary hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                        onClick={handlePrevQuote}
                        type="button"
                      >
                        <CaretLeft aria-hidden="true" size={14} weight="bold" />
                      </button>
                      <button
                        aria-label="Next quote"
                        className="grid size-7 place-items-center rounded-full border border-accent/15 text-text-secondary transition-colors hover:bg-primary hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                        onClick={handleNextQuote}
                        type="button"
                      >
                        <CaretRight aria-hidden="true" size={14} weight="bold" />
                      </button>
                    </div>
                  </div>
                  <blockquote className="font-display text-lg font-medium leading-snug text-accent transition-opacity duration-300 sm:text-[1.2rem]">
                    &ldquo;{activeQuote.text}&rdquo;
                  </blockquote>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                    <p className="text-xs font-semibold text-text-secondary">
                      — {activeQuote.author}
                    </p>
                    <div aria-label="Quote indicators" className="flex items-center gap-1.5">
                      {HERO_QUOTES.map((quote, index) => (
                        <button
                          aria-label={`Show quote ${index + 1}`}
                          aria-pressed={index === activeQuoteIndex}
                          className={`h-1.5 rounded-full transition-all ${
                            index === activeQuoteIndex
                              ? 'w-5 bg-accent'
                              : 'w-1.5 bg-accent/25 hover:bg-accent/50'
                          }`}
                          key={quote.author}
                          onClick={() => setActiveQuoteIndex(index)}
                          type="button"
                        />
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </article>

            {/* Honest Product Highlights Row */}
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-1 text-sm font-semibold text-text-secondary">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle aria-hidden="true" className="text-success" size={17} weight="fill" />
                Honest compatibility scores
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle aria-hidden="true" className="text-success" size={17} weight="fill" />
                Email stays private
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle aria-hidden="true" className="text-success" size={17} weight="fill" />
                Built-in roommate chat
              </span>
            </div>
          </div>

          {/* Right Auth Column */}
          <div className="animate-fade-up lg:sticky lg:top-24 lg:col-span-5" style={{ animationDelay: '100ms' }}>
            <Outlet />
            <p className="mt-4 text-center text-xs font-medium text-text-secondary">
              Free for students &amp; young professionals · Setup takes under 2 minutes
            </p>
          </div>
        </section>

        {/* Smooth Marquee Ribbon */}
        <section
          aria-label="Platform highlights"
          className="overflow-hidden border-y border-accent/10 bg-primary/70 py-3.5"
        >
          <div className="animate-marquee gap-8">
            {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((item, idx) => (
              <span
                className="inline-flex shrink-0 items-center gap-3 text-sm font-bold tracking-wide text-accent"
                key={`${item}-${idx}`}
              >
                <Sparkle aria-hidden="true" className="text-accent/70" size={14} weight="fill" />
                <span>{item}</span>
              </span>
            ))}
          </div>
        </section>

        {/* How It Works Section */}
        <section className="border-b border-accent/10 bg-white/40 py-16 lg:py-20" id="how-it-works">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto mb-12 max-w-2xl text-center space-y-2">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-text-secondary">
                Simple by design
              </p>
              <h2 className="font-display text-3xl font-semibold tracking-tight text-accent sm:text-4xl">
                Three calm steps to your next home
              </h2>
            </div>

            <div className="grid gap-5 md:grid-cols-3">
              {HOW_IT_WORKS.map(({ description, icon: StepIcon, step, surface, title }) => (
                <article
                  className={`rounded-[1.5rem] border border-accent/10 ${surface} p-6 shadow-sm sm:p-7`}
                  key={step}
                >
                  <div className="flex items-center justify-between">
                    <span className="grid size-12 place-items-center rounded-2xl bg-white text-accent shadow-sm ring-1 ring-accent/10">
                      <StepIcon aria-hidden="true" size={24} weight="duotone" />
                    </span>
                    <span className="font-display text-3xl font-semibold text-accent/25">
                      {step}
                    </span>
                  </div>
                  <h3 className="mt-5 font-display text-xl font-semibold text-accent">{title}</h3>
                  <p className="mt-2 text-sm leading-6 text-text-secondary">{description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Community Quotes & Stories */}
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20" id="stories">
          <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-xl space-y-2">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-text-secondary">
                Voices &amp; Quotes
              </p>
              <h2 className="font-display text-3xl font-semibold tracking-tight text-accent sm:text-4xl">
                Why modern flatmates love matching here
              </h2>
            </div>
            <div className="inline-flex items-center gap-1 rounded-full bg-white/80 px-3.5 py-2 text-xs font-bold text-accent shadow-sm ring-1 ring-accent/10">
              <Star aria-hidden="true" className="text-cta-ink" size={14} weight="fill" />
              <span>Real stories of calm co-living</span>
            </div>
          </div>

          <div className="grid gap-5 md:grid-cols-3">
            {COMMUNITY_QUOTES.map((item) => (
              <figure
                className={`flex h-full flex-col justify-between rounded-[1.5rem] border border-accent/10 ${item.surface} p-6 shadow-sm sm:p-7`}
                key={item.name}
              >
                <div className="space-y-4">
                  <Quotes aria-hidden="true" className="text-accent/35" size={28} weight="fill" />
                  <blockquote className="font-display text-lg font-medium leading-relaxed text-accent">
                    &ldquo;{item.quote}&rdquo;
                  </blockquote>
                </div>
                <figcaption className="mt-6 border-t border-accent/10 pt-4">
                  <p className="text-sm font-bold text-accent">{item.name}</p>
                  <p className="text-xs font-medium text-text-secondary">{item.role}</p>
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
      </main>

      {/* Modern Footer */}
      <footer className="border-t border-accent/10 bg-white/55">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
          <div className="flex items-center gap-3">
            <span className="grid size-9 place-items-center rounded-xl bg-accent font-display text-base font-bold text-background">
              F
            </span>
            <div>
              <p className="text-sm font-bold text-accent">Flatmate Finder</p>
              <p className="text-xs text-text-secondary">
                Find a place and people who feel like home.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-semibold text-text-secondary">
            <a className="transition-colors hover:text-accent" href="#how-it-works">
              How it works
            </a>
            <a className="transition-colors hover:text-accent" href="#stories">
              Stories
            </a>
            <Link className="transition-colors hover:text-accent" onClick={scrollToAuthCard} to="/login">
              Sign in
            </Link>
            <Link className="transition-colors hover:text-accent" onClick={scrollToAuthCard} to="/signup">
              Create account
            </Link>
          </div>

          <p className="text-xs text-text-secondary">&copy; 2026 Flatmate Finder</p>
        </div>
      </footer>
    </div>
  )
}
