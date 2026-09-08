import * as React from "react"
import { toast } from "sonner"
import axios from "axios"
import {
  IconPlus,
  IconFolder,
  IconDotsVertical,
  IconArrowLeft,
  IconCalendar,
  IconTrash,
  IconEdit,
  IconLoader,
  IconUser,
  IconArrowRight,
} from "@tabler/icons-react"

import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  CardFooter,
} from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs"
import {
  Avatar,
  AvatarImage,
  AvatarFallback,
  AvatarGroup,
  AvatarGroupCount,
} from "@/components/ui/avatar"
import {
  type Project,
} from "@/lib/projects"
import {
  useProjects,
  useProjectDetails,
  useProjectMembers,
  useDeleteProject,
} from "@/features/projects/hooks/use-projects"
import { useAuth } from "@/hooks/use-auth"
import { ProjectFormDrawer } from "@/components/project-form-drawer"
import { useNavigate, useLocation } from "react-router-dom"

// Import modular tab components
import { ProjectTasksTab } from "./project-tasks-tab"
import { ProjectMembersTab } from "./project-members-tab"
import { ProjectLogsTab } from "./project-logs-tab"

const getErrorMessage = (error: unknown, fallback: string): string => {
  if (axios.isAxiosError(error) && error.response?.data?.error?.message) {
    return error.response.data.error.message
  }
  if (error instanceof Error) {
    return error.message
  }
  return fallback
}

export default function ProjectsPage() {
  const auth = useAuth()
  const isAdmin = auth.status === "authenticated" && auth.user?.role === "admin"

  const navigate = useNavigate()
  const location = useLocation()
  // Filtering states (for grid list)
  const [statusFilter, setStatusFilter] = React.useState<string>("all")
  const [searchQuery, setSearchQuery] = React.useState("")

  // Form Drawer States
  const [isFormDrawerOpen, setIsFormDrawerOpen] = React.useState(false)
  const [editProjectId, setEditProjectId] = React.useState<string | null>(null)

  // Delete Modal States
  const [projectToDelete, setProjectToDelete] = React.useState<Project | null>(null)

  // ------------------------------------------------------------------
  // Path-Based Routing Logic
  // ------------------------------------------------------------------
  const currentPath = location.pathname
  const isDetailsPage = currentPath.startsWith("/projects/") && currentPath !== "/projects" && currentPath !== "/projects/"
  
  let routeProjectId: string | null = null
  let activeSubTab = "tasks"

  if (isDetailsPage) {
    const parts = currentPath.split("/").filter(Boolean) // e.g. ["projects", "123-abc", "tasks"]
    routeProjectId = parts[1] || null
    if (parts[2] === "members") {
      activeSubTab = "members"
    } else if (parts[2] === "logs") {
      activeSubTab = "logs"
    } else {
      activeSubTab = "tasks"
    }
  }

  // --- React Query Hooks ---
  const { data: projectsData, isLoading: isProjectsLoading, error: projectsError } = useProjects({
    status: statusFilter === "all" ? null : statusFilter,
    search: searchQuery || null,
  })
  const projects = React.useMemo(() => projectsData ?? [], [projectsData])
  const isLoading = isProjectsLoading

  const { data: projectDetails, isLoading: isDetailsLoading, error: detailsError } = useProjectDetails(routeProjectId)
  const activeProject = projectDetails ?? null
  const isLoadingDetails = isDetailsLoading

  const { data: projectMembersData, error: projectMembersError } = useProjectMembers(routeProjectId)
  const detailedMembers = React.useMemo(() => projectMembersData ?? [], [projectMembersData])

  const deleteProjectMutation = useDeleteProject()
  const isDeleting = deleteProjectMutation.isPending

  // --- Error Toast Effects ---
  React.useEffect(() => {
    if (projectsError) {
      console.error("Failed to load projects list:", projectsError)
      toast.error("Failed to load projects list")
    }
  }, [projectsError])

  React.useEffect(() => {
    if (detailsError) {
      console.error("Failed to load project details:", detailsError)
      toast.error("Failed to load project details")
      navigate("/projects")
    }
  }, [detailsError, navigate])

  React.useEffect(() => {
    if (projectMembersError) {
      console.error("Failed to load project members:", projectMembersError)
    }
  }, [projectMembersError])

  // Open Create Drawer
  const handleOpenAdd = () => {
    setEditProjectId(null)
    setIsFormDrawerOpen(true)
  }

  // Open Edit Drawer
  const handleOpenEdit = (projectIdToEdit: string) => {
    setEditProjectId(projectIdToEdit)
    setIsFormDrawerOpen(true)
  }

  const handleConfirmDelete = async () => {
    if (!projectToDelete) return
    try {
      await deleteProjectMutation.mutateAsync(projectToDelete.id)
      toast.success("Project deleted successfully!")
      setProjectToDelete(null)
      
      // If deleted project was the active view page, navigate back
      if (routeProjectId === projectToDelete.id) {
        navigate("/projects")
      }
    } catch (error) {
      console.error(error)
      toast.error(getErrorMessage(error, "Failed to delete project"))
    }
  }

  const handleFormSuccess = () => {
    // React Query handles automatic caching invalidation and refetching
  }

  const getStatusBadge = (status: Project["status"]) => {
    switch (status) {
      case "planned":
        return <Badge variant="secondary">Planned</Badge>
      case "in_progress":
        return <Badge className="bg-blue-100 dark:bg-blue-900/30 text-blue-800 dark:text-blue-300">In Progress</Badge>
      case "completed":
        return <Badge className="bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-300">Completed</Badge>
      case "on_hold":
        return <Badge className="bg-orange-100 dark:bg-orange-900/30 text-orange-800 dark:text-orange-300">On Hold</Badge>
      case "cancelled":
        return <Badge variant="destructive">Cancelled</Badge>
      default:
        return <Badge variant="outline">{status}</Badge>
    }
  }

  return (
    <div className="flex flex-1 flex-col">
      {/* ------------------------------------------------------------- */}
      {/* 1. Project Details View */}
      {/* ------------------------------------------------------------- */}
      {isDetailsPage && routeProjectId ? (
        isLoadingDetails || !activeProject ? (
          <div className="flex flex-1 items-center justify-center p-8">
            <div className="flex items-center gap-2 text-muted-foreground">
              <IconLoader className="size-5 animate-spin" />
              <span>Loading project details...</span>
            </div>
          </div>
        ) : (
          <div className="flex flex-1 flex-col">
            {/* Header banner */}
            <div className="flex flex-col gap-4 px-4 lg:px-6 py-4 md:py-6 border-b bg-card text-card-foreground">
              <div className="flex items-center justify-between">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => navigate("/projects")}
                  className="text-xs -ml-2 text-muted-foreground hover:text-foreground"
                >
                  <IconArrowLeft className="size-4 mr-1" />
                  <span>Back to Projects</span>
                </Button>
                {isAdmin && (
                  <div className="flex items-center gap-2">
                    <Button size="sm" variant="outline" onClick={() => handleOpenEdit(activeProject.id)}>
                      <IconEdit className="size-4 mr-1" />
                      <span>Edit Project</span>
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="border-destructive/30 text-destructive hover:bg-destructive/10"
                      onClick={() => setProjectToDelete(activeProject)}
                    >
                      <IconTrash className="size-4 mr-1" />
                      <span>Delete</span>
                    </Button>
                  </div>
                )}
              </div>

              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mt-2">
                <div className="flex items-center gap-3">
                  <div
                    className="size-5 rounded-md border border-foreground/10 shrink-0"
                    style={{ backgroundColor: activeProject.colorHex }}
                  />
                  <h1 className="text-2xl font-bold tracking-tight text-foreground">{activeProject.title}</h1>
                  {getStatusBadge(activeProject.status)}
                </div>
              </div>

              {activeProject.description && (
                <p className="text-sm text-muted-foreground max-w-3xl mt-1 leading-relaxed">
                  {activeProject.description}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 mt-2 text-xs text-muted-foreground">
                <div className="flex items-center gap-1.5">
                  <IconCalendar className="size-4 text-muted-foreground" />
                  <span>
                    Start: <strong>{activeProject.startDate || "Not scheduled"}</strong>
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <IconCalendar className="size-4 text-muted-foreground" />
                  <span>
                    Due: <strong>{activeProject.endDate || "No deadline"}</strong>
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <IconUser className="size-4 text-muted-foreground" />
                  <span>
                    Members: <strong>{detailedMembers.length} active</strong>
                  </span>
                </div>
              </div>
            </div>

            {/* Sub-Tabs View */}
            <div className="flex-1 p-4 lg:p-6">
              <Tabs
                value={activeSubTab}
                onValueChange={(val) => navigate(`/projects/${routeProjectId}/${val}`)}
                className="w-full flex flex-col gap-6"
              >
                <TabsList className="flex w-fit bg-muted p-1 rounded-md">
                  <TabsTrigger value="tasks">Tasks</TabsTrigger>
                  <TabsTrigger value="members">Members</TabsTrigger>
                  <TabsTrigger value="logs">Work Logs</TabsTrigger>
                </TabsList>

                <TabsContent value="tasks" className="mt-0 outline-hidden">
                  <ProjectTasksTab projectId={routeProjectId} members={detailedMembers} />
                </TabsContent>

                <TabsContent value="members" className="mt-0 outline-hidden">
                  <ProjectMembersTab
                    projectId={routeProjectId}
                    members={detailedMembers}
                  />
                </TabsContent>

                <TabsContent value="logs" className="mt-0 outline-hidden">
                  <ProjectLogsTab projectId={routeProjectId} />
                </TabsContent>
              </Tabs>
            </div>
          </div>
        )
      ) : (
        /* ------------------------------------------------------------- */
        /* 2. Projects List Grid View */
        /* ------------------------------------------------------------- */
        <div className="flex flex-1 flex-col">
          {/* Header panel */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 px-4 lg:px-6 py-4 md:py-6">
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2">
                <h2 className="text-2xl font-bold tracking-tight text-foreground">Projects</h2>
              </div>
              <p className="text-sm text-muted-foreground">
                Monitor and manage organization projects, member assignments, and deliverables.
              </p>
            </div>
            {isAdmin && (
              <div className="flex items-center gap-2">
                <Button onClick={handleOpenAdd} className="w-full md:w-auto">
                  <IconPlus className="size-4 mr-1" />
                  <span>Add Project</span>
                </Button>
              </div>
            )}
          </div>

          {/* Filters Bar */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 px-4 lg:px-6 mb-6">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 w-full md:w-auto">
              {/* Search bar */}
              <div className="relative w-full sm:w-64">
                <Input
                  type="text"
                  placeholder="Search projects..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full"
                />
              </div>
              {/* Status select filter */}
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger id="status-filter" className="w-full sm:w-48">
                  <SelectValue placeholder="All Projects" />
                </SelectTrigger>
                <SelectContent side="bottom">
                  <SelectItem value="all">All Projects</SelectItem>
                  <SelectItem value="planned">Planned</SelectItem>
                  <SelectItem value="in_progress">In Progress</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                  <SelectItem value="on_hold">On Hold</SelectItem>
                  <SelectItem value="cancelled">Cancelled</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Grid Content list */}
          <div className="flex-1 px-4 lg:px-6 pb-12">
            {isLoading ? (
              <div className="flex h-48 items-center justify-center text-muted-foreground gap-2">
                <IconLoader className="size-5 animate-spin" />
                <span>Loading projects grid...</span>
              </div>
            ) : projects.length === 0 ? (
              <div className="flex flex-col items-center justify-center p-12 text-center text-muted-foreground border border-dashed rounded-xl bg-card max-w-lg mx-auto mt-6">
                <IconFolder className="size-12 text-muted-foreground/40 mb-3" />
                <h3 className="font-semibold text-foreground text-lg">
                  {isAdmin ? "No Projects Found" : "No Assigned Projects"}
                </h3>
                <p className="text-sm max-w-sm mt-1 mb-4">
                  {isAdmin
                    ? "Create a new project workspace to assign employees and start recording work logs."
                    : "You are not currently assigned to any projects. Please contact your administrator or project manager to get access."}
                </p>
                {isAdmin && (
                  <Button onClick={handleOpenAdd}>
                    <IconPlus className="size-4 mr-1" />
                    <span>Create Project</span>
                  </Button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-8">
                {projects.map((project) => (
                  <Card key={project.id} size="sm" className="flex flex-col h-full justify-between hover:shadow-md transition-all duration-200">
                    <CardHeader className="flex flex-row items-center justify-between pb-2 gap-2">
                      <div className="flex items-center gap-2 overflow-hidden flex-1">
                        <div
                          className="size-3.5 rounded border border-foreground/10 shrink-0"
                          style={{ backgroundColor: project.colorHex || "#3B82F6" }}
                        />
                        <CardTitle className="truncate font-semibold text-sm select-none">
                          {project.title}
                        </CardTitle>
                      </div>
                      {/* Actions Dropdown */}
                      {isAdmin && (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="size-7 text-muted-foreground">
                              <IconDotsVertical className="size-4" />
                              <span className="sr-only">Actions</span>
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-32">
                            <DropdownMenuItem onClick={() => navigate(`/projects/${project.id}/tasks`)}>
                              View Details
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleOpenEdit(project.id)}>
                              Edit Project
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem variant="destructive" onClick={() => setProjectToDelete(project)}>
                              Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      )}
                    </CardHeader>
                    
                    <CardContent className="flex-1 py-1">
                      <p className="text-xs text-muted-foreground line-clamp-3 h-12 overflow-hidden select-none break-words leading-relaxed">
                        {project.description || "No description provided."}
                      </p>
                      <div className="mt-2 select-none">
                        {getStatusBadge(project.status)}
                      </div>
                    </CardContent>

                    <CardFooter className="flex items-center justify-between border-t pt-3 mt-1">
                      <div className="flex items-center">
                        {project.members && project.members.length > 0 ? (
                          <AvatarGroup data-size="sm">
                            {project.members.slice(0, project.members.length > 3 ? 2 : 3).map((m) => (
                              <Avatar key={m.employeeId} size="sm" className="size-6 ring-2 ring-background">
                                <AvatarImage src={m.avatarUrl || ""} />
                                <AvatarFallback className="text-[10px]">
                                  {m.firstName.charAt(0) || ""}{m.lastName.charAt(0) || ""}
                                </AvatarFallback>
                              </Avatar>
                            ))}
                            {project.members.length > 3 && (
                              <AvatarGroupCount className="size-6 text-[10px] ring-2 ring-background">
                                +{project.members.length - 2}
                              </AvatarGroupCount>
                            )}
                          </AvatarGroup>
                        ) : (
                          <span className="text-[10px] text-muted-foreground">No members</span>
                        )}
                      </div>

                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => navigate(`/projects/${project.id}/tasks`)}
                        className="text-xs text-primary hover:text-primary/80 h-8 px-2 flex items-center gap-1"
                      >
                        <span>Go to Project</span>
                        <IconArrowRight className="size-3.5" />
                      </Button>
                    </CardFooter>
                  </Card>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* 3. Global Drawer & Modal Components */}
      {/* ------------------------------------------------------------- */}
      
      {/* Add / Edit Project Drawer (rendered globally to avoid early returns context bugs) */}
      <ProjectFormDrawer
        open={isFormDrawerOpen}
        onOpenChange={setIsFormDrawerOpen}
        projectId={editProjectId}
        onSuccess={handleFormSuccess}
      />

      {/* Delete Confirmation Dialog */}
      <Dialog open={!!projectToDelete} onOpenChange={(open) => !open && setProjectToDelete(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete Project</DialogTitle>
            <DialogDescription>
              Are you sure you want to permanently delete <strong>{projectToDelete?.title}</strong>? This action cannot be undone and will delete all project task references and assignments.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setProjectToDelete(null)}
              disabled={isDeleting}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleConfirmDelete}
              disabled={isDeleting}
            >
              {isDeleting ? "Deleting..." : "Delete Project"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
