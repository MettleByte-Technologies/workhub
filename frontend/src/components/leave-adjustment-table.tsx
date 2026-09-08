import * as React from "react"
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
} from "@tanstack/react-table"
import { Button } from "@/components/ui/button"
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
import type { LeaveAdjustment } from "@/lib/leave-adjustments"

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
]

export function LeaveAdjustmentTable({
  data,
  isLoading,
  showEmployeeColumn = true,
  onEdit,
  onDelete,
}: {
  data: LeaveAdjustment[]
  isLoading?: boolean
  showEmployeeColumn?: boolean
  onEdit?: (adjustment: LeaveAdjustment) => void
  onDelete?: (adjustment: LeaveAdjustment) => void
}) {
  const columns = React.useMemo<ColumnDef<LeaveAdjustment>[]>(() => {
    const cols: ColumnDef<LeaveAdjustment>[] = []

    if (showEmployeeColumn) {
      cols.push({
        accessorKey: "employeeName",
        header: "Employee",
        cell: ({ row }) => {
          return (
            <span className="font-semibold text-foreground">
              {row.original.employeeName || "—"}
            </span>
          )
        },
      })
    }

    cols.push(
      {
        accessorKey: "fromMonth",
        header: "Effective Month",
        cell: ({ row }) => {
          const monthIndex = row.original.fromMonth - 1
          const monthName = MONTH_NAMES[monthIndex] ?? `Month ${row.original.fromMonth}`
          return (
            <div className="flex flex-col">
              <span className="font-semibold text-foreground">{monthName}</span>
              <span className="text-xs text-muted-foreground">From month {row.original.fromMonth}</span>
            </div>
          )
        },
      },
      {
        accessorKey: "adjustmentDays",
        header: "Adjustment Days",
        cell: ({ row }) => {
          const days = row.original.adjustmentDays
          const isCredit = days > 0
          return (
            <span
              className={`font-semibold ${
                isCredit ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"
              }`}
            >
              {isCredit ? `+${days}` : days} {Math.abs(days) === 1 ? "day" : "days"}
            </span>
          )
        },
      },
      {
        accessorKey: "reason",
        header: "Reason",
        cell: ({ row }) => {
          const reason = row.original.reason
          return (
            <span className="text-sm text-muted-foreground line-clamp-2 max-w-md">
              {reason || "—"}
            </span>
          )
        },
      },
      {
        accessorKey: "createdByName",
        header: "Created By",
        cell: ({ row }) => {
          return (
            <span className="text-sm text-foreground">
              {row.original.createdByName || "—"}
            </span>
          )
        },
      },
      {
        accessorKey: "createdAt",
        header: "Created At",
        cell: ({ row }) => {
          const dateStr = row.original.createdAt
          if (!dateStr) return <span className="text-muted-foreground">—</span>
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
        id: "actions",
        header: "",
        cell: ({ row }) => {
          const isLocked = row.original.isLocked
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
                <DropdownMenuItem
                  disabled={isLocked}
                  onClick={() => onEdit?.(row.original)}
                >
                  Edit
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  variant="destructive"
                  disabled={isLocked}
                  onClick={() => onDelete?.(row.original)}
                >
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )
        },
        enableHiding: false,
      }
    )

    return cols
  }, [showEmployeeColumn, onEdit, onDelete])

  const table = useReactTable({
    data,
    columns,
    getCoreRowModel: getCoreRowModel(),
  })

  return (
    <div className="w-full flex flex-col gap-4 min-w-0 overflow-hidden">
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
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell
                    colSpan={columns.length}
                    className="h-32 text-center text-muted-foreground"
                  >
                    <span className="animate-pulse">Loading leave adjustments...</span>
                  </TableCell>
                </TableRow>
              ) : table.getRowModel().rows?.length ? (
                table.getRowModel().rows.map((row) => (
                  <TableRow key={row.id}>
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
                    className="h-32 text-center text-muted-foreground"
                  >
                    No leave adjustments found.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </div>
    </div>
  )
}
