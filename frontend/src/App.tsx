import * as React from "react"
import { useAuth } from "@/hooks/use-auth"
import { AuthPage } from "@/app/auth/page"
import DashboardPage from "@/app/dashboard/page"

// ------------------------------------------------------------------
// Route guard helpers
// ------------------------------------------------------------------

/**
 * Wraps a route that requires authentication.
 * Redirects to /login if the user is unauthenticated.
 */
function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const auth = useAuth()

  if (auth.status === "unauthenticated") {
    window.location.replace("/login")
    return null
  }

  // "loading" shouldn't occur since useAuth initializes synchronously,
  // but guard it just in case.
  if (auth.status === "loading") return null

  return <>{children}</>
}

/**
 * Wraps a route that is only for guests (login / signup).
 * Redirects to / if the user is already authenticated.
 */
function GuestRoute({ children }: { children: React.ReactNode }) {
  const auth = useAuth()

  if (auth.status === "authenticated") {
    window.location.replace("/")
    return null
  }

  if (auth.status === "loading") return null

  return <>{children}</>
}

import OnboardingPage from "@/app/onboarding/page"

// ------------------------------------------------------------------
// App — minimal path-based router (no react-router dependency)
// ------------------------------------------------------------------
export function App() {
  const [path, setPath] = React.useState(window.location.pathname)
  const auth = useAuth()

  React.useEffect(() => {
    const handlePopState = () => {
      setPath(window.location.pathname)
    }
    window.addEventListener("popstate", handlePopState)
    return () => {
      window.removeEventListener("popstate", handlePopState)
    }
  }, [])

  if (path === "/login") {
    return (
      <GuestRoute>
        <AuthPage mode="login" />
      </GuestRoute>
    )
  }

  if (path === "/signup") {
    return (
      <GuestRoute>
        <AuthPage mode="signup" />
      </GuestRoute>
    )
  }

  // Redirect logic for authenticated users
  if (auth.status === "authenticated") {
    const needsOnboarding = auth.user.role === "employee" && !auth.user.onboardingCompleted

    if (needsOnboarding && path !== "/onboarding") {
      window.location.replace("/onboarding")
      return null
    }

    if (!needsOnboarding && path === "/onboarding") {
      window.location.replace("/")
      return null
    }
  }

  if (path === "/onboarding") {
    return (
      <ProtectedRoute>
        <OnboardingPage />
      </ProtectedRoute>
    )
  }

  return (
    <ProtectedRoute>
      <DashboardPage currentPath={path} />
    </ProtectedRoute>
  )
}

export default App
