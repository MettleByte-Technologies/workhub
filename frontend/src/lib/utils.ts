import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"
import axios from "axios"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function getErrorMessage(error: unknown, fallback: string): string {
  if (axios.isAxiosError(error) && error.response?.data?.error?.message) {
    return error.response.data.error.message
  }
  if (error instanceof Error) {
    return error.message
  }
  return fallback
}

/**
 * Format a duration given in total minutes as "Xh Ym", or "Xh" when minutes is 0
 * (e.g. 480 -> "8h", 450 -> "7h 30m"). Rounds total minutes before splitting so minutes never reach 60.
 */
export function formatMinutesToDuration(totalMinutes: number | null | undefined): string {
  if (totalMinutes == null || !Number.isFinite(totalMinutes) || totalMinutes <= 0) {
    return "0h"
  }
  const rounded = Math.round(totalMinutes)
  const h = Math.floor(rounded / 60)
  const m = rounded % 60
  return m === 0 ? `${h}h` : `${h}h ${m}m`
}

/**
 * Format a duration given in decimal hours as "Xh Ym"
 * (e.g. 7.5 -> "7h 30m", 7.2 -> "7h 12m", 7.12 -> "7h 7m").
 */
export function formatWorkDuration(hours: number | null | undefined): string {
  if (hours == null || !Number.isFinite(hours) || hours <= 0) {
    return "0h 0m"
  }
  return formatMinutesToDuration(hours * 60)
}

