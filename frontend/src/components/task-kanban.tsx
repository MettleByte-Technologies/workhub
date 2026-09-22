"use client"

import * as React from "react"
import {
  DndContext,
  DragOverlay,
  closestCorners,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragStartEvent,
  type DragEndEvent,
} from "@dnd-kit/core"
import { sortableKeyboardCoordinates } from "@dnd-kit/sortable"
import { useDroppable } from "@dnd-kit/core"
import { useDraggable } from "@dnd-kit/core"

import { cn } from "@/lib/utils"
import type { ProjectTask } from "@/lib/tasks"
import { taskPriorityMap, taskStatusMap } from "@/lib/badge-maps"
import { Badge } from "@/components/ui/badge"
import { AssigneeAvatars } from "@/components/assignee-avatars"
import { IconClock, IconDotsVertical } from "@tabler/icons-react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Button } from "@/components/ui/button"

const statusColumns: { id: ProjectTask["status"]; title: string }[] = [
  { id: "todo", title: "To Do" },
  { id: "in_progress", title: "In Progress" },
  { id: "in_review", title: "In Review" },
  { id: "done", title: "Done" },
  { id: "blocked", title: "Blocked" },
]

const priorityLabels: Record<ProjectTask["priority"], string> = {
  urgent: "Urgent",
  high: "High",
  medium: "Medium",
  low: "Low",
}

interface TaskKanbanProps {
  data: ProjectTask[]
  isAdmin?: boolean
  onEdit?: (task: ProjectTask) => void
  onDelete?: (task: ProjectTask) => void
  onStatusChange?: (id: string, status: ProjectTask["status"]) => void
}

export function TaskKanban({
  data,
  isAdmin,
  onEdit,
  onDelete,
  onStatusChange,
}: TaskKanbanProps) {
  const [activeTask, setActiveTask] = React.useState<ProjectTask | null>(null)
  
  // Create an optimistic local state so drag and drop feels instant
  const [tasks, setTasks] = React.useState<ProjectTask[]>(data)

  React.useEffect(() => {
    setTasks(data)
  }, [data])

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 5,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  )

  const handleDragStart = (event: DragStartEvent) => {
    const { active } = event
    const task = tasks.find((t) => t.id === active.id)
    if (task) {
      setActiveTask(task)
    }
  }

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event
    setActiveTask(null)

    if (!over) return

    const activeId = active.id as string
    const overId = over.id as ProjectTask["status"]

    const activeTask = tasks.find((t) => t.id === activeId)
    
    if (activeTask && activeTask.status !== overId) {
      // Optimistic update
      setTasks((prev) =>
        prev.map((t) => (t.id === activeId ? { ...t, status: overId } : t))
      )
      onStatusChange?.(activeId, overId)
    }
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
    >
      <div className="flex w-full gap-4 overflow-x-auto pb-4 min-w-0 max-w-full">
        {statusColumns.map((col) => (
          <KanbanColumn
            key={col.id}
            id={col.id}
            title={col.title}
            tasks={tasks.filter((t) => t.status === col.id)}
            isAdmin={isAdmin}
            onEdit={onEdit}
            onDelete={onDelete}
          />
        ))}
      </div>
      <DragOverlay>
        {activeTask ? (
          <KanbanCard
            task={activeTask}
            isOverlay
            isAdmin={isAdmin}
            onEdit={onEdit}
            onDelete={onDelete}
          />
        ) : null}
      </DragOverlay>
    </DndContext>
  )
}

const statusColorMap: Record<ProjectTask["status"], string> = {
  todo: "text-zinc-600 dark:text-zinc-400",
  in_progress: "text-blue-700 dark:text-blue-400",
  in_review: "text-purple-700 dark:text-purple-400",
  done: "text-green-700 dark:text-green-400",
  blocked: "text-destructive",
}

function KanbanColumn({
  id,
  title,
  tasks,
  isAdmin,
  onEdit,
  onDelete,
}: {
  id: ProjectTask["status"]
  title: string
  tasks: ProjectTask[]
  isAdmin?: boolean
  onEdit?: (task: ProjectTask) => void
  onDelete?: (task: ProjectTask) => void
}) {
  const { setNodeRef, isOver } = useDroppable({
    id,
  })

  return (
    <div className="flex flex-col gap-3 w-[280px] min-w-[280px] max-w-[280px] shrink-0 rounded-xl bg-background shadow-sm border p-3 h-full">
      <div className="flex items-center gap-2 mb-2 px-1">
        <span className={cn("font-semibold text-sm flex items-center gap-1.5", statusColorMap[id])}>
          <span className="inline-block size-1.5 rounded-full bg-current opacity-70" />
          {title}
        </span>
        <Badge variant={taskStatusMap[id]} className="px-1.5 h-5 text-[11px] rounded-full">
          {tasks.length}
        </Badge>
      </div>

      <div
        ref={setNodeRef}
        className={cn(
          "flex flex-col gap-3 min-h-[200px] transition-colors rounded-lg",
          isOver && "bg-muted/50"
        )}
      >
        {tasks.map((task) => (
          <KanbanCard
            key={task.id}
            task={task}
            isAdmin={isAdmin}
            onEdit={onEdit}
            onDelete={onDelete}
          />
        ))}
      </div>
    </div>
  )
}

function KanbanCard({
  task,
  isOverlay,
  isAdmin,
  onEdit,
  onDelete,
}: {
  task: ProjectTask
  isOverlay?: boolean
  isAdmin?: boolean
  onEdit?: (task: ProjectTask) => void
  onDelete?: (task: ProjectTask) => void
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: task.id,
    data: task,
  })

  const style = transform
    ? {
        transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`,
      }
    : undefined

  let dateStr = ""
  if (task.dueDate) {
    try {
      const date = new Date(task.dueDate)
      dateStr = date.toLocaleDateString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
      })
    } catch {
      dateStr = task.dueDate
    }
  }

  // Need to prevent drag listeners from intercepting menu clicks
  const actionMenu = (isAdmin || onEdit || onDelete) && (
    <div onPointerDown={(e) => e.stopPropagation()}>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="size-7 h-7 w-7 text-muted-foreground hover:bg-muted/50 -mr-2"
          >
            <IconDotsVertical className="size-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {onEdit && (
            <DropdownMenuItem onClick={() => onEdit(task)}>
              Edit task
            </DropdownMenuItem>
          )}
          {onDelete && (
            <DropdownMenuItem
              variant="destructive"
              onClick={() => onDelete(task)}
            >
              Delete task
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        "group flex flex-col gap-3 rounded-xl bg-muted/50 p-4 text-card-foreground shadow-sm relative",
        isDragging && !isOverlay ? "opacity-30" : "opacity-100",
        isOverlay ? "rotate-2 scale-105 shadow-md cursor-grabbing" : "cursor-grab hover:shadow-md transition-all"
      )}
      {...attributes}
      {...listeners}
    >
      <div className="flex items-start justify-between gap-2">
        {task.projectName ? (
          <Badge variant="neutral">
            {task.projectName}
          </Badge>
        ) : (
          <div /> // Spacer
        )}
        <div className="flex items-center gap-2">
          <Badge variant={taskPriorityMap[task.priority]}>            
            {priorityLabels[task.priority]}
          </Badge>          
          {actionMenu}
        </div>
      </div>

      <h4 className="font-semibold text-sm leading-tight line-clamp-2">
        {task.name}
      </h4>

      {dateStr && (
        <div className="flex items-center text-xs text-muted-foreground">
          <IconClock className="size-3.5 mr-1" />
          Due: {dateStr}
        </div>
      )}

      <div className="flex items-center justify-between mt-1">
        <AssigneeAvatars assignees={task.assignees} />
      </div>
    </div>
  )
}
