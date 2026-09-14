/**
 * Central Axios instance.
 *
 * Request interceptor  → attaches the stored access token as Bearer header.
 * Response interceptor → on 401, attempts a silent token refresh via
 *                        POST /api/auth/refresh (which reads the httpOnly
 *                        refresh-token cookie automatically).
 *                        If the refresh also fails the user is logged out
 *                        and redirected to /login.
 */

import axios from "axios"
import type { AxiosRequestConfig } from "axios"

import {
  getStoredAccessToken,
  storeAuthData,
  clearAuthData,
} from "./auth-storage"
import { authResponseSchema } from "@/features/auth/auth.schema"

const API_URL = import.meta.env.VITE_API_URL ?? ""

// ------------------------------------------------------------------
// Axios instance
// ------------------------------------------------------------------
export const apiClient = axios.create({
  baseURL: `${API_URL}/api`,
  withCredentials: true, // send httpOnly refresh-token cookie on every request
  headers: {
    "Content-Type": "application/json",
  },
})

// ------------------------------------------------------------------
// Request interceptor — attach access token
// ------------------------------------------------------------------
apiClient.interceptors.request.use((config) => {
  const token = getStoredAccessToken()
  if (token && config.headers) {
    config.headers["Authorization"] = `Bearer ${token}`
  }
  return config
})

// ------------------------------------------------------------------
// Token refresh — single in-flight promise so concurrent 401s
// don't fire multiple refresh requests simultaneously.
// ------------------------------------------------------------------
let refreshPromise: Promise<string> | null = null

export async function refreshAccessToken(): Promise<string> {
  if (refreshPromise) return refreshPromise

  refreshPromise = axios
    .post<unknown>(
      `${API_URL}/api/auth/refresh`,
      {},
      { withCredentials: true }
    )
    .then((res) => {
      const parsed = authResponseSchema.safeParse(res.data)
      if (!parsed.success || !parsed.data.data || !parsed.data.data.accessToken) {
        throw new Error("Invalid refresh response")
      }
      const { user, accessToken } = parsed.data.data
      storeAuthData(user, accessToken)
      return accessToken
    })
    .finally(() => {
      refreshPromise = null
    })

  return refreshPromise!
}

// ------------------------------------------------------------------
// Response interceptor — retry once after a silent refresh on 401
// ------------------------------------------------------------------
apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config as AxiosRequestConfig & {
      _retried?: boolean
    }

    const is401 =
      error.response?.status === 401 &&
      !originalRequest._retried &&
      // Don't retry refresh/login/signup themselves
      !originalRequest.url?.includes("/auth/refresh") &&
      !originalRequest.url?.includes("/auth/login") &&
      !originalRequest.url?.includes("/auth/signup")

    if (is401) {
      originalRequest._retried = true

      try {
        const newToken = await refreshAccessToken()
        if (originalRequest.headers) {
          (originalRequest.headers as Record<string, string>)["Authorization"] =
            `Bearer ${newToken}`
        } else {
          originalRequest.headers = { Authorization: `Bearer ${newToken}` }
        }
        return apiClient(originalRequest)
      } catch {
        // Refresh failed — session is dead
        clearAuthData()
        window.dispatchEvent(new Event("workhub:logout"))
        window.location.href = "/login"
        return Promise.reject(error)
      }
    }

    return Promise.reject(error)
  }
)

export default apiClient
