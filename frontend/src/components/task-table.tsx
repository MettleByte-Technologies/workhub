import * as React from "react"
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
  type VisibilityState,
  type PaginationState,
  type RowSelectionState,
  type OnChangeFn,
} from "@tanstack/react-table"

import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  IconDotsVertical,
} from "@tabler/icons-react"
import type { ProjectTask } from "@/lib/tasks"
import { AssigneeAvatars } from "@/components/assignee-avatars"
import { DataTablePagination } from "@/components/ui/data-table-pagination"
import { DataTableViewOptions } from "@/components/ui/data-table-view-options"
import { DataTableColumnHeader } from "@/components/ui/data-table-column-header"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"

function TruncatedText({
  text,
  className,
  onClick,
}: {
  text: string
  className?: string
  onClick?: () => void
}) {
  const ref = React.useRef<HTMLSpanElement>(null)
  const [isTruncated, setIsTruncated] = React.useState(false)

  const checkTruncation = React.useCallback(() => {
    const el = ref.current
    if (el) {
      const hasOverflow =
        el.scrollWidth > el.clientWidth || el.scrollHeight > el.clientHeight
      setIsTruncated(hasOverflow)
    }
  }, [])

  React.useEffect(() => {
    checkTruncation()
    const el = ref.current
    if (!el) return

    const observer = new ResizeObserver(() => {
      checkTruncation()
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [text, checkTruncation])

  const handleKeyDown = onClick
    ? (e: React.KeyboardEvent<HTMLSpanElement>) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault()
          onClick()
        }
      }
    : undefined

  if (!isTruncated) {
    return (
      <span
        ref={ref}
        className={className}
        onMouseEnter={checkTruncation}
        onClick={onClick}
        onKeyDown={handleKeyDown}
        role={onClick ? "button" : undefined}
        tabIndex={onClick ? 0 : undefined}
      >
        {text}
      </span>
    )
  }

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          ref={ref}
          className={className}
          onMouseEnter={checkTruncation}
          onClick={onClick}
          onKeyDown={handleKeyDown}
          role={onClick ? "button" : undefined}
          tabIndex={onClick ? 0 : undefined}
        >
          {text}
        </span>
      </TooltipTrigger>
      <TooltipContent side="top" className="max-w-xs break-words">
        <p>{text}</p>
      </TooltipContent>
    </Tooltip>
  )
}

// --- Badge Configs ---

const priorityConfig: Record<
  ProjectTask["priority"],
  { label: string; className: string }
> = {
  urgent: {
    label: "Urgent",
    className:
      "bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-800",
  },
  high: {
    label: "High",
    className:
      "bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950/40 dark:text-orange-300 dark:border-orange-800",
  },
  medium: {
    label: "Medium",
    className:
      "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800",
  },
  low: {
    label: "Low",
    className:
      "bg-zinc-50 text-zinc-600 border-zinc-200 dark:bg-zinc-800/50 dark:text-zinc-400 dark:border-zinc-700",
  },
}

const statusConfig: Record<
  ProjectTask["status"],
  { label: string; className: string }
> = {
  todo: {
    label: "To Do",
    className:
      "bg-zinc-50 text-zinc-600 border-zinc-200 dark:bg-zinc-800/50 dark:text-zinc-400 dark:border-zinc-700",
  },
  in_progress: {
    label: "In Progress",
    className:
      "bg-blue-100 dark:bg-blue-900/30 text-blue-800 dark:text-blue-300",
  },
  in_review: {
    label: "In Review",
    className:
      "bg-purple-100 dark:bg-purple-900/30 text-purple-800 dark:text-purple-300",
  },
  done: {
    label: "Done",
    className:
      "bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-300",
  },
  blocked: {
    label: "Blocked",
    className:
      "bg-red-100 dark:bg-red-900/30 text-red-800 dark:text-red-300",
  },
}

export function TaskTable({
  data,
  totalCount,
  pagination,
  onPaginationChange,
  sorting,
  onSortingChange,
  isAdmin,
  onEdit,
  onDelete,
  onStatusChange,
  rowSelection: controlledRowSelection,
  onRowSelectionChange: setControlledRowSelection,
  className,
  hideToolbar = false,
  toolbarRight,
}: {
  data: ProjectTask[]
  totalCount: number
  pagination: PaginationState
  onPaginationChange: React.Dispatch<React.SetStateAction<PaginationState>>
  sorting: SortingState
  onSortingChange: React.Dispatch<React.SetStateAction<SortingState>>
  isAdmin: boolean
  onEdit?: (task: ProjectTask) => void
  onDelete?: (task: ProjectTask) => void
  onStatusChange?: (taskId: string, status: ProjectTask["status"]) => void
  rowSelection?: RowSelectionState
  onRowSelectionChange?: OnChangeFn<RowSelectionState>
  className?: string
  hideToolbar?: boolean
  toolbarRight?: React.ReactNode
}) {
  const columns = React.useMemo<ColumnDef<ProjectTask>[]>(() => {
    const cols: ColumnDef<ProjectTask>[] = [
      {
        id: "select",
        header: ({ table }) => (
          <div className="flex items-center justify-center">
            <Checkbox
              checked={
                table.getIsAllPageRowsSelected() ||
                (table.getIsSomePageRowsSelected() && "indeterminate")
              }
              onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
              aria-label="Select all"
            />
          </div>
        ),
        cell: ({ row }) => (
          <div className="flex items-center justify-center">
            <Checkbox
              checked={row.getIsSelected()}
              onCheckedChange={(value) => row.toggleSelected(!!value)}
              aria-label="Select row"
            />
          </div>
        ),
        enableSorting: false,
        enableHiding: false,
      },
      {
        accessorKey: "name",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Task" />
        ),
        cell: ({ row }) => {
          const task = row.original
          return (
            <div className="flex flex-col gap-0.5 max-w-sm">
              <TruncatedText
                text={task.name}
                className={cn(
                  "text-sm font-semibold text-foreground line-clamp-1 break-words text-left",
                  onEdit
                    ? "cursor-pointer hover:underline hover:text-primary transition-colors focus-visible:outline-none focus-visible:underline"
                    : "cursor-default"
                )}
                onClick={onEdit ? () => onEdit(task) : undefined}
              />
              <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                {task.projectName && (
                  <span className="text-[10px] bg-muted text-muted-foreground px-1.5 py-0.5 rounded font-medium truncate max-w-[120px]">
                    {task.projectName}
                  </span>
                )}
                {task.description && (
                  <TruncatedText
                    text={task.description}
                    className="text-xs text-muted-foreground line-clamp-1 cursor-default"
                  />
                )}
              </div>
            </div>
          )
        },
        enableHiding: false,
      },
      {
        accessorKey: "priority",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Priority" />
        ),
        cell: ({ row }) => {
          const priority = priorityConfig[row.original.priority]
          return (
            <Badge
              variant="outline"
              className={`text-xs font-medium ${priority.className}`}
            >
              {priority.label}
            </Badge>
          )
        },
      },
      {
        accessorKey: "dueDate",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Due Date" />
        ),
        cell: ({ row }) => {
          const dateStr = row.original.dueDate
          if (!dateStr) return "-"
          try {
            const date = new Date(dateStr)
            return date.toLocaleDateString("en-US", {
              year: "numeric",
              month: "short",
              day: "numeric",
            })
          } catch {
            return dateStr
          }
        },
      },
      {
        accessorKey: "assignees",
        id: "assignees",
        header: "Assignees",
        cell: ({ row }) => {
          return <AssigneeAvatars assignees={row.original.assignees} />
        },
        enableSorting: false,
      },
      {
        accessorKey: "status",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Status" />
        ),
        cell: ({ row }) => {
          const task = row.original
          return (
            <Select
              value={task.status}
              onValueChange={(val) =>
                onStatusChange?.(task.id, val as ProjectTask["status"])
              }
            >
              <SelectTrigger className="h-8 w-28 text-xs bg-background">
                <SelectValue>
                  <Badge className={`text-xs ${statusConfig[task.status].className}`}>
                    {statusConfig[task.status].label}
                  </Badge>
                </SelectValue>
              </SelectTrigger>
              <SelectContent side="bottom" className="w-28">
                <SelectItem value="todo">To Do</SelectItem>
                <SelectItem value="in_progress">In Progress</SelectItem>
                <SelectItem value="in_review">In Review</SelectItem>
                <SelectItem value="done">Done</SelectItem>
                <SelectItem value="blocked">Blocked</SelectItem>
              </SelectContent>
            </Select>
          )
        },
      },
    ]

    if (isAdmin || onEdit || onDelete) {
      cols.push({
        id: "actions",
        cell: ({ row }) => {
          const task = row.original
          return (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  className="flex size-8 text-muted-foreground data-[state=open]:bg-muted ml-auto"
                  size="icon"
                >
                  <IconDotsVertical className="size-4" />
                  <span className="sr-only">Open menu</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-32">
                <DropdownMenuItem onClick={() => onEdit?.(task)}>
                  Edit details
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" onClick={() => onDelete?.(task)}>
                  Remove
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )
        },
        enableHiding: false,
      })
    }

    return cols
  }, [isAdmin, onEdit, onDelete, onStatusChange])

  const [columnVisibility, setColumnVisibility] = React.useState<VisibilityState>({})
  const [internalRowSelection, setInternalRowSelection] = React.useState<RowSelectionState>({})

  const rowSelection = controlledRowSelection ?? internalRowSelection
  const onRowSelectionChange = setControlledRowSelection ?? setInternalRowSelection

  const table = useReactTable({
    data,
    columns,
    pageCount: Math.ceil(totalCount / pagination.pageSize),
    state: {
      sorting,
      columnVisibility,
      rowSelection,
      pagination,
    },
    onPaginationChange,
    onSortingChange,
    onColumnVisibilityChange: setColumnVisibility,
    onRowSelectionChange,
    getRowId: (row) => row.id,
    manualPagination: true,
    manualSorting: true,
    getCoreRowModel: getCoreRowModel(),
  })

  return (
    <div className={cn("w-full flex flex-col gap-4 min-w-0", className)}>
      {!hideToolbar && (
        <div className="flex items-center justify-between gap-4">
          <div className="flex-1">{toolbarRight}</div>
          <DataTableViewOptions table={table} />
        </div>
      )}

      <div className="overflow-hidden rounded-lg border bg-card text-card-foreground min-w-0">
        <Table>
          <TableHeader className="bg-muted/50">
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <TableHead
                    key={header.id}
                    colSpan={header.colSpan}
                    className={header.column.id === "select" ? "w-10 px-2 text-center" : undefined}
                  >
                    {header.isPlaceholder
                      ? null
                      : flexRender(
                          header.column.columnDef.header,
                          header.getContext()
                        )}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows?.length ? (
              table.getRowModel().rows.map((row) => (
                <TableRow
                  key={row.id}
                  data-state={row.getIsSelected() && "selected"}
                >
                  {row.getVisibleCells().map((cell) => (
                    <TableCell
                      key={cell.id}
                      className={cell.column.id === "select" ? "w-10 px-2 text-center" : undefined}
                    >
                      {flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext()
                      )}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell
                  colSpan={columns.length}
                  className="h-32 text-center text-muted-foreground text-sm"
                >
                  No tasks found.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <DataTablePagination table={table} />
    </div>
  )
}
