import * as React from "react"
import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type ColumnFiltersState,
  type SortingState,
  type VisibilityState,
} from "@tanstack/react-table"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectGroup,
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
  IconLayoutColumns,
  IconChevronDown,
  IconChevronsLeft,
  IconChevronLeft,
  IconChevronRight,
  IconChevronsRight,
  IconCircleCheckFilled,
  IconCircleXFilled,
  IconLoader,
} from "@tabler/icons-react"
import type { WorkLog } from "@/lib/work-logs"

export function WorkLogTable({
  data,
  isAdmin,
  onView,
  onEdit,
  onDelete,
  onApprove,
  onReject,
  rowSelection: controlledRowSelection,
  onRowSelectionChange: controlledOnRowSelectionChange,
}: {
  data: WorkLog[]
  isAdmin: boolean
  onView: (log: WorkLog) => void
  onEdit?: (log: WorkLog) => void
  onDelete?: (log: WorkLog) => void
  onApprove?: (log: WorkLog) => void
  onReject?: (log: WorkLog) => void
  rowSelection?: Record<string, boolean>
  onRowSelectionChange?: React.Dispatch<React.SetStateAction<Record<string, boolean>>>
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

    if (isAdmin) {
      cols.push({
        accessorKey: "employee",
        header: "Employee",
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
        header: "Date",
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
      },
      {
        accessorKey: "workedHours",
        header: "Hours",
        cell: ({ row }) => {
          const val = row.original.workedHours
          return <span className="font-medium">{val}h</span>
        },
      },
      {
        accessorKey: "summary",
        header: "Summary",
        cell: ({ row }) => {
          const val = row.original.summary
          return (
            <span className="text-muted-foreground truncate max-w-xs inline-block">
              {val || "-"}
            </span>
          )
        },
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => {
          // Status from backend details is mapped. If it is undefined/null in list, show pending or read status.
          // Wait, in sp_get_work_logs we return wl.status?
          // Let's check sp_get_work_logs return fields in SQL:
          // RETURNS TABLE(work_log_id UUID, employee_id UUID, first_name VARCHAR, last_name VARCHAR, log_date DATE, entry_time TIMESTAMPTZ, exit_time TIMESTAMPTZ, worked_hours NUMERIC, summary TEXT, total_count BIGINT)
          // Ah! The function `sp_get_work_logs` does NOT return status!
          // But wait, the table work_log does have a status column.
          // Since the function doesn't return status, in list view we can fetch the status or default it to pending, or check if we should update sp_get_work_logs to return status.
          // Wait! Let's check sp_get_work_logs return columns again:
          // Yes, indeed, it does not include status.
          // However, since the user asks for status filtering in backend API, and we have row status actions like Approve/Reject, we should check if we should return status in sp_get_work_logs.
          // Let's check: did we already modify sp_get_work_logs?
          // Wait, let's view `db/all_worklog_sp.sql` lines 10-30 to see the select statement.
          // Ah! The select statement in sp_get_work_logs is:
          // SELECT wl.id, wl.employee_id, e.first_name, e.last_name, wl.log_date, wl.entry_time, wl.exit_time, wl.worked_hours, wl.summary, COUNT(*) OVER()
          // It does NOT select `wl.status`!
          // Wait! If the list query doesn't return `status`, how can the frontend show status or let user click approve/reject?
          // This is a major issue! We should update the stored procedure `sp_get_work_logs` to return `status`!
          // Let's check if the database table `work_log` has `status` column.
          // Yes, from `work-log_alter_table.sql` we know that it has `status VARCHAR NOT NULL DEFAULT 'pending'`.
          // So let's update `sp_get_work_logs` to return `wl.status AS status` so that the list view has the status field!
          // That is a critical backend fix to support the requested frontend features.
          // Let's implement this fix after designing the table.
          const status = (row.original as any).status || "pending"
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
      cell: ({ row }) => {
        const log = row.original
        const status = (log as any).status || "pending"
        const isPending = status === "pending"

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
              {isPending && (
                <>
                  <DropdownMenuSeparator />
                  {isAdmin ? (
                    <>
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
                  ) : (
                    <>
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
                  )}
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )
      },
      enableHiding: false,
    })

    return cols
  }, [isAdmin, onView, onEdit, onDelete, onApprove, onReject])

  const [localRowSelection, setLocalRowSelection] = React.useState({})
  const rowSelection = controlledRowSelection ?? localRowSelection
  const onRowSelectionChange = controlledOnRowSelectionChange ?? setLocalRowSelection
  const [columnVisibility, setColumnVisibility] = React.useState<VisibilityState>({})
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>([])
  const [sorting, setSorting] = React.useState<SortingState>([])
  const [globalFilter, setGlobalFilter] = React.useState("")
  const [pagination, setPagination] = React.useState({
    pageIndex: 0,
    pageSize: 10,
  })

  const table = useReactTable({
    data,
    columns,
    state: {
      sorting,
      columnVisibility,
      rowSelection,
      columnFilters,
      globalFilter,
      pagination,
    },
    getRowId: (row) => row.workLogId,
    enableRowSelection: true,
    onRowSelectionChange,
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    onColumnVisibilityChange: setColumnVisibility,
    onGlobalFilterChange: setGlobalFilter,
    onPaginationChange: setPagination,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getSortedRowModel: getSortedRowModel(),
  })

  return (
    <div className="w-full flex flex-col gap-4">
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 px-4 lg:px-6">
        <Input
          placeholder={isAdmin ? "Search work logs..." : "Search my logs..."}
          value={globalFilter}
          onChange={(e) => setGlobalFilter(e.target.value)}
          className="max-w-sm h-9"
        />
        <div className="flex items-center gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm">
                <IconLayoutColumns className="mr-1 size-4" />
                Columns
                <IconChevronDown className="ml-1 size-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-36">
              {table
                .getAllColumns()
                .filter(
                  (column) =>
                    typeof column.accessorFn !== "undefined" &&
                    column.getCanHide()
                )
                .map((column) => (
                  <DropdownMenuCheckboxItem
                    key={column.id}
                    className="capitalize"
                    checked={column.getIsVisible()}
                    onCheckedChange={(value) =>
                      column.toggleVisibility(!!value)
                    }
                  >
                    {column.id === "logDate"
                      ? "Date"
                      : column.id === "workedHours"
                      ? "Hours"
                      : column.id}
                  </DropdownMenuCheckboxItem>
                ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <div className="relative flex flex-col gap-4 overflow-auto px-4 lg:px-6">
        <div className="overflow-hidden rounded-lg border bg-background">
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
                    No work logs found.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>

        <div className="flex items-center justify-between px-4 py-2">
          <div className="hidden flex-1 text-sm text-muted-foreground lg:flex">
            {table.getFilteredSelectedRowModel().rows.length} of{" "}
            {table.getFilteredRowModel().rows.length} row(s) selected.
          </div>
          <div className="flex w-full items-center gap-8 lg:w-fit justify-between sm:justify-end">
            <div className="hidden items-center gap-2 lg:flex">
              <Label htmlFor="rows-per-page" className="text-sm font-medium">
                Rows per page
              </Label>
              <Select
                value={`${table.getState().pagination.pageSize}`}
                onValueChange={(value) => {
                  table.setPageSize(Number(value))
                }}
              >
                <SelectTrigger size="sm" className="w-20" id="rows-per-page">
                  <SelectValue
                    placeholder={table.getState().pagination.pageSize}
                  />
                </SelectTrigger>
                <SelectContent side="top">
                  <SelectGroup>
                    {[10, 20, 30, 40, 50].map((pageSize) => (
                      <SelectItem key={pageSize} value={`${pageSize}`}>
                        {pageSize}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
            <div className="flex w-fit items-center justify-center text-sm font-medium">
              Page {table.getState().pagination.pageIndex + 1} of{" "}
              {table.getPageCount() || 1}
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                className="hidden h-8 w-8 p-0 lg:flex"
                onClick={() => table.setPageIndex(0)}
                disabled={!table.getCanPreviousPage()}
              >
                <span className="sr-only">Go to first page</span>
                <IconChevronsLeft className="size-4" />
              </Button>
              <Button
                variant="outline"
                className="size-8"
                size="icon"
                onClick={() => table.previousPage()}
                disabled={!table.getCanPreviousPage()}
              >
                <span className="sr-only">Go to previous page</span>
                <IconChevronLeft className="size-4" />
              </Button>
              <Button
                variant="outline"
                className="size-8"
                size="icon"
                onClick={() => table.nextPage()}
                disabled={!table.getCanNextPage()}
              >
                <span className="sr-only">Go to next page</span>
                <IconChevronRight className="size-4" />
              </Button>
              <Button
                variant="outline"
                className="hidden size-8 lg:flex"
                size="icon"
                onClick={() => table.setPageIndex(table.getPageCount() - 1)}
                disabled={!table.getCanNextPage()}
              >
                <span className="sr-only">Go to last page</span>
                <IconChevronsRight className="size-4" />
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
