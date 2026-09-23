import apiClient from "./api-client"

// --- Types ---

export interface TaskSummaryAssignee {
  id: string
  name: string
  photoUrl?: string | null
}

export interface ProjectTask {
  id: string
  name: string
  description: string | null
  priority: "low" | "medium" | "high" | "urgent"
  status: "todo" | "in_progress" | "in_review" | "done" | "blocked"
  dueDate: string | null
  assigneeCount?: number
  assignees?: TaskSummaryAssignee[]
  projectId?: string
  projectName?: string
}

export interface TaskAssignee {
  assigneeId: string
  employeeId: string
  firstName: string
  lastName: string
  email: string
}

export interface TaskDetail {
  id: string
  projectId: string
  name: string
  description: string | null
  priority: "low" | "medium" | "high" | "urgent"
  status: "todo" | "in_progress" | "in_review" | "done" | "blocked"
  dueDate: string | null
  assignees: TaskAssignee[]
}

export interface CreateTaskPayload {
  projectId: string
  name: string
  description?: string | null
  priority: string
  dueDate?: string | null
  assigneeIds?: string[] | null
}

export interface UpdateTaskPayload {
  name: string
  description?: string | null
  priority: string
  status: string
  dueDate?: string | null
}

export interface GetProjectTasksParams {
  status?: string | null
  priority?: string | null
  search?: string | null
  sortBy?: "name" | "projectName" | "status" | "priority" | "dueDate" | null
  sortOrder?: "asc" | "desc" | null
  limit?: number
  offset?: number
}

export interface GetProjectTasksResponse {
  tasks: ProjectTask[]
  total: number
  limit: number
  offset: number
}

export interface GetTasksParams {
  projectId?: string | null
  status?: string | null
  priority?: string | null
  assigneeId?: string | null
  fromDate?: string | null
  toDate?: string | null
  search?: string | null
  sortBy?: "name" | "projectName" | "status" | "priority" | "dueDate" | null
  sortOrder?: "asc" | "desc" | null
  limit?: number
  offset?: number
}

export interface GetTasksResponse {
  tasks: ProjectTask[]
  total: number
  limit: number
  offset: number
}

// --- API Functions ---

export async function getTasks(
  params?: GetTasksParams
): Promise<GetTasksResponse> {
  const res = await apiClient.get<{
    success: boolean
    data: GetTasksResponse
  }>("/tasks", { params })
  return res.data.data
}

export async function getProjectTasks(
  projectId: string,
  params?: GetProjectTasksParams
): Promise<GetProjectTasksResponse> {
  const res = await apiClient.get<{
    success: boolean
    data: GetProjectTasksResponse
  }>(`/tasks/project/${projectId}`, { params })
  return res.data.data
}

export async function getTaskById(id: string): Promise<TaskDetail> {
  const res = await apiClient.get<{
    success: boolean
    data: TaskDetail
  }>(`/tasks/${id}`)
  return res.data.data
}

export async function createTask(
  payload: CreateTaskPayload
): Promise<{ id: string }> {
  const res = await apiClient.post<{
    success: boolean
    data: { id: string }
  }>("/tasks", payload)
  return res.data.data
}

export async function updateTask(
  id: string,
  payload: UpdateTaskPayload
): Promise<void> {
  await apiClient.put(`/tasks/${id}`, payload)
}

export async function deleteTask(id: string): Promise<void> {
  await apiClient.delete(`/tasks/${id}`)
}

export async function updateTaskStatus(
  id: string,
  status: string
): Promise<void> {
  await apiClient.patch(`/tasks/${id}/status`, { status })
}

export async function updateTaskAssignees(
  id: string,
  assigneeIds: string[]
): Promise<void> {
  await apiClient.put(`/tasks/${id}/assignees`, { assigneeIds })
}

export async function bulkUpdateTaskStatus(
  ids: string[],
  status: string
): Promise<void> {
  await apiClient.post("/tasks/bulk-status", { ids, status })
}

export async function bulkDeleteTasks(ids: string[]): Promise<void> {
  await apiClient.post("/tasks/bulk-delete", { ids })
}

