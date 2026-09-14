/**
 * In-memory authentication storage.
 * Access tokens and user state are stored in memory to prevent XSS vulnerabilities.
 * Session persistence across page reloads is handled securely via the httpOnly
 * refresh-token cookie through the silent refresh mechanism.
 */

import type { AuthUser } from "@/features/auth/auth.schema"

let inMemoryUser: AuthUser | null = null
let inMemoryAccessToken: string | null = null

// Clear any legacy localStorage keys from prior versions
try {
  localStorage.removeItem("workhub:user")
  localStorage.removeItem("workhub:accessToken")
} catch {
  // Ignore localStorage access errors (e.g., privacy mode or restricted environments)
}

export function getStoredUser(): AuthUser | null {
  return inMemoryUser
}

export function getStoredAccessToken(): string | null {
  return inMemoryAccessToken
}

export function setStoredAccessToken(token: string | null): void {
  inMemoryAccessToken = token
}

export function setStoredUser(user: AuthUser | null): void {
  inMemoryUser = user
}

export function storeAuthData(user: AuthUser, accessToken: string): void {
  inMemoryUser = user
  inMemoryAccessToken = accessToken
}

export function clearAuthData(): void {
  inMemoryUser = null
  inMemoryAccessToken = null
  try {
    localStorage.removeItem("workhub:user")
    localStorage.removeItem("workhub:accessToken")
  } catch {
    // Ignore
  }
}

export function isAuthenticated(): boolean {
  return inMemoryAccessToken !== null && inMemoryUser !== null
}

