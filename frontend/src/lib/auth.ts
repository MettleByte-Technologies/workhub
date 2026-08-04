/**
 * High-level auth functions used by login/signup forms and the app shell.
 * All HTTP calls go through apiClient (Axios) — never raw fetch.
 */

import apiClient from "./api-client"
import { storeAuthData, clearAuthData } from "./auth-storage"
import { authResponseSchema } from "@/features/auth/auth.schema"
import type { LoginRequest, AdminSignupRequest, AuthUser } from "@/features/auth/auth.schema"

export type { AuthUser }
export type { LoginRequest as LoginPayload, AdminSignupRequest as SignupPayload }

// ------------------------------------------------------------------
// Internal helper — parse and persist auth response
// ------------------------------------------------------------------
async function handleAuthResponse(
  promise: Promise<{ data: unknown }>
): Promise<AuthUser> {
  const res = await promise
  const parsed = authResponseSchema.safeParse(res.data)

  if (!parsed.success || !parsed.data.success || !parsed.data.data) {
    const msg =
      (parsed.success ? parsed.data.error?.message : undefined) ??
      "Authentication failed"
    throw new Error(msg)
  }

  const { user, accessToken } = parsed.data.data
  storeAuthData(user, accessToken)
  return user
}

// ------------------------------------------------------------------
// Public API
// ------------------------------------------------------------------
export function login(payload: LoginRequest): Promise<AuthUser> {
  return handleAuthResponse(apiClient.post("/auth/login", payload))
}

export function signup(payload: AdminSignupRequest): Promise<AuthUser> {
  return handleAuthResponse(apiClient.post("/auth/signup", payload))
}

export async function logout(): Promise<void> {
  try {
    await apiClient.post("/auth/logout")
  } finally {
    clearAuthData()
    window.dispatchEvent(new Event("workhub:logout"))
  }
}
