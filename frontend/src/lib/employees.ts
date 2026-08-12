import apiClient from "./api-client"

export interface Employee {
  id: string
  userId: string
  firstName: string
  lastName: string
  email: string
  designation: string | null
  joiningDate: string | null
  salary: number | null
  status: "active" | "inactive"
  onboardingCompleted: boolean
}

export interface InviteEmployeePayload {
  email: string
  firstName: string
  lastName: string
  designation: string
  joiningDate: string
  password?: string
  components?: Array<{ componentId: string; amount: number }> | null
}

export async function getEmployees(status?: "active" | "inactive"): Promise<Employee[]> {
  const res = await apiClient.get<{
    success: boolean
    data: {
      employees: Employee[]
      total: number
      limit: number
      offset: number
    }
  }>("/employees", {
    params: {
      status,
      limit: 100, // Fetch up to 100 employees for simplified client-side interaction
    },
  })
  return res.data.data.employees
}

export async function inviteEmployee(payload: InviteEmployeePayload): Promise<void> {
  await apiClient.post("/employees/invite", payload)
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
  }>("/files/upload", formData, {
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

export async function deleteEmployee(id: string): Promise<any> {
  const res = await apiClient.delete<{
    success: boolean
    data: any
  }>(`/employees/${id}`)
  return res.data.data
}


