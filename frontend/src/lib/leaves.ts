import apiClient from "./api-client"

export interface Leave {
  id: string
  employeeId: string
  firstName: string
  lastName: string
  fromDate: string
  toDate: string
  totalDays: number
  reason: string | null
  status: "pending" | "approved" | "rejected"
  approvedBy: string | null
  approvedAt: string | null
}

export interface CreateLeavePayload {
  fromDate: string
  toDate: string
  totalDays: number
  reason: string | null
}

export interface UpdateLeavePayload {
  fromDate: string
  toDate: string
  totalDays: number
  reason: string | null
}

export interface GetLeavesParams {
  status?: string | null
  employeeId?: string | null
  year?: number | null
  month?: number | null
  search?: string | null
  sortBy?: "fromDate" | "toDate" | "totalDays" | "status" | "employee" | null
  sortOrder?: "asc" | "desc" | null
  limit?: number
  offset?: number
}

export async function getLeaves(
  params?: GetLeavesParams
): Promise<{ leaves: Leave[]; total: number }> {
  const res = await apiClient.get<{
    success: boolean
    data: {
      leaves: Leave[]
      total: number
      limit: number
      offset: number
    }
  }>("/leaves", { params })
  return {
    leaves: res.data.data.leaves,
    total: res.data.data.total,
  }
}

export interface LeaveSummary {
  year: number
  baseAllowance: number
  adjustmentDays: number
  totalAllowance: number
  usedDays: number
  remainingDays: number
  currentMonthDays: number
  currentYear: number
  currentMonth: number
  pendingCount: number
}

export interface AdminLeaveSummary {
  year: number
  month: number | null
  employeeId: string | null
  approvedDays: number
  employeesWithLeave: number
  pendingCount: number
}

export interface GetAdminLeaveSummaryParams {
  year?: number
  month?: number | null
  employeeId?: string | null
}

export async function getAdminLeaveSummary(
  params?: GetAdminLeaveSummaryParams
): Promise<AdminLeaveSummary> {
  const res = await apiClient.get<{
    success: boolean
    data: AdminLeaveSummary
  }>("/leaves/admin-summary", { params })
  return res.data.data
}

export async function getLeaveSummary(year?: number): Promise<LeaveSummary> {
  const res = await apiClient.get<{
    success: boolean
    data: LeaveSummary
  }>("/leaves/summary", { params: year ? { year } : undefined })
  return res.data.data
}

export async function getLeaveById(id: string): Promise<Leave> {
  const res = await apiClient.get<{
    success: boolean
    data: Leave
  }>(`/leaves/${id}`)
  return res.data.data
}

export async function createLeave(payload: CreateLeavePayload): Promise<void> {
  await apiClient.post("/leaves", payload)
}

export async function updateLeave(id: string, payload: UpdateLeavePayload): Promise<void> {
  await apiClient.put(`/leaves/${id}`, payload)
}

export async function deleteLeave(id: string): Promise<void> {
  await apiClient.delete(`/leaves/${id}`)
}

export async function approveLeave(id: string): Promise<void> {
  await apiClient.post(`/leaves/${id}/approve`)
}

export async function rejectLeave(id: string): Promise<void> {
  await apiClient.post(`/leaves/${id}/reject`)
}

export async function bulkUpdateLeaveStatus(ids: string[], status: "approved" | "rejected"): Promise<void> {
  await apiClient.post("/leaves/bulk-status", { ids, status })
}

export async function bulkDeleteLeaves(ids: string[]): Promise<void> {
  await apiClient.post("/leaves/bulk-delete", { ids })
}

export interface UploadCSVResponse {
  fileKey: string
  headers: string[]
  previewRows: Record<string, any>[]
}

export interface ImportJob {
  id: string
  company_id: string
  status: "pending" | "processing" | "completed" | "failed"
  file_name: string
  total_rows: number
  processed_rows: number
  success_count: number
  error_count: number
  row_errors: Array<{ row: number; email: string; error: string }>
  created_by: string
  created_at: string
  updated_at: string
}

export async function uploadCSVImportFile(file: File): Promise<UploadCSVResponse> {
  const formData = new FormData()
  formData.append("file", file)
  
  const res = await apiClient.post<{
    success: boolean
    data: UploadCSVResponse
  }>("/leaves/import/upload", formData, {
    headers: {
      "Content-Type": "multipart/form-data",
    },
  })
  
  return res.data.data
}

export async function startCSVImport(payload: {
  fileKey: string
  mappings: {
    email: string
    fromDate: string
    toDate: string
    totalDays?: string | null
    reason?: string | null
  }
}): Promise<{ jobId: string; status: string }> {
  const res = await apiClient.post<{
    success: boolean
    data: { jobId: string; status: string }
  }>("/leaves/import/start", payload)
  return res.data.data
}

export async function getCSVImportJobStatus(jobId: string): Promise<ImportJob> {
  const res = await apiClient.get<{
    success: boolean
    data: ImportJob
  }>(`/leaves/import/jobs/${jobId}`)
  return res.data.data
}

