import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import {
  getProjects,
  getProjectById,
  createProject,
  updateProject,
  updateProjectStatus,
  deleteProject,
  getProjectMembers,
  addProjectMember,
  removeProjectMember,
  getProjectWorkLogs,
  type Project,
  type ProjectMemberDetail,
  type CreateProjectPayload,
  type UpdateProjectPayload,
  type GetProjectWorkLogsParams,
  type GetProjectWorkLogsResponse,
} from "@/lib/projects"

export function useProjects(
  params?: {
    status?: string | null
    search?: string | null
    employeeId?: string | null
  },
  options?: { enabled?: boolean }
) {
  return useQuery<Project[]>({
    queryKey: ["projects", params],
    queryFn: () => getProjects(params),
    ...options,
  })
}

export function useProjectDetails(id: string | null, options?: { enabled?: boolean }) {
  return useQuery<Project>({
    queryKey: ["project", id],
    queryFn: () => getProjectById(id!),
    enabled: !!id && (options?.enabled ?? true),
    ...options,
  })
}

export function useProjectMembers(projectId: string | null, options?: { enabled?: boolean }) {
  return useQuery<ProjectMemberDetail[]>({
    queryKey: ["projectMembers", projectId],
    queryFn: () => getProjectMembers(projectId!),
    enabled: !!projectId && (options?.enabled ?? true),
    ...options,
  })
}

export function useProjectWorkLogs(
  projectId: string | null,
  params?: GetProjectWorkLogsParams,
  options?: { enabled?: boolean }
) {
  return useQuery<GetProjectWorkLogsResponse>({
    queryKey: ["projectWorkLogs", projectId, params],
    queryFn: () => getProjectWorkLogs(projectId!, params),
    enabled: !!projectId && (options?.enabled ?? true),
    ...options,
  })
}

export function useCreateProject() {
  const queryClient = useQueryClient()
  return useMutation<void, Error, CreateProjectPayload>({
    mutationFn: createProject,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["projects"] })
    },
  })
}

export function useUpdateProject() {
  const queryClient = useQueryClient()
  return useMutation<void, Error, { id: string; payload: UpdateProjectPayload }>({
    mutationFn: ({ id, payload }) => updateProject(id, payload),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["projects"] })
      queryClient.invalidateQueries({ queryKey: ["project", variables.id] })
      queryClient.invalidateQueries({ queryKey: ["projectMembers", variables.id] })
    },
  })
}

export function useUpdateProjectStatus() {
  const queryClient = useQueryClient()
  return useMutation<void, Error, { id: string; status: Project["status"] }>({
    mutationFn: ({ id, status }) => updateProjectStatus(id, status),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["projects"] })
      queryClient.invalidateQueries({ queryKey: ["project", variables.id] })
    },
  })
}

export function useDeleteProject() {
  const queryClient = useQueryClient()
  return useMutation<void, Error, string>({
    mutationFn: deleteProject,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["projects"] })
    },
  })
}

export function useAddProjectMember() {
  const queryClient = useQueryClient()
  return useMutation<void, Error, { projectId: string; employeeId: string }>({
    mutationFn: ({ projectId, employeeId }) => addProjectMember(projectId, employeeId),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["projectMembers", variables.projectId] })
    },
  })
}

export function useRemoveProjectMember() {
  const queryClient = useQueryClient()
  return useMutation<void, Error, { projectId: string; employeeId: string }>({
    mutationFn: ({ projectId, employeeId }) => removeProjectMember(projectId, employeeId),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["projectMembers", variables.projectId] })
    },
  })
}
