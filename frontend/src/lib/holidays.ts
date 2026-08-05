import apiClient from "./api-client"

export interface Holiday {
  id: string
  name: string
  holidayDate: string
}

export interface CreateHolidayPayload {
  name: string
  holidayDate: string
}

export interface UpdateHolidayPayload {
  name: string
  holidayDate: string
}

export async function getHolidays(year?: number | null): Promise<Holiday[]> {
  const res = await apiClient.get<{
    success: boolean
    data: {
      holidays: Holiday[]
      total: number
      limit: number
      offset: number
    }
  }>("/holidays", {
    params: {
      year,
      limit: 100, // Fetch up to 100 holidays for client-side pagination
    },
  })
  return res.data.data.holidays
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
