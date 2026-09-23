import apiClient from "./api-client"

export interface ProjectMember {
  employeeId: string
  employeeCode?: string | null
  firstName: string
  lastName: string
  photoUrl?: string | null
  avatarUrl?: string | null
}

export interface Project {
  id: string
  title: string
  description: string | null
  colorHex: string
  status: "planned" | "in_progress" | "completed" | "on_hold" | "cancelled"
  startDate: string | null
  endDate: string | null
  members: ProjectMember[]
}

export interface CreateProjectPayload {
  title: string
  description?: string | null
  colorHex?: string | null
  startDate?: string | null
  endDate?: string | null
  memberIds?: string[] | null
}

export interface UpdateProjectPayload {
  title: string
  description?: string | null
  colorHex?: string | null
  startDate?: string | null
  endDate?: string | null
  status: "planned" | "in_progress" | "completed" | "on_hold" | "cancelled"
  memberIds?: string[] | null
}

export interface ProjectMemberDetail {
  memberId: string
  employeeId: string
  employeeCode?: string | null
  firstName: string
  lastName: string
  email: string
  designation: string | null
  photoUrl?: string | null
  avatarUrl?: string | null
}

export async function getProjects(params?: {
  status?: string | null
  search?: string | null
  employeeId?: string | null
}): Promise<Project[]> {
  const res = await apiClient.get<{
    success: boolean
    data: {
      projects: Project[]
      total: number
      limit: number
      offset: number
    }
  }>("/projects", {
    params: {
      ...params,
      limit: 100, // Fetch up to 100 projects
    },
  })
  return res.data.data.projects
}

export async function getProjectById(id: string): Promise<Project> {
  const res = await apiClient.get<{
    success: boolean
    data: Project
  }>(`/projects/${id}`)
  return res.data.data
}

export async function createProject(payload: CreateProjectPayload): Promise<void> {
  await apiClient.post("/projects", payload)
}

export async function updateProject(id: string, payload: UpdateProjectPayload): Promise<void> {
  await apiClient.put(`/projects/${id}`, payload)
}

export async function updateProjectStatus(id: string, status: Project["status"]): Promise<void> {
  await apiClient.patch(`/projects/${id}/status`, { status })
}

export async function deleteProject(id: string): Promise<void> {
  await apiClient.delete(`/projects/${id}`)
}

export async function getProjectMembers(projectId: string): Promise<ProjectMemberDetail[]> {
  const res = await apiClient.get<{
    success: boolean
    data: ProjectMemberDetail[]
  }>(`/projects/${projectId}/members`)
  return res.data.data
}

export async function addProjectMember(projectId: string, employeeId: string): Promise<void> {
  await apiClient.post(`/projects/${projectId}/members`, { employeeId })
}

export async function removeProjectMember(projectId: string, employeeId: string): Promise<void> {
  await apiClient.delete(`/projects/${projectId}/members/${employeeId}`)
}

export interface ProjectWorkLog {
  workLogId: string
  logDate: string
  employeeId: string
  firstName: string
  lastName: string
  email: string
  avatarUrl?: string | null
  workedHours: number
  projectSummary: string
}

export interface GetProjectWorkLogsParams {
  employeeId?: string | null
  fromDate?: string | null
  toDate?: string | null
  limit?: number
  offset?: number
}

export interface GetProjectWorkLogsResponse {
  workLogs: ProjectWorkLog[]
  total: number
  limit: number
  offset: number
}

export async function getProjectWorkLogs(
  projectId: string,
  params?: GetProjectWorkLogsParams
): Promise<GetProjectWorkLogsResponse> {
  const res = await apiClient.get<{
    success: boolean
    data: GetProjectWorkLogsResponse
  }>(`/projects/${projectId}/work-logs`, { params })
  return res.data.data
}

export interface ExportProjectWorkLogsParams {
  employeeId?: string | null
  fromDate?: string | null
  toDate?: string | null
}

export async function exportProjectWorkLogs(
  projectId: string,
  params?: ExportProjectWorkLogsParams
): Promise<{ blob: Blob; filename?: string }> {
  const res = await apiClient.get<Blob>(`/projects/${projectId}/work-logs/export-excel`, {
    params,
    responseType: "blob",
  })

  let filename: string | undefined
  const disposition = res.headers["content-disposition"]
  if (disposition) {
    const match = disposition.match(/filename="?([^";]+)"?/i)
    if (match?.[1]) {
      filename = match[1]
    }
  }

  return { blob: res.data, filename }
}

