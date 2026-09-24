import * as React from "react";
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
  type PaginationState,
  type SortingState,
  type VisibilityState,
} from "@tanstack/react-table";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { IconDownload, IconMail, IconDotsVertical } from "@tabler/icons-react";
import { DataTablePagination } from "@/components/ui/data-table-pagination";
import { DataTableViewOptions } from "@/components/ui/data-table-view-options";
import { DataTableColumnHeader } from "@/components/ui/data-table-column-header";
import type { PayrollSlip } from "@/lib/payroll-slips";

export function PayrollSlipTable({
  data,
  totalCount,
  pagination,
  onPaginationChange,
  sorting,
  onSortingChange,
  isAdmin,
  showEmployeeColumn = isAdmin,
  disablePadding = false,
  onDownload,
  onEmail,
  rowSelection,
  onRowSelectionChange,
}: {
  data: PayrollSlip[];
  totalCount: number;
  pagination: PaginationState;
  onPaginationChange: React.Dispatch<React.SetStateAction<PaginationState>>;
  sorting: SortingState;
  onSortingChange: React.Dispatch<React.SetStateAction<SortingState>>;
  isAdmin: boolean;
  showEmployeeColumn?: boolean;
  disablePadding?: boolean;
  onDownload: (slip: PayrollSlip) => void;
  onEmail?: (slip: PayrollSlip) => void;
  rowSelection: Record<string, boolean>;
  onRowSelectionChange: React.Dispatch<React.SetStateAction<Record<string, boolean>>>;
}) {
  const columns = React.useMemo<ColumnDef<PayrollSlip>[]>(() => {
    const cols: ColumnDef<PayrollSlip>[] = [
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
    ];

    if (showEmployeeColumn) {
      cols.push({
        accessorKey: "employee",
        header: ({ column }) => <DataTableColumnHeader column={column} title="Employee" />,
        cell: ({ row }) => {
          const { firstName, lastName } = row.original;
          return (
            <span className="font-semibold text-foreground">
              {firstName} {lastName}
            </span>
          );
        },
        enableHiding: false,
      });
    }

    cols.push(
      {
        accessorKey: "year",
        header: ({ column }) => <DataTableColumnHeader column={column} title="Year" />,
        cell: ({ row }) => <span>{row.original.year}</span>,
      },
      {
        accessorKey: "month",
        header: ({ column }) => <DataTableColumnHeader column={column} title="Month" />,
        cell: ({ row }) => {
          const month = row.original.month;
          const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
          return <span>{monthNames[month - 1]}</span>;
        },
        enableHiding: false,
      },
      {
        accessorKey: "generatedAt",
        header: ({ column }) => <DataTableColumnHeader column={column} title="Generated At" />,
        cell: ({ row }) => {
          const dateStr = row.original.generatedAt;
          if (!dateStr) return "-";
          try {
            return new Date(dateStr).toLocaleDateString("en-US", {
              year: "numeric",
              month: "short",
              day: "numeric",
            });
          } catch {
            return dateStr;
          }
        },
      },
      {
        id: "actions",
        cell: ({ row }) => {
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
                <DropdownMenuItem onClick={() => onDownload(row.original)}>
                  <IconDownload className="mr-2 size-4" />
                  Download
                </DropdownMenuItem>
                {onEmail && (
                  <DropdownMenuItem onClick={() => onEmail(row.original)}>
                    <IconMail className="mr-2 size-4" />
                    Email
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          );
        },
        enableHiding: false,
      }
    );

    return cols;
  }, [showEmployeeColumn, onDownload, onEmail]);

  const [columnVisibility, setColumnVisibility] = React.useState<VisibilityState>({});

  const table = useReactTable({
    data,
    columns,
    pageCount: Math.ceil(totalCount / pagination.pageSize),
    state: {
      pagination,
      rowSelection,
      columnVisibility,
      sorting,
    },
    onColumnVisibilityChange: setColumnVisibility,
    onSortingChange,
    getRowId: (row) => row.id,
    onPaginationChange,
    onRowSelectionChange,
    getCoreRowModel: getCoreRowModel(),
    manualPagination: true,
    manualSorting: true,
  });

  return (
    <div className="w-full flex flex-col gap-4 min-w-0 overflow-hidden">
      <div className="flex items-center justify-end px-4 lg:px-6">
        <DataTableViewOptions table={table} />
      </div>

      <div className="flex flex-col gap-4 px-4 lg:px-6 min-w-0">
        <div className={`overflow-hidden rounded-lg border bg-background min-w-0 ${disablePadding ? "border-none" : ""}`}>
          <Table>
            <TableHeader className="sticky top-0 z-10 bg-muted">
              {table.getHeaderGroups().map((headerGroup) => (
                <TableRow key={headerGroup.id}>
                  {headerGroup.headers.map((header) => (
                    <TableHead key={header.id} colSpan={header.colSpan}>
                      {header.isPlaceholder
                        ? null
                        : flexRender(header.column.columnDef.header, header.getContext())}
                    </TableHead>
                  ))}
                </TableRow>
              ))}
            </TableHeader>
            <TableBody className="**:data-[slot=table-cell]:first:w-8">
              {table.getRowModel().rows?.length ? (
                table.getRowModel().rows.map((row) => (
                  <TableRow key={row.id} data-state={row.getIsSelected() && "selected"}>
                    {row.getVisibleCells().map((cell) => (
                      <TableCell key={cell.id}>
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={columns.length} className="h-24 text-center">
                    No payroll slips found.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
        <DataTablePagination table={table} />
      </div>
    </div>
  );
}
