import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@/components/ui/avatar"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"

export interface AssigneeAvatarItem {
  id: string
  name: string
  photoUrl?: string | null
}

export interface AssigneeAvatarsProps {
  assignees?: AssigneeAvatarItem[] | null
  maxVisible?: number
  size?: "default" | "sm" | "lg"
  className?: string
}

function getInitials(name: string): string {
  if (!name) return "?"
  const parts = name.trim().split(/\s+/)
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase()
  }
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

export function AssigneeAvatars({
  assignees,
  maxVisible = 3,
  size = "sm",
  className,
}: AssigneeAvatarsProps) {
  if (!assignees || assignees.length === 0) {
    return <span className="text-sm text-muted-foreground">-</span>
  }

  const total = assignees.length
  const shouldTruncate = total > maxVisible
  const visibleAssignees = shouldTruncate
    ? assignees.slice(0, maxVisible - 1)
    : assignees.slice(0, maxVisible)
  const extraCount = shouldTruncate ? total - (maxVisible - 1) : 0

  return (
    <div className={cn("flex items-center -space-x-1.5", className)}>
      {visibleAssignees.map((assignee, index) => (
        <Tooltip key={assignee.id || index}>
          <TooltipTrigger asChild>
            <Avatar
              size={size}
              className="ring-2 ring-background cursor-default shrink-0 hover:z-10 transition-transform"
            >
              <AvatarImage src={assignee.photoUrl || undefined} alt={assignee.name} />
              <AvatarFallback className="text-[10px] font-medium uppercase">
                {getInitials(assignee.name)}
              </AvatarFallback>
            </Avatar>
          </TooltipTrigger>
          <TooltipContent side="top">
            <p>{assignee.name}</p>
          </TooltipContent>
        </Tooltip>
      ))}

      {extraCount > 0 && (
        <div
          className={cn(
            "relative flex shrink-0 items-center justify-center rounded-full bg-muted font-medium text-muted-foreground ring-2 ring-background select-none",
            size === "sm" && "size-6 text-[10px]",
            size === "default" && "size-8 text-xs",
            size === "lg" && "size-10 text-sm"
          )}
        >
          +{extraCount}
        </div>
      )}
    </div>
  )
}
