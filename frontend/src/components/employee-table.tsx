import * as React from "react"
import { useNavigate } from "react-router-dom"
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
  type VisibilityState,
  type PaginationState,
} from "@tanstack/react-table"

import { cn } from "@/lib/utils"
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
import { IconDotsVertical } from "@tabler/icons-react"
import type { Employee } from "@/lib/employees"
import { DataTablePagination } from "@/components/ui/data-table-pagination"
import { DataTableViewOptions } from "@/components/ui/data-table-view-options"
import { DataTableColumnHeader } from "@/components/ui/data-table-column-header"
import { EmployeeCell } from "@/components/employee-cell"

export function EmployeeTable({
  data,
  totalCount,
  pagination,
  onPaginationChange,
  sorting,
  onSortingChange,
  onEdit,
  onViewProfile,
  onResendInvite,
  onToggleStatus,
  onDelete,
  rowSelection,
  onRowSelectionChange,
}: {
  data: Employee[]
  totalCount: number
  pagination: PaginationState
  onPaginationChange: React.Dispatch<React.SetStateAction<PaginationState>>
  sorting: SortingState
  onSortingChange: React.Dispatch<React.SetStateAction<SortingState>>
  onEdit?: (employee: Employee) => void
  onViewProfile?: (employee: Employee) => void
  onResendInvite?: (employee: Employee) => void
  onToggleStatus?: (employee: Employee, nextStatus: "active" | "inactive") => void
  onDelete?: (employee: Employee) => void
  rowSelection?: Record<string, boolean>
  onRowSelectionChange?: React.Dispatch<React.SetStateAction<Record<string, boolean>>>
}) {
  const navigate = useNavigate()
  const columns = React.useMemo<ColumnDef<Employee>[]>(() => [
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
      accessorKey: "firstName",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Employee" />
      ),
      cell: ({ row }) => {
        const emp = row.original
        return (
          <EmployeeCell
            name={`${emp.firstName} ${emp.lastName}`}
            email={emp.email}
            photoUrl={emp.photoUrl}
            employeeId={emp.employeeId}
            onClick={() =>
              onViewProfile ? onViewProfile(emp) : navigate(`/employees/${emp.id}`)
            }
          />
        )
      },
      enableHiding: false,
    },
    {
      accessorKey: "designation",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Designation" />
      ),
      cell: ({ row }) => {
        const des = row.original.designation
        return des ? (
          <span className="text-sm text-foreground/90 font-normal">
            {des}
          </span>
        ) : (
          <span className="text-sm text-muted-foreground">-</span>
        )
      },
    },
    {
      accessorKey: "joiningDate",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Joining Date" />
      ),
      cell: ({ row }) => {
        const dateStr = row.original.joiningDate
        if (!dateStr) return <span className="text-sm text-muted-foreground">-</span>
        try {
          const date = new Date(dateStr)
          return (
            <span className="text-sm text-muted-foreground">
              {date.toLocaleDateString("en-US", {
                year: "numeric",
                month: "short",
                day: "numeric",
              })}
            </span>
          )
        } catch {
          return <span className="text-sm text-muted-foreground">{dateStr}</span>
        }
      },
    },
    {
      accessorKey: "salary",
      header: ({ column }) => (
        <div className="flex justify-end pr-2">
          <DataTableColumnHeader column={column} className="justify-end -mr-3" title="Salary" />
        </div>
      ),
      cell: ({ row }) => {
        const sal = row.original.salary
        if (sal === null || sal === undefined) {
          return <div className="text-right text-sm text-muted-foreground pr-2">-</div>
        }
        const formatted = new Intl.NumberFormat("en-IN", {
          style: "currency",
          currency: "INR",
          maximumFractionDigits: 0,
        }).format(sal)
        return (
          <div className="text-right font-mono tabular-nums text-sm font-medium text-foreground pr-2">
            {formatted}
          </div>
        )
      },
    },
    {
      accessorKey: "status",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Status" />
      ),
      cell: ({ row }) => {
        const status = row.original.status
        const isActive = status === "active"
        return (
          <div className="flex items-center">
            <span
              className={cn(
                "inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border",
                isActive
                  ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                  : "border-zinc-500/20 bg-zinc-500/10 text-zinc-600 dark:text-zinc-400"
              )}
            >
              <span
                className={cn(
                  "size-1.5 rounded-full shrink-0",
                  isActive ? "bg-emerald-500" : "bg-zinc-400 dark:bg-zinc-500"
                )}
              />
              {isActive ? "Active" : "Inactive"}
            </span>
          </div>
        )
      },
    },
    {
    accessorKey: "employeeId",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Employee ID" />
    ),
    cell: ({ row }) =>
      row.original.employeeId !== null && row.original.employeeId !== undefined
        ? `#${row.original.employeeId}`
        : "-",
  },
  {
    accessorKey: "panCard",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="PAN Card" />
    ),
    cell: ({ row }) => row.original.panCard || "-",
  },
  {
    accessorKey: "bankAccountNo",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Bank Account" />
    ),
    cell: ({ row }) => {
      const account = row.original.bankAccountNo
      if (!account) return "-"
      // Mask for security: show last 4 digits only
      return "****" + account.slice(-4)
    },
  },
    {
      id: "actions",
      cell: ({ row }) => {
        const emp = row.original
        const isActive = emp.status === "active"
        const canResendInvite = !emp.lastLoginAt

        return (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                className="flex size-8 text-muted-foreground data-[state=open]:bg-muted"
                size="icon"
              >
                <IconDotsVertical />
                <span className="sr-only">Open menu</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-40">
              <DropdownMenuItem
                onClick={() => (onViewProfile ? onViewProfile(emp) : navigate(`/employees/${emp.id}`))}
              >
                View profile
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onEdit?.(emp)}>Edit details</DropdownMenuItem>
              {canResendInvite && (
                <DropdownMenuItem onClick={() => onResendInvite?.(emp)}>
                  Resend invite
                </DropdownMenuItem>
              )}
              {isActive ? (
                <DropdownMenuItem onClick={() => onToggleStatus?.(emp, "inactive")}>
                  Mark as Inactive
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem onClick={() => onToggleStatus?.(emp, "active")}>
                  Mark as Active
                </DropdownMenuItem>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onClick={() => onDelete?.(emp)}>
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )
      },
    },
  ], [onEdit, onResendInvite, onToggleStatus, onDelete])


  const [columnVisibility, setColumnVisibility] = React.useState<VisibilityState>({
    employeeId: false,
    panCard: false,
    bankAccountNo: false,
  })
  const [internalRowSelection, setInternalRowSelection] = React.useState<Record<string, boolean>>({})

  const actualRowSelection = rowSelection !== undefined ? rowSelection : internalRowSelection
  const actualOnRowSelectionChange = onRowSelectionChange ?? setInternalRowSelection

  const table = useReactTable({
    data,
    columns,
    pageCount: Math.ceil(totalCount / pagination.pageSize),
    state: {
      sorting,
      columnVisibility,
      rowSelection: actualRowSelection,
      pagination,
    },
    onPaginationChange,
    onSortingChange,
    onColumnVisibilityChange: setColumnVisibility,
    onRowSelectionChange: actualOnRowSelectionChange,
    getRowId: (row) => row.id,
    manualPagination: true,
    manualSorting: true,
    getCoreRowModel: getCoreRowModel(),
  })

  return (
    <div className="w-full flex flex-col gap-4 min-w-0 overflow-hidden">
      <div className="flex items-center justify-end px-4 lg:px-6">
        <DataTableViewOptions table={table} />
      </div>

      <div className="flex flex-col gap-4 px-4 lg:px-6 min-w-0">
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
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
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
                    No employees found.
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
