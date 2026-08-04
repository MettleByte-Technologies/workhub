/**
 * Reactive auth-state hook.
 *
 * Reads the persisted user/token from localStorage and re-renders
 * whenever auth changes (login, logout, token refresh from another tab).
 */

import { useState, useEffect, useCallback } from "react"
import { getStoredUser, getStoredAccessToken } from "@/lib/auth-storage"
import type { AuthUser } from "@/features/auth/auth.schema"

export type AuthState =
  | { status: "authenticated"; user: AuthUser }
  | { status: "unauthenticated" }
  | { status: "loading" }

function readAuthState(): AuthState {
  const user = getStoredUser()
  const token = getStoredAccessToken()

  if (user && token) {
    return { status: "authenticated", user }
  }
  return { status: "unauthenticated" }
}

export function useAuth(): AuthState {
  // Initialize synchronously from localStorage — no loading flicker, no effect needed
  const [state, setState] = useState<AuthState>(readAuthState)

  const sync = useCallback(() => {
    setState(readAuthState())
  }, [])

  useEffect(() => {
    // Listen for explicit logout events dispatched by the api-client or auth lib
    window.addEventListener("workhub:logout", sync)

    // Keep multiple tabs in sync via the storage event
    window.addEventListener("storage", sync)

    return () => {
      window.removeEventListener("workhub:logout", sync)
      window.removeEventListener("storage", sync)
    }
  }, [sync])

  return state
}
