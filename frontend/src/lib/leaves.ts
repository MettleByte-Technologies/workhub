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

export async function getLeaves(params?: {
  status?: string | null
  employeeId?: string | null
  limit?: number
  offset?: number
}): Promise<{ leaves: Leave[]; total: number }> {
  const res = await apiClient.get<{
    success: boolean
    data: {
      leaves: Leave[]
      total: number
      limit: number
      offset: number
    }
  }>("/leaves", {
    params: {
      status: params?.status || undefined,
      employeeId: params?.employeeId || undefined,
      limit: params?.limit || 100, // Fetch up to 100 leaves for client-side pagination
      offset: params?.offset || 0,
    },
  })
  return {
    leaves: res.data.data.leaves,
    total: res.data.data.total,
  }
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
