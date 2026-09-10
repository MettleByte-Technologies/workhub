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
              <Badge variant="outline" className="px-1.5 text-green-700 bg-green-50 dark:text-green-400 dark:bg-green-950/20 border-green-200">
                <IconCircleCheckFilled className="size-3.5 mr-1" />
                Approved
              </Badge>
            )
          }
          if (status === "rejected") {
            return (
              <Badge variant="outline" className="px-1.5 text-destructive bg-destructive/5 border-destructive/20">
                <IconCircleXFilled className="size-3.5 mr-1" />
                Rejected
              </Badge>
            )
          }
          return (
            <Badge variant="outline" className="px-1.5 text-amber-700 bg-amber-50 dark:text-amber-400 dark:bg-amber-950/20 border-amber-200">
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

        // Employees only see actions on their own pending requests
        if (!isAdmin && !isPending) return null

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
      {!hideViewOptions && (
        <div className={`flex items-center justify-end ${padClass}`}>
          <DataTableViewOptions table={table} />
        </div>
      )}

      <div className={`flex flex-col gap-4 ${padClass} min-w-0`}>
        <div className="overflow-hidden rounded-lg border bg-background min-w-0">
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

        <DataTablePagination table={table} />
      </div>
    </div>
  )
}
