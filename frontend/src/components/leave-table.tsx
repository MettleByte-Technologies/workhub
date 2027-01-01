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
import { leaveStatusMap } from "@/lib/badge-maps"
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
import type { Leave } from "@/lib/leaves"
import { DataTablePagination } from "@/components/ui/data-table-pagination"
import { DataTableViewOptions } from "@/components/ui/data-table-view-options"
import { DataTableColumnHeader } from "@/components/ui/data-table-column-header"

function formatMobileDateRange(fromDate: string, toDate: string): string {
  if (!fromDate) return "-"
  try {
    const start = new Date(`${fromDate.slice(0, 10)}T00:00:00`)
    const end = toDate ? new Date(`${toDate.slice(0, 10)}T00:00:00`) : start
    if (Number.isNaN(start.getTime())) return fromDate
    const startMonth = start.toLocaleDateString("en-US", { month: "short" })
    const startDay = start.getDate()
    const startYear = start.getFullYear()
    if (Number.isNaN(end.getTime()) || fromDate.slice(0, 10) === toDate.slice(0, 10)) {
      return `${startMonth} ${startDay}, ${startYear}`
    }
    const endMonth = end.toLocaleDateString("en-US", { month: "short" })
    const endDay = end.getDate()
    const endYear = end.getFullYear()
    if (startYear === endYear && startMonth === endMonth) {
      return `${startMonth} ${startDay}–${endDay}, ${startYear}`
    }
    if (startYear === endYear) {
      return `${startMonth} ${startDay}–${endMonth} ${endDay}, ${startYear}`
    }
    return `${startMonth} ${startDay}, ${startYear}–${endMonth} ${endDay}, ${endYear}`
  } catch {
    return fromDate
  }
}

export function LeaveTable({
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
  toolbarStart,
  onEdit,
  onDelete,
  onApprove,
  onReject,
  rowSelection,
  onRowSelectionChange,
}: {
  data: Leave[]
  totalCount: number
  pagination: PaginationState
  onPaginationChange: React.Dispatch<React.SetStateAction<PaginationState>>
  sorting: SortingState
  onSortingChange: React.Dispatch<React.SetStateAction<SortingState>>
  isAdmin: boolean
  showEmployeeColumn?: boolean
  disablePadding?: boolean
  hideViewOptions?: boolean
  toolbarStart?: React.ReactNode
  onEdit?: (leave: Leave) => void
  onDelete?: (leave: Leave) => void
  onApprove?: (leave: Leave) => void
  onReject?: (leave: Leave) => void
  rowSelection: Record<string, boolean>
  onRowSelectionChange: React.Dispatch<React.SetStateAction<Record<string, boolean>>>
}) {
  const columns = React.useMemo<ColumnDef<Leave>[]>(() => {
    const cols: ColumnDef<Leave>[] = [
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

    // Only show Employee column if showEmployeeColumn is true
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
        accessorKey: "fromDate",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="From Date" />
        ),
        cell: ({ row }) => {
          const dateStr = row.original.fromDate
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
        accessorKey: "toDate",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="To Date" />
        ),
        cell: ({ row }) => {
          const dateStr = row.original.toDate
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
        accessorKey: "totalDays",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Days" />
        ),
        cell: ({ row }) => {
          const val = row.original.totalDays
          return <span className="font-medium">{val}</span>
        },
      },
      {
        accessorKey: "reason",
        header: "Reason",
        cell: ({ row }) => {
          const val = row.original.reason
          return <span className="text-muted-foreground truncate max-w-xs inline-block">{val || "-"}</span>
        },
        enableSorting: false,
      },
      {
        accessorKey: "status",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Status" />
        ),
        cell: ({ row }) => {
          const status = row.original.status
          if (status === "approved") {
            return (
              <Badge variant={leaveStatusMap[status]} className="px-1.5">
                <IconCircleCheckFilled className="size-3.5 mr-1" />
                Approved
              </Badge>
            )
          }
          if (status === "rejected") {
            return (
              <Badge variant={leaveStatusMap[status]} className="px-1.5">
                <IconCircleXFilled className="size-3.5 mr-1" />
                Rejected
              </Badge>
            )
          }
          return (
            <Badge variant={leaveStatusMap[status]} className="px-1.5">
              <IconLoader className="size-3.5 mr-1" />
              Pending
            </Badge>
          )
        },
      }
    )

    cols.push({
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      cell: ({ row }) => {
        const { status } = row.original
        const isPending = status === "pending"
        const canModify = status === "pending" || status === "rejected"

        // Employees only see actions on their own pending or rejected requests
        if (!isAdmin && !canModify) return null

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
              {isAdmin ? (
                <>
                  {isPending && (
                    <>
                      <DropdownMenuItem onClick={() => onApprove?.(row.original)}>
                        Accept Leave
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() => onReject?.(row.original)}
                      >
                        Reject Leave
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                    </>
                  )}
                  <DropdownMenuItem
                    variant="destructive"
                    onClick={() => onDelete?.(row.original)}
                  >
                    Delete
                  </DropdownMenuItem>
                </>
              ) : (
                <>
                  <DropdownMenuItem onClick={() => onEdit?.(row.original)}>
                    Edit details
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    variant="destructive"
                    onClick={() => onDelete?.(row.original)}
                  >
                    Delete
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )
      },
      enableHiding: false,
    })

    return cols
  }, [isAdmin, onEdit, onDelete, onApprove, onReject])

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
    getRowId: (row) => row.id,
    manualPagination: true,
    manualSorting: true,
    getCoreRowModel: getCoreRowModel(),
  })

  const padClass = disablePadding ? "px-0" : "px-4 lg:px-6"

  return (
    <div className="w-full flex flex-col gap-4 min-w-0 overflow-hidden">
      {(toolbarStart || !hideViewOptions) && (
        <div
          className={`flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between ${padClass}`}
        >
          {toolbarStart}
          {!hideViewOptions && (
            <div className="hidden md:flex md:justify-end shrink-0">
              <DataTableViewOptions table={table} />
            </div>
          )}
        </div>
      )}

      <div className={`flex flex-col gap-4 ${padClass} min-w-0`}>
        {/* Desktop & Tablet Table View (preserved) */}
        <div className="hidden md:block overflow-hidden rounded-lg border bg-background min-w-0">
          <Table>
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
                    No leave requests found.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>

        {/* Mobile-only Card List View */}
        <div className="md:hidden overflow-hidden rounded-lg border bg-background divide-y">
          {data.length > 0 ? (
            data.map((leave) => {
              const isPending = leave.status === "pending"
              const canModify = isAdmin || leave.status === "pending" || leave.status === "rejected"
              const durationLabel = `${leave.totalDays} ${leave.totalDays === 1 ? "day" : "days"}`
              const detailText = [
                showEmployeeColumn ? `${leave.firstName} ${leave.lastName}` : null,
                leave.reason || "-",
                durationLabel,
              ]
                .filter(Boolean)
                .join(" · ")

              return (
                <div
                  key={leave.id}
                  className="flex items-center justify-between gap-2 px-3 py-2.5"
                >
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="truncate text-sm font-semibold text-foreground">
                      {formatMobileDateRange(leave.fromDate, leave.toDate)}
                    </span>
                    <span className="truncate text-xs text-muted-foreground">
                      {detailText}
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    {leave.status === "approved" && (
                      <Badge variant={leaveStatusMap[leave.status]} className="px-1.5">
                        <IconCircleCheckFilled className="mr-1 size-3.5" />
                        Approved
                      </Badge>
                    )}
                    {leave.status === "rejected" && (
                      <Badge variant={leaveStatusMap[leave.status]} className="px-1.5">
                        <IconCircleXFilled className="mr-1 size-3.5" />
                        Rejected
                      </Badge>
                    )}
                    {leave.status === "pending" && (
                      <Badge variant={leaveStatusMap[leave.status]} className="px-1.5">
                        <IconLoader className="mr-1 size-3.5" />
                        Pending
                      </Badge>
                    )}
                    {canModify && (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="ghost"
                            className="size-8 text-muted-foreground data-[state=open]:bg-muted"
                            size="icon"
                          >
                            <IconDotsVertical className="size-4" />
                            <span className="sr-only">Open menu</span>
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-36">
                          {isAdmin ? (
                            <>
                              {isPending && (
                                <>
                                  <DropdownMenuItem onClick={() => onApprove?.(leave)}>
                                    Accept Leave
                                  </DropdownMenuItem>
                                  <DropdownMenuItem onClick={() => onReject?.(leave)}>
                                    Reject Leave
                                  </DropdownMenuItem>
                                  <DropdownMenuSeparator />
                                </>
                              )}
                              <DropdownMenuItem
                                variant="destructive"
                                onClick={() => onDelete?.(leave)}
                              >
                                Delete
                              </DropdownMenuItem>
                            </>
                          ) : (
                            <>
                              <DropdownMenuItem onClick={() => onEdit?.(leave)}>
                                Edit details
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                variant="destructive"
                                onClick={() => onDelete?.(leave)}
                              >
                                Delete
                              </DropdownMenuItem>
                            </>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </div>
                </div>
              )
            })
          ) : (
            <div className="p-6 text-center text-sm text-muted-foreground">
              No leave requests found.
            </div>
          )}
        </div>

        <DataTablePagination table={table} />
      </div>
    </div>
  )
}
