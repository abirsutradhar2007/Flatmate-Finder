import { BrowserRouter, Link, Navigate, Outlet, Route, Routes } from 'react-router-dom'
import AppLayout from './components/AppLayout.jsx'
import PagePlaceholder from './components/PagePlaceholder.jsx'
import ProtectedRoute, { ProfileCheckError } from './components/ProtectedRoute.jsx'
import LoadingIndicator from './components/ui/LoadingIndicator.jsx'
import { useAuth } from './contexts/authContext.js'
import DiscoverPage from './pages/DiscoverPage.jsx'
import ChatConversationPage from './pages/ChatConversationPage.jsx'
import ChatListPage from './pages/ChatListPage.jsx'
import LoginPage from './pages/LoginPage.jsx'
import MatchesPage from './pages/MatchesPage.jsx'
import OnboardingPage from './pages/OnboardingPage.jsx'
import ProfilePage from './pages/ProfilePage.jsx'
import RequestsPage from './pages/RequestsPage.jsx'
import SignupPage from './pages/SignupPage.jsx'

function RootRedirect() {
  const {
    authError,
    authLoading,
    profileStatus,
    user,
  } = useAuth()

  if (authLoading) {
    return <LoadingIndicator label="Checking your session" />
  }

  if (authError) {
    return (
      <main className="grid min-h-screen place-items-center bg-background p-6">
        <p className="max-w-md text-center text-error" role="alert">
          Authentication could not be verified. Please refresh the page and try again.
        </p>
      </main>
    )
  }

  if (!user) {
    return <Navigate to="/login" replace />
  }

  if (profileStatus === 'idle' || profileStatus === 'loading') {
    return <LoadingIndicator label="Checking your profile" />
  }

  if (profileStatus === 'error') {
    return <ProfileCheckError />
  }

  return <Navigate to={profileStatus === 'complete' ? '/discover' : '/onboarding'} replace />
}

function PublicLayout() {
  return (
    <main className="grid min-h-screen place-items-center bg-background px-4 py-10 sm:px-6">
      <div className="w-full max-w-xl">
        <Link
          className="mb-6 inline-flex items-center gap-3 rounded-lg text-accent focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
          to="/"
        >
          <span className="grid size-10 place-items-center rounded-xl bg-accent font-bold text-background">
            F
          </span>
          <span className="text-xl font-bold">Flatmate Finder</span>
        </Link>
        <Outlet />
      </div>
    </main>
  )
}

function NotFoundPage() {
  return (
    <main className="grid min-h-screen place-items-center bg-background p-6">
      <PagePlaceholder
        title="Page not found"
        description="That address does not match a Flatmate Finder page."
      >
        <Link
          className="mt-5 inline-flex font-semibold text-accent underline decoration-cta decoration-2 underline-offset-4"
          to="/"
        >
          Go to the home page
        </Link>
      </PagePlaceholder>
    </main>
  )
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<RootRedirect />} />
      <Route element={<PublicLayout />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
      </Route>

      <Route element={<ProtectedRoute allowIncompleteProfile />}>
        <Route path="/onboarding" element={<AppLayout />}>
          <Route index element={<OnboardingPage />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route
            path="/discover"
            element={<DiscoverPage />}
          />
          <Route path="/requests" element={<RequestsPage />} />
          <Route path="/matches" element={<MatchesPage />} />
          <Route path="/chats" element={<ChatListPage />} />
          <Route path="/chats/:conversationId" element={<ChatConversationPage />} />
          <Route path="/profile" element={<ProfilePage />} />
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  )
}
