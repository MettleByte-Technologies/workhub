/**
 * High-level auth functions used by login/signup forms and the app shell.
 * All HTTP calls go through apiClient (Axios) — never raw fetch.
 */

import apiClient, { refreshAccessToken } from "./api-client"
import { storeAuthData, clearAuthData, getStoredUser } from "./auth-storage"
import { queryClient } from "./query-client"
import { authResponseSchema, companyResponseSchema, userProfileResponseSchema } from "@/features/auth/auth.schema"
import type { LoginRequest, AdminSignupRequest, AuthUser, ChangePasswordRequest, UpdateCompanyRequest, UserProfileResponse } from "@/features/auth/auth.schema"

export type { AuthUser }
export type { LoginRequest as LoginPayload, AdminSignupRequest as SignupPayload }

export interface LoginResult {
  mustChangePassword?: boolean
  user: AuthUser
  accessToken?: string
}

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
  if (accessToken) {
    storeAuthData(user, accessToken)
    window.dispatchEvent(new Event("workhub:auth-change"))
  }
  return user
}

// ------------------------------------------------------------------
// Public API
// ------------------------------------------------------------------

/**
 * Initializes the auth session on app startup by performing a silent
 * refresh with the httpOnly cookie.
 */
export async function initializeSession(): Promise<AuthUser | null> {
  try {
    await refreshAccessToken()
    return getStoredUser()
  } catch {
    clearAuthData()
    return null
  }
}

export async function login(payload: LoginRequest): Promise<LoginResult> {
  const res = await apiClient.post("/auth/login", payload)
  const parsed = authResponseSchema.safeParse(res.data)

  if (!parsed.success || !parsed.data.success || !parsed.data.data) {
    const msg =
      (parsed.success ? parsed.data.error?.message : undefined) ??
      "Authentication failed"
    throw new Error(msg)
  }

  if (parsed.data.data.mustChangePassword) {
    return {
      mustChangePassword: true,
      user: parsed.data.data.user,
    }
  }

  const { user, accessToken } = parsed.data.data
  if (accessToken) {
    storeAuthData(user, accessToken)
    window.dispatchEvent(new Event("workhub:auth-change"))
  }
  return {
    mustChangePassword: false,
    user,
    accessToken,
  }
}

export function signup(payload: AdminSignupRequest): Promise<AuthUser> {
  return handleAuthResponse(apiClient.post("/auth/signup", payload))
}

export async function forceChangePassword(payload: {
  email: string
  tempPassword: string
  newPassword: string
  confirmPassword: string
}): Promise<AuthUser> {
  const res = await apiClient.post("/auth/force-change-password", payload)
  const parsed = authResponseSchema.safeParse(res.data)

  if (!parsed.success || !parsed.data.success || !parsed.data.data || !parsed.data.data.accessToken) {
    const msg =
      (parsed.success ? parsed.data.error?.message : undefined) ??
      "Failed to set new password"
    throw new Error(msg)
  }

  const { user, accessToken } = parsed.data.data
  storeAuthData(user, accessToken)
  window.dispatchEvent(new Event("workhub:auth-change"))
  return user
}

export async function logout(): Promise<void> {
  try {
    await apiClient.post("/auth/logout")
  } finally {
    clearAuthData()
    queryClient.clear()
    window.dispatchEvent(new Event("workhub:logout"))
  }
}

export async function changePassword(payload: ChangePasswordRequest): Promise<void> {
  await apiClient.post("/auth/change-password", payload)
}

export interface CompanyData {
  id: string
  name: string
  email: string | null
  phone: string | null
  address: string | null
}

export async function getCompany(): Promise<CompanyData> {
  const res = await apiClient.get("/auth/company")
  const parsed = companyResponseSchema.safeParse(res.data)
  if (!parsed.success || !parsed.data.success || !parsed.data.data) {
    const msg =
      (parsed.success ? parsed.data.error?.message : undefined) ??
      "Failed to fetch company details"
    throw new Error(msg)
  }
  return parsed.data.data
}

export async function updateCompany(payload: UpdateCompanyRequest): Promise<CompanyData> {
  const res = await apiClient.put("/auth/company", payload)
  const parsed = companyResponseSchema.safeParse(res.data)
  if (!parsed.success || !parsed.data.success || !parsed.data.data) {
    const msg =
      (parsed.success ? parsed.data.error?.message : undefined) ??
      "Failed to update company details"
    throw new Error(msg)
  }
  return parsed.data.data
}

export type UserProfileData = UserProfileResponse["data"] & {}

export async function getCurrentUserProfile(): Promise<UserProfileResponse["data"] & {}> {
  const res = await apiClient.get("/auth/me")
  const parsed = userProfileResponseSchema.safeParse(res.data)
  if (!parsed.success || !parsed.data.success || !parsed.data.data) {
    const msg =
      (parsed.success ? parsed.data.error?.message : undefined) ??
      "Failed to fetch user profile details"
    throw new Error(msg)
  }
  return parsed.data.data
}


