import apiClient from "./api-client"

export interface WorkLog {
  workLogId: string
  employeeId: string
  firstName: string
  lastName: string
  logDate: string
  entryTime: string
  exitTime: string
  workedHours: number
  summary: string
  status: string
}

export interface WorkLogDetailProject {
  detailId?: string | null
  projectId: string
  projectName: string
  projectSummary: string
  startTime?: string | null
  endTime?: string | null
  hours?: number | null
}

export interface WorkLogDetail {
  workLogId: string
  employeeId: string
  logDate: string
  entryTime: string
  exitTime: string
  breakMinutes: number
  workedHours: number
  summary: string
  status: string
  projects: WorkLogDetailProject[]
}

export interface CreateWorkLogPayload {
  logDate: string
  entryTime: string
  exitTime: string
  breakMinutes: number
  summary: string
  projectDetails?: {
    projectId: string
    projectSummary: string
    startTime?: string | null
    endTime?: string | null
    hours?: number | null
  }[] | null
}

export interface UpdateWorkLogPayload {
  entryTime: string
  exitTime: string
  breakMinutes: number
  summary: string
  projectDetails?: {
    projectId: string
    projectSummary: string
    startTime?: string | null
    endTime?: string | null
    hours?: number | null
  }[] | null
}

export interface GetWorkLogsParams {
  employeeId?: string | null
  fromDate?: string | null
  toDate?: string | null
  status?: string | null
  search?: string | null
  sortBy?: "logDate" | "workedHours" | "status" | "employee" | null
  sortOrder?: "asc" | "desc" | null
  limit?: number
  offset?: number
}

export async function getWorkLogs(
  params?: GetWorkLogsParams
): Promise<{ logs: WorkLog[]; total: number }> {
  const res = await apiClient.get<{
    success: boolean
    data: {
      logs: WorkLog[]
      total: number
      limit: number
      offset: number
    }
  }>("/work-logs", { params })
  return {
    logs: res.data.data.logs,
    total: res.data.data.total,
  }
}

export async function getWorkLogById(id: string): Promise<WorkLogDetail> {
  const res = await apiClient.get<{
    success: boolean
    data: WorkLogDetail
  }>(`/work-logs/${id}`)
  return res.data.data
}

export async function createWorkLog(payload: CreateWorkLogPayload): Promise<void> {
  await apiClient.post("/work-logs", payload)
}

export async function updateWorkLog(id: string, payload: UpdateWorkLogPayload): Promise<void> {
  await apiClient.put(`/work-logs/${id}`, payload)
}

export async function deleteWorkLog(id: string): Promise<void> {
  await apiClient.delete(`/work-logs/${id}`)
}

export async function bulkUpdateWorkLogs(ids: string[], action: "approved" | "rejected"): Promise<void> {
  await apiClient.post("/work-logs/bulk-status", { ids, action })
}

export async function bulkDeleteWorkLogs(ids: string[]): Promise<void> {
  await apiClient.post("/work-logs/bulk-delete", { ids })
}

export async function getMyProjects(): Promise<{ id: string; name: string }[]> {
  const res = await apiClient.get<{
    success: boolean
    data: { id: string; name: string }[]
  }>("/work-logs/my-projects")
  return res.data.data
}
