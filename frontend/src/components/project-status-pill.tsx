import { toast } from "sonner"
import { IconChevronDown, IconCheck, IconLoader } from "@tabler/icons-react"
import { Badge } from "@/components/ui/badge"
import { projectStatusMap } from "@/lib/badge-maps"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { type Project } from "@/lib/projects"
import { useUpdateProjectStatus } from "@/features/projects/hooks/use-projects"
import { cn, getErrorMessage } from "@/lib/utils"

export const projectStatusOptions: { value: Project["status"]; label: string; dotColor: string }[] = [
  { value: "planned", label: "Planned", dotColor: "bg-zinc-400 dark:bg-zinc-500" },
  { value: "in_progress", label: "In Progress", dotColor: "bg-blue-500" },
  { value: "completed", label: "Completed", dotColor: "bg-green-500" },
  { value: "on_hold", label: "On Hold", dotColor: "bg-amber-500" },
  { value: "cancelled", label: "Cancelled", dotColor: "bg-destructive" },
]

export const projectStatusLabels: Record<Project["status"], string> = {
  planned: "Planned",
  in_progress: "In Progress",
  completed: "Completed",
  on_hold: "On Hold",
  cancelled: "Cancelled",
}

interface ProjectStatusPillProps {
  projectId: string
  status: Project["status"]
  canEdit?: boolean
  className?: string
}

export function ProjectStatusPill({
  projectId,
  status,
  canEdit = false,
  className,
}: ProjectStatusPillProps) {
  const updateProjectStatusMutation = useUpdateProjectStatus()
  const isUpdating = updateProjectStatusMutation.isPending

  const handleStatusChange = async (newStatus: Project["status"]) => {
    if (status === newStatus) return
    try {
      await updateProjectStatusMutation.mutateAsync({
        id: projectId,
        status: newStatus,
      })
      toast.success(`Project status changed to ${projectStatusLabels[newStatus]}`)
    } catch (error) {
      console.error("Failed to update project status:", error)
      toast.error(getErrorMessage(error, "Failed to update project status"))
    }
  }

  const currentOption = projectStatusOptions.find((o) => o.value === status)

  if (!canEdit) {
    return (
      <Badge
        variant={projectStatusMap[status]}
        className={cn("gap-1.5 px-2.5 py-1 text-xs font-medium select-none", className)}
      >
        <span
          className={cn("size-1.5 rounded-full shrink-0", currentOption?.dotColor || "bg-current")}
        />
        <span>{projectStatusLabels[status] || status}</span>
      </Badge>
    )
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild disabled={isUpdating}>
        <button
          type="button"
          onClick={(e) => e.stopPropagation()}
          className="outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-full cursor-pointer disabled:cursor-not-allowed disabled:opacity-70 group inline-flex"
          title="Change project status"
        >
          <Badge
            variant={projectStatusMap[status]}
            className={cn(
              "gap-1.5 cursor-pointer transition-all hover:ring-1 hover:ring-foreground/20 px-2.5 py-1 text-xs font-medium select-none",
              className
            )}
          >
            {isUpdating ? (
              <IconLoader className="size-3 animate-spin text-current" />
            ) : (
              <span
                className={cn("size-1.5 rounded-full shrink-0", currentOption?.dotColor || "bg-current")}
              />
            )}
            <span>{projectStatusLabels[status] || status}</span>
            <IconChevronDown className="size-3 text-current opacity-60 group-hover:opacity-100 transition-opacity" />
          </Badge>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-44" onClick={(e) => e.stopPropagation()}>
        {projectStatusOptions.map((opt) => {
          const isSelected = status === opt.value
          return (
            <DropdownMenuItem
              key={opt.value}
              onClick={() => handleStatusChange(opt.value)}
              className="flex items-center justify-between text-xs cursor-pointer py-1.5"
            >
              <div className="flex items-center gap-2">
                <span className={cn("size-2 rounded-full shrink-0", opt.dotColor)} />
                <span className={isSelected ? "font-semibold text-foreground" : "text-muted-foreground"}>
                  {opt.label}
                </span>
              </div>
              {isSelected && <IconCheck className="size-3.5 text-primary ml-2 shrink-0" />}
            </DropdownMenuItem>
          )
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
