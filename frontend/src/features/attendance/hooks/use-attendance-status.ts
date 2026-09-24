import { useQuery } from "@tanstack/react-query"
import apiClient from "@/lib/api-client"
import { attendanceStatusResponseSchema } from "../attendance.schema"
import type { AttendanceStatus } from "@/lib/attendance"

export async function fetchAttendanceStatus(): Promise<AttendanceStatus> {
  const res = await apiClient.get("/attendance/status")
  const parsed = attendanceStatusResponseSchema.safeParse(res.data)
  if (!parsed.success) {
    throw new Error("Failed to parse attendance status response")
  }
  return parsed.data.data
}

export function useAttendanceStatus(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: ["attendance", "status"],
    queryFn: fetchAttendanceStatus,
    ...options,
  })
}
