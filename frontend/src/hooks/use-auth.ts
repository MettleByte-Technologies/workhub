/**
 * Reactive auth-state hook and context provider.
 *
 * Reads the persisted user/token from localStorage and fetches the full profile.
 * Maintains profile state globally to prevent redundant API queries.
 */

import * as React from "react"
import { getStoredUser, getStoredAccessToken } from "@/lib/auth-storage"
import { getCurrentUserProfile, type UserProfileData } from "@/lib/auth"
import type { AuthUser } from "@/features/auth/auth.schema"

export type AuthState = {
  status: "authenticated" | "unauthenticated" | "loading"
  user: AuthUser | null
  profile: UserProfileData | null
  isLoadingProfile: boolean
}

export interface AuthContextType extends AuthState {
  refreshProfile: () => Promise<void>
}

const AuthContext = React.createContext<AuthContextType | null>(null)

function readInitialState(): AuthState {
  const user = getStoredUser()
  const token = getStoredAccessToken()

  if (user && token) {
    return {
      status: "authenticated",
      user,
      profile: null,
      isLoadingProfile: true,
    }
  }
  return {
    status: "unauthenticated",
    user: null,
    profile: null,
    isLoadingProfile: false,
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = React.useState<AuthState>(readInitialState)
  const isFetchingRef = React.useRef(false)

  const fetchProfile = React.useCallback(async () => {
    const user = getStoredUser()
    const token = getStoredAccessToken()

    if (!user || !token) {
      setState({
        status: "unauthenticated",
        user: null,
        profile: null,
        isLoadingProfile: false,
      })
      return
    }

    if (isFetchingRef.current) return
    isFetchingRef.current = true

    try {
      const profile = await getCurrentUserProfile()
      setState((prev) => ({
        ...prev,
        status: "authenticated",
        user,
        profile,
        isLoadingProfile: false,
      }))
    } catch (error) {
      console.error("Failed to fetch user profile:", error)
      setState((prev) => ({
        ...prev,
        isLoadingProfile: false,
      }))
    } finally {
      isFetchingRef.current = false
    }
  }, [])

  const sync = React.useCallback(() => {
    const user = getStoredUser()
    const token = getStoredAccessToken()

    if (user && token) {
      setState((prev) => {
        // If already authenticated and we have a profile, just sync the user but keep the profile
        if (prev.status === "authenticated" && prev.profile) {
          return {
            ...prev,
            user,
          }
        }
        // Otherwise trigger profile fetch
        return {
          status: "authenticated",
          user,
          profile: null,
          isLoadingProfile: true,
        }
      })
    } else {
      setState({
        status: "unauthenticated",
        user: null,
        profile: null,
        isLoadingProfile: false,
      })
    }
  }, [])

  React.useEffect(() => {
    if (state.status === "authenticated" && state.isLoadingProfile && !state.profile) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      fetchProfile()
    }
  }, [state.status, state.isLoadingProfile, state.profile, fetchProfile])

  React.useEffect(() => {
    window.addEventListener("workhub:logout", sync)
    window.addEventListener("storage", sync)

    // Trigger sync on mount to ensure we are up to date
    // eslint-disable-next-line react-hooks/set-state-in-effect
    sync()

    return () => {
      window.removeEventListener("workhub:logout", sync)
      window.removeEventListener("storage", sync)
    }
  }, [sync])

  const contextValue: AuthContextType = {
    ...state,
    refreshProfile: fetchProfile,
  }

  return React.createElement(AuthContext.Provider, { value: contextValue }, children)
}

export function useAuth(): AuthContextType {
  const context = React.useContext(AuthContext)
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider")
  }
  return context
}
