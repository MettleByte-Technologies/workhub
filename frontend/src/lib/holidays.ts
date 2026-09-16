import apiClient from "./api-client"

export interface Holiday {
  id: string
  name: string
  holidayDate: string
}

export interface CreateHolidayPayload {
  name: string
  holidayDate?: string
  startDate?: string
  endDate?: string
}

export interface UpdateHolidayPayload {
  name: string
  holidayDate: string
}

export interface GetHolidaysParams {
  year?: number | null
  search?: string | null
  sortBy?: "name" | "holidayDate" | null
  sortOrder?: "asc" | "desc" | null
  limit?: number
  offset?: number
}

export async function getHolidays(
  params?: GetHolidaysParams
): Promise<{ holidays: Holiday[]; total: number }> {
  const res = await apiClient.get<{
    success: boolean
    data: {
      holidays: Holiday[]
      total: number
      limit: number
      offset: number
    }
  }>("/holidays", { params })
  return {
    holidays: res.data.data.holidays,
    total: res.data.data.total,
  }
}

export async function getHolidayById(id: string): Promise<Holiday> {
  const res = await apiClient.get<{
    success: boolean
    data: Holiday
  }>(`/holidays/${id}`)
  return res.data.data
}

export async function createHoliday(payload: CreateHolidayPayload): Promise<void> {
  await apiClient.post("/holidays", payload)
}

export async function updateHoliday(id: string, payload: UpdateHolidayPayload): Promise<void> {
  await apiClient.put(`/holidays/${id}`, payload)
}

export async function deleteHoliday(id: string): Promise<void> {
  await apiClient.delete(`/holidays/${id}`)
}

export async function bulkDeleteHolidays(ids: string[]): Promise<void> {
  await apiClient.post("/holidays/bulk-delete", { ids })
}

