import apiClient from "./api-client"

export interface LeaveAdjustment {
  adjustmentId: string
  employeeId?: string | null
  employeeName?: string | null
  fromMonth: number
  adjustmentDays: number
  reason: string | null
  isLocked: boolean
  createdByName: string | null
  createdAt: string | null
  modifiedByName: string | null
  modifiedAt: string | null
}

export interface GetLeaveAdjustmentsParams {
  employeeId?: string | null
  year?: number | null
}

export interface CreateLeaveAdjustmentPayload {
  employeeId: string
  year: number
  fromMonth: number
  adjustmentDays: number
  reason?: string | null
}

export interface UpdateLeaveAdjustmentPayload {
  adjustmentDays: number
  reason?: string | null
}

export async function getLeaveAdjustments(
  params?: GetLeaveAdjustmentsParams
): Promise<LeaveAdjustment[]> {
  const res = await apiClient.get<{
    success: boolean
    data: LeaveAdjustment[]
  }>("/leave-adjustments", { params })
  return res.data.data
}

export async function createLeaveAdjustment(
  payload: CreateLeaveAdjustmentPayload
): Promise<void> {
  await apiClient.post("/leave-adjustments", payload)
}

export async function updateLeaveAdjustment(
  id: string,
  payload: UpdateLeaveAdjustmentPayload
): Promise<void> {
  await apiClient.put(`/leave-adjustments/${id}`, payload)
}

export async function deleteLeaveAdjustment(id: string): Promise<void> {
  await apiClient.delete(`/leave-adjustments/${id}`)
}
