import apiClient from "./api-client"

export interface Employee {
  id: string
  userId: string
  firstName: string
  lastName: string
  email: string
  photoUrl?: string | null
  designation: string | null
  joiningDate: string | null
  salary: number | null
  status: "active" | "inactive"
  onboardingCompleted: boolean
  employeeId: number | null
  panCard: string | null
  bankAccountNo: string | null
  phoneNumber?: string | null
  ifscCode?: string | null
  bankCustomerRefNo?: string | null
  lastLoginAt?: string | null
  mustChangePassword?: boolean
}

export interface InviteEmployeePayload {
  email: string
  firstName: string
  lastName: string
  designation: string
  joiningDate: string
  password?: string
  employeeId?: number | null
  panCard: string
  bankAccountNo: string
  phoneNumber?: string
  ifscCode?: string
  bankCustomerRefNo?: string | null
  components?: Array<{ componentId: string; amount: number }> | null
}

export interface GetEmployeesParams {
  status?: "active" | "inactive" | null
  search?: string | null
  sortBy?: "firstName" | "email" | "designation" | "joiningDate" | "salary" | "status" | "employeeId" | null
  sortOrder?: "asc" | "desc" | null
  limit?: number
  offset?: number
}

export async function getEmployees(params?: GetEmployeesParams): Promise<{
  employees: Employee[]
  total: number
}> {
  const res = await apiClient.get<{
    success: boolean
    data: {
      employees: Employee[]
      total: number
      limit: number
      offset: number
    }
  }>("/employees", {
    params,
  })
  return {
    employees: res.data.data.employees,
    total: res.data.data.total,
  }
}

export async function inviteEmployee(payload: InviteEmployeePayload): Promise<void> {
  await apiClient.post("/employees/invite", payload)
}

export async function resendEmployeeInvite(
  id: string,
  payload?: { password?: string }
): Promise<{ success: boolean; data: any; message: string }> {
  const res = await apiClient.post<{
    success: boolean
    data: any
    message: string
  }>(`/employees/${id}/resend-invite`, payload || {})
  return res.data
}

export async function getNextEmployeeId(): Promise<{ nextEmployeeId: number }> {
  const res = await apiClient.get<{
    success: boolean
    data: { nextEmployeeId: number }
  }>("/employees/next-id")
  return res.data.data
}

export interface CompleteOnboardingPayload {
  employeeId: string
  bankAccountNo: string
  ifscCode: string
  bankCustomerRefNo: string
  dateOfBirth: string
  phoneNumber: string
  photoUrl?: string
  beneficiaryName?: string
  beneficiaryEmail?: string
  beneficiaryMobile?: string
}

export async function getEmployeeProfile(): Promise<any> {
  const res = await apiClient.get<{
    success: boolean
    data: any
  }>("/employees/profile")
  return res.data.data
}

export async function completeOnboarding(payload: CompleteOnboardingPayload): Promise<void> {
  await apiClient.post("/employees/onboard", payload)
}

export async function uploadFile(file: File): Promise<string> {
  const formData = new FormData()
  formData.append("file", file)

  const res = await apiClient.post<{
    success: boolean
    data: {
      fileUrl: string
      filename: string
    }
  }>("/employees/profile/image", formData, {
    headers: {
      "Content-Type": "multipart/form-data",
    },
  })

  return res.data.data.fileUrl
}

export async function getEmployeeById(id: string): Promise<any> {
  const res = await apiClient.get<{
    success: boolean
    data: any
  }>(`/employees/${id}`)
  return res.data.data
}

export async function updateEmployee(id: string, payload: any): Promise<any> {
  const res = await apiClient.put<{
    success: boolean
    data: any
  }>(`/employees/${id}`, payload)
  return res.data.data
}

export async function updateEmployeeProfile(payload: any): Promise<any> {
  const res = await apiClient.put<{
    success: boolean
    data: any
  }>('/employees/profile', payload)
  return res.data.data
}

export async function updateEmployeeStatus(id: string, status: "active" | "inactive"): Promise<any> {
  const res = await apiClient.patch<{
    success: boolean
    data: any
  }>(`/employees/${id}/status`, { status })
  return res.data.data
}

export async function deleteEmployee(id: string): Promise<any> {
  const res = await apiClient.delete<{
    success: boolean
    data: any
  }>(`/employees/${id}`)
  return res.data.data
}

export async function bulkDeleteEmployees(ids: string[]): Promise<void> {
  await apiClient.post("/employees/bulk-delete", { ids })
}

export interface EmployeeDashboardStats {
  leavesUsedYtd: number
  leavesProvided: number
  leavesRemaining: number
  activeTasks: number
  assignedProjects: number
}

export async function getEmployeeDashboardStats(
  id: string,
  params?: { year?: number; month?: number }
): Promise<EmployeeDashboardStats> {
  const res = await apiClient.get<{
    success: boolean
    data: EmployeeDashboardStats
  }>(`/employees/${id}/dashboard-stats`, { params })
  return res.data.data
}

export interface EmployeeComponentItem {
  componentId: string
  componentName: string
  category: "addition" | "deduction"
  schedule: "every_month" | "annual"
  amount: number
}

export async function getEmployeeComponents(id: string): Promise<EmployeeComponentItem[]> {
  const res = await apiClient.get<{
    success: boolean
    data: EmployeeComponentItem[]
  }>(`/employees/${id}/components`)
  return res.data.data
}


