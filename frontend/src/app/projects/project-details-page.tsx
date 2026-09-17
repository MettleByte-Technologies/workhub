import * as React from "react"
import { useParams, useNavigate } from "react-router-dom"
import { toast } from "sonner"
import {
  IconArrowLeft,
  IconTrash,
  IconEdit,
  IconLoader,
  IconUserSquareRounded,
  IconCalendarDue,
  IconCalendarWeek,
} from "@tabler/icons-react"

import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs"
import { type Project } from "@/lib/projects"
import {
  useProjectDetails,
  useProjectMembers,
  useDeleteProject,
} from "@/features/projects/hooks/use-projects"
import { useAuth } from "@/hooks/use-auth"
import { ProjectFormDrawer } from "@/components/project-form-drawer"
import { getErrorMessage } from "@/lib/utils"

import { ProjectTasksTab } from "./project-tasks-tab"
import { ProjectMembersTab } from "./project-members-tab"
import { ProjectLogsTab } from "./project-logs-tab"

function getStatusBadge(status: Project["status"]) {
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

export default function ProjectDetailsPage() {
  const auth = useAuth()
  const isAdmin = auth.status === "authenticated" && auth.user?.role === "admin"

  const { id: routeProjectId, "*": splat } = useParams<{ id: string; "*": string }>()
  const navigate = useNavigate()

  // Determine active sub-tab from route
  const subTabFromPath = splat?.split("/").filter(Boolean)[0]
  const activeSubTab = subTabFromPath === "members" ? "members" : subTabFromPath === "logs" ? "logs" : "tasks"

  // Form Drawer States
  const [isFormDrawerOpen, setIsFormDrawerOpen] = React.useState(false)
  const [editProjectId, setEditProjectId] = React.useState<string | null>(null)

  // Delete Modal States
  const [projectToDelete, setProjectToDelete] = React.useState<Project | null>(null)

  // --- React Query Hooks ---
  const {
    data: projectDetails,
    isLoading: isLoadingDetails,
    error: detailsError,
  } = useProjectDetails(routeProjectId || null)
  const activeProject = projectDetails ?? null

  const { data: projectMembersData, error: projectMembersError } = useProjectMembers(routeProjectId || null)
  const detailedMembers = React.useMemo(() => projectMembersData ?? [], [projectMembersData])

  const deleteProjectMutation = useDeleteProject()
  const isDeleting = deleteProjectMutation.isPending

  // --- Error Toast Effects ---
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
      navigate("/projects")
    } catch (error) {
      console.error(error)
      toast.error(getErrorMessage(error, "Failed to delete project"))
    }
  }

  if (isLoadingDetails || !activeProject) {
    return (
      <div className="flex flex-1 items-center justify-center p-8">
        <div className="flex items-center gap-2 text-muted-foreground">
          <IconLoader className="size-5 animate-spin" />
          <span>Loading project details...</span>
        </div>
      </div>
    )
  }

  return (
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
              style={{ backgroundColor: activeProject.colorHex || "#3B82F6" }}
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
            <IconCalendarWeek className="size-4 text-muted-foreground" />
            <span>
              Start: <strong>{activeProject.startDate || "Not scheduled"}</strong>
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <IconCalendarDue className="size-4 text-muted-foreground" />
            <span>
              Due: <strong>{activeProject.endDate || "No deadline"}</strong>
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <IconUserSquareRounded className="size-4 text-muted-foreground" />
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
            <ProjectTasksTab projectId={routeProjectId!} members={detailedMembers} />
          </TabsContent>

          <TabsContent value="members" className="mt-0 outline-hidden">
            <ProjectMembersTab projectId={routeProjectId!} members={detailedMembers} />
          </TabsContent>

          <TabsContent value="logs" className="mt-0 outline-hidden">
            <ProjectLogsTab projectId={routeProjectId!} />
          </TabsContent>
        </Tabs>
      </div>

      {/* Add / Edit Project Drawer */}
      <ProjectFormDrawer
        open={isFormDrawerOpen}
        onOpenChange={setIsFormDrawerOpen}
        projectId={editProjectId}
        onSuccess={() => {}}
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
