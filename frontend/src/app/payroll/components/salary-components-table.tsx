import * as React from "react"
import {
  IconDotsVertical,
  IconCircleCheckFilled,
  IconLoader,
} from "@tabler/icons-react"
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
} from "@tanstack/react-table"

import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { type SalaryComponent } from "@/lib/finance"

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
]

export interface SalaryComponentsTableProps {
  data: SalaryComponent[]
  onEdit: (component: SalaryComponent) => void
  onDelete: (component: SalaryComponent) => void
}

export function SalaryComponentsTable({
  data,
  onEdit,
  onDelete,
}: SalaryComponentsTableProps) {
  const columns = React.useMemo<ColumnDef<SalaryComponent>[]>(
    () => [
      {
        accessorKey: "name",
        header: "Name",
        cell: (info) => (
          <div className="flex items-center gap-2">
            <span className="font-semibold text-foreground">{String(info.getValue())}</span>
            {info.row.original.isBasic && (
              <Badge variant="secondary" className="text-[10px] py-0 px-1.5 h-5 font-normal">
                Basic
              </Badge>
            )}
          </div>
        ),
      },
      {
        accessorKey: "category",
        header: "Category",
        cell: (info) => {
          const val = String(info.getValue())
          return (
            <Badge variant={val === "addition" ? "default" : "secondary"}>
              {val === "addition" ? "Addition" : "Deduction"}
            </Badge>
          )
        },
      },
      {
        accessorKey: "schedule",
        header: "Schedule",
        cell: (info) => {
          const val = String(info.getValue())
          return val === "every_month" ? "Every Month" : "Annual"
        },
      },
      {
        accessorKey: "releaseMonth",
        header: "Release Month",
        cell: (info) => {
          const val = info.getValue()
          if (!val) return "-"
          const idx = Number(val) - 1
          return MONTH_NAMES[idx] ?? "-"
        },
      },
      {
        accessorKey: "isActive",
        header: "Status",
        cell: (info) => {
          const isActive = !!info.getValue()
          return (
            <Badge variant="outline" className="px-1.5 text-muted-foreground gap-1">
              {isActive ? (
                <IconCircleCheckFilled className="text-emerald-600 dark:text-emerald-400" />
              ) : (
                <IconLoader className="animate-spin text-muted-foreground" />
              )}
              {isActive ? "Active" : "Inactive"}
            </Badge>
          )
        },
      },
      {
        id: "actions",
        cell: (info) => (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon-sm"
                className="text-muted-foreground data-[state=open]:bg-muted ml-auto"
              >
                <IconDotsVertical />
                <span className="sr-only">Open menu</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-40">
              <DropdownMenuItem onClick={() => onEdit(info.row.original)}>
                Edit Component
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                className="text-destructive focus:bg-destructive/10 focus:text-destructive"
                onClick={() => onDelete(info.row.original)}
              >
                Delete Component
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ),
      },
    ],
    [onEdit, onDelete]
  )

  const table = useReactTable({
    data,
    columns,
    getCoreRowModel: getCoreRowModel(),
  })

  return (
    <div className="border rounded-md bg-card overflow-x-auto">
      <Table>
        <TableHeader className="bg-muted">
          {table.getHeaderGroups().map((headerGroup) => (
            <TableRow key={headerGroup.id}>
              {headerGroup.headers.map((header) => (
                <TableHead key={header.id}>
                  {header.isPlaceholder
                    ? null
                    : flexRender(header.column.columnDef.header, header.getContext())}
                </TableHead>
              ))}
            </TableRow>
          ))}
        </TableHeader>
        <TableBody>
          {table.getRowModel().rows.length ? (
            table.getRowModel().rows.map((row) => (
              <TableRow key={row.id}>
                {row.getVisibleCells().map((cell) => (
                  <TableCell key={cell.id}>
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </TableCell>
                ))}
              </TableRow>
            ))
          ) : (
            <TableRow>
              <TableCell colSpan={6} className="h-24 text-center text-muted-foreground">
                No salary components found.
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  )
}
