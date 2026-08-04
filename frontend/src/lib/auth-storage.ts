/**
 * Typed helpers for persisting auth state in localStorage.
 * All keys are namespaced under "workhub:" to avoid collisions.
 */

import type { AuthUser } from "@/features/auth/auth.schema"

const KEYS = {
  user: "workhub:user",
  accessToken: "workhub:accessToken",
} as const

export function getStoredUser(): AuthUser | null {
  try {
    const raw = localStorage.getItem(KEYS.user)
    if (!raw) return null
    return JSON.parse(raw) as AuthUser
  } catch {
    return null
  }
}

export function getStoredAccessToken(): string | null {
  return localStorage.getItem(KEYS.accessToken)
}

export function storeAuthData(user: AuthUser, accessToken: string): void {
  localStorage.setItem(KEYS.user, JSON.stringify(user))
  localStorage.setItem(KEYS.accessToken, accessToken)
}

export function clearAuthData(): void {
  localStorage.removeItem(KEYS.user)
  localStorage.removeItem(KEYS.accessToken)
}

export function isAuthenticated(): boolean {
  return getStoredAccessToken() !== null && getStoredUser() !== null
}
