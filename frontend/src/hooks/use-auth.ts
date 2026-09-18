/**
 * Reactive auth-state hook and context provider.
 *
 * Maintains access token & user state in-memory and initializes
 * the session securely using httpOnly cookie refresh on mount.
 */

import * as React from "react"
import { getStoredUser, getStoredAccessToken } from "@/lib/auth-storage"
import { getCurrentUserProfile, initializeSession, type UserProfileData } from "@/lib/auth"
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
    status: "loading",
    user: null,
    profile: null,
    isLoadingProfile: true,
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = React.useState<AuthState>(readInitialState)
  const isFetchingRef = React.useRef(false)
  const isInitializedRef = React.useRef(false)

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
        status: "authenticated",
        user,
        isLoadingProfile: false,
      }))
    } finally {
      isFetchingRef.current = false
    }
  }, [])

  const initAuth = React.useCallback(async () => {
    if (isInitializedRef.current) return
    isInitializedRef.current = true

    const existingUser = getStoredUser()
    const existingToken = getStoredAccessToken()

    if (existingUser && existingToken) {
      await fetchProfile()
      return
    }

    try {
      const user = await initializeSession()
      if (user) {
        await fetchProfile()
      } else {
        setState({
          status: "unauthenticated",
          user: null,
          profile: null,
          isLoadingProfile: false,
        })
      }
    } catch {
      setState({
        status: "unauthenticated",
        user: null,
        profile: null,
        isLoadingProfile: false,
      })
    }
  }, [fetchProfile])

  const sync = React.useCallback(() => {
    const user = getStoredUser()
    const token = getStoredAccessToken()

    if (user && token) {
      setState((prev) => ({
        ...prev,
        status: "authenticated",
        user,
      }))
      fetchProfile()
    } else {
      setState({
        status: "unauthenticated",
        user: null,
        profile: null,
        isLoadingProfile: false,
      })
    }
  }, [fetchProfile])

  React.useEffect(() => {
    initAuth()
  }, [initAuth])

  React.useEffect(() => {
    window.addEventListener("workhub:logout", sync)
    window.addEventListener("workhub:auth-change", sync)

    return () => {
      window.removeEventListener("workhub:logout", sync)
      window.removeEventListener("workhub:auth-change", sync)
    }
  }, [sync])

  const contextValue = React.useMemo<AuthContextType>(
    () => ({
      ...state,
      refreshProfile: fetchProfile,
    }),
    [state, fetchProfile]
  )

  return React.createElement(AuthContext.Provider, { value: contextValue }, children)
}

export function useAuth(): AuthContextType {
  const context = React.useContext(AuthContext)
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider")
  }
  return context
}

