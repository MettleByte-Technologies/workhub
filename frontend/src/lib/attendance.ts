import apiClient from "./api-client"

export interface AttendanceStatus {
  checkedIn: boolean
  checkedOut: boolean
  entryTime: string | null
  exitTime: string | null
  timeEntryId: string | null
}

export interface CheckInResponse {
  id: string
}

export async function getAttendanceStatus(): Promise<AttendanceStatus> {
  const res = await apiClient.get<{
    success: boolean
    data: AttendanceStatus
  }>("/attendance/status")
  return res.data.data
}

export async function checkIn(): Promise<CheckInResponse> {
  const res = await apiClient.post<{
    success: boolean
    data: CheckInResponse
  }>("/attendance/check-in")
  return res.data.data
}

export interface CheckOutResult {
  entryTime: string
  exitTime: string
  workedHours: number
  projects: {
    projectId: string
    projectName: string
    projectSummary: string
  }[]
}

export async function checkOut(date: string, exitTime: string): Promise<CheckOutResult> {
  const res = await apiClient.post<{
    success: boolean
    data: CheckOutResult
  }>("/attendance/check-out", { date, exitTime })
  return res.data.data
}
