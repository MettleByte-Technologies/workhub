import axios from "axios"

interface ApiErrorResponse {
  success?: boolean
  error?: {
    code?: string
    message?: string
    details?: unknown
  }
  message?: string
}

/**
 * Extracts a user-friendly error message from an unknown error object,
 * prioritizing backend response error messages over generic Axios status strings.
 */
export function getApiErrorMessage(
  error: unknown,
  fallbackMessage = "An unexpected error occurred"
): string {
  if (axios.isAxiosError<ApiErrorResponse>(error)) {
    const data = error.response?.data

    if (data?.error?.message && typeof data.error.message === "string") {
      return data.error.message
    }

    if (data?.message && typeof data.message === "string") {
      return data.message
    }

    // Network / connectivity issues
    if (error.code === "ERR_NETWORK") {
      return "Unable to connect to the server. Please check your network connection."
    }

    // If no backend payload message exists and we only have Axios generic string, use fallback
    if (error.message && !error.message.startsWith("Request failed with status code")) {
      return error.message
    }

    return fallbackMessage
  }

  if (error instanceof Error) {
    if (!error.message.startsWith("Request failed with status code")) {
      return error.message
    }
  }

  return fallbackMessage
}
