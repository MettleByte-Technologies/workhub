import * as React from "react"
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
  type VisibilityState,
  type PaginationState,
} from "@tanstack/react-table"

import { Badge } from "@/components/ui/badge"
import { workLogStatusMap } from "@/lib/badge-maps"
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  IconDotsVertical,
  IconCircleCheckFilled,
  IconCircleXFilled,
  IconLoader,
} from "@tabler/icons-react"
import type { WorkLog } from "@/lib/work-logs"
import { DataTablePagination } from "@/components/ui/data-table-pagination"
import { DataTableViewOptions } from "@/components/ui/data-table-view-options"
import { DataTableColumnHeader } from "@/components/ui/data-table-column-header"
import { formatWorkDuration } from "@/lib/utils"

export function WorkLogTable({
  data,
  totalCount,
  pagination,
  onPaginationChange,
  sorting,
  onSortingChange,
  isAdmin,
  showEmployeeColumn = isAdmin,
  disablePadding = false,
  hideViewOptions = false,
  onView,
  onEdit,
  onDelete,
  onApprove,
  onReject,
  rowSelection,
  onRowSelectionChange,
}: {
  data: WorkLog[]
  totalCount: number
  pagination: PaginationState
  onPaginationChange: React.Dispatch<React.SetStateAction<PaginationState>>
  sorting: SortingState
  onSortingChange: React.Dispatch<React.SetStateAction<SortingState>>
  isAdmin: boolean
  showEmployeeColumn?: boolean
  disablePadding?: boolean
  hideViewOptions?: boolean
  onView: (log: WorkLog) => void
  onEdit?: (log: WorkLog) => void
  onDelete?: (log: WorkLog) => void
  onApprove?: (log: WorkLog) => void
  onReject?: (log: WorkLog) => void
  rowSelection: Record<string, boolean>
  onRowSelectionChange: React.Dispatch<React.SetStateAction<Record<string, boolean>>>
}) {
  const columns = React.useMemo<ColumnDef<WorkLog>[]>(() => {
    const cols: ColumnDef<WorkLog>[] = [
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
    ]

    if (showEmployeeColumn) {
      cols.push({
        accessorKey: "employee",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Employee" />
        ),
        cell: ({ row }) => {
          const { firstName, lastName } = row.original
          return (
            <span className="font-semibold text-foreground">
              {firstName} {lastName}
            </span>
          )
        },
        enableHiding: false,
      })
    }

    cols.push(
      {
        accessorKey: "logDate",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Date" />
        ),
        cell: ({ row }) => {
          const dateStr = row.original.logDate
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
        accessorKey: "shift",
        header: "Shift Times",
        cell: ({ row }) => {
          const { entryTime, exitTime } = row.original
          try {
            const entry = new Date(entryTime).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
            const exit = new Date(exitTime).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
            return `${entry} - ${exit}`
          } catch {
            return "-"
          }
        },
        enableSorting: false,
      },
      {
        accessorKey: "workedHours",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Hours" />
        ),
        cell: ({ row }) => {
          const val = row.original.workedHours
          return <span className="font-medium">{formatWorkDuration(val)}</span>
        },
      },
      {
        accessorKey: "summary",
        header: "Summary",
        cell: ({ row }) => {
          const val = row.original.summary
          return (
            <div className="text-muted-foreground truncate max-w-xs w-48 lg:w-64">
              {val || "-"}
            </div>
          )
        },
        enableSorting: false,
      },
      {
        accessorKey: "status",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Status" />
        ),
        cell: ({ row }) => {
          const status = row.original.status || "pending"
          const statusKey = (status || "pending") as keyof typeof workLogStatusMap
          if (status === "approved") {
            return (
              <Badge variant={workLogStatusMap[statusKey]} className="px-1.5">
                <IconCircleCheckFilled className="size-3.5 mr-1" />
                Approved
              </Badge>
            )
          }
          if (status === "rejected") {
            return (
              <Badge variant={workLogStatusMap[statusKey]} className="px-1.5">
                <IconCircleXFilled className="size-3.5 mr-1" />
                Rejected
              </Badge>
            )
          }
          return (
            <Badge variant={workLogStatusMap[statusKey]} className="px-1.5">
              <IconLoader className="size-3.5 mr-1" />
              Pending
            </Badge>
          )
        },
      }
    )

    cols.push({
      id: "actions",
      cell: ({ row }) => {
        const log = row.original
        const status = log.status || "pending"
        const isPending = status === "pending"
        const canModify = status === "pending" || status === "rejected"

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
            <DropdownMenuContent align="end" className="w-36">
              <DropdownMenuItem onClick={() => onView(log)}>
                View details
              </DropdownMenuItem>
              {isAdmin ? (
                <>
                  {isPending && (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem onClick={() => onApprove?.(log)}>
                        Approve
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        variant="destructive"
                        onClick={() => onReject?.(log)}
                      >
                        Reject
                      </DropdownMenuItem>
                    </>
                  )}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    variant="destructive"
                    onClick={() => onDelete?.(log)}
                  >
                    Delete
                  </DropdownMenuItem>
                </>
              ) : (
                canModify && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={() => onEdit?.(log)}>
                      Edit
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      variant="destructive"
                      onClick={() => onDelete?.(log)}
                    >
                      Delete
                    </DropdownMenuItem>
                  </>
                )
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )
      },
      enableHiding: false,
    })

    return cols
  }, [isAdmin, onView, onEdit, onDelete, onApprove, onReject])

  const [columnVisibility, setColumnVisibility] = React.useState<VisibilityState>({})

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
    getRowId: (row) => row.workLogId,
    manualPagination: true,
    manualSorting: true,
    getCoreRowModel: getCoreRowModel(),
  })

  const padClass = disablePadding ? "px-0" : "px-4 lg:px-6"

  return (
    <div className="w-full flex flex-col gap-4 min-w-0 overflow-hidden">
      {!hideViewOptions && (
        <div className={`flex items-center justify-end ${padClass}`}>
          <DataTableViewOptions table={table} />
        </div>
      )}

      <div className={`flex flex-col gap-4 ${padClass} min-w-0`}>
        <div className="overflow-x-auto overflow-y-hidden rounded-lg border bg-background min-w-0">
          <Table className="min-w-full">
            <TableHeader className="sticky top-0 z-10 bg-muted">
              {table.getHeaderGroups().map((headerGroup) => (
                <TableRow key={headerGroup.id}>
                  {headerGroup.headers.map((header) => (
                    <TableHead key={header.id} colSpan={header.colSpan}>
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
            <TableBody className="**:data-[slot=table-cell]:first:w-8">
              {table.getRowModel().rows?.length ? (
                table.getRowModel().rows.map((row) => (
                  <TableRow
                    key={row.id}
                    data-state={row.getIsSelected() && "selected"}
                  >
                    {row.getVisibleCells().map((cell) => (
                      <TableCell key={cell.id}>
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
                    className="h-24 text-center text-muted-foreground"
                  >
                    No work logs found.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>

        <DataTablePagination table={table} />
      </div>
    </div>
  )
}
