import { type Column } from "@tanstack/react-table"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import {
  IconArrowUp,
  IconArrowDown,
  IconArrowsUpDown,
} from "@tabler/icons-react"

interface DataTableColumnHeaderProps<TData, TValue>
  extends React.HTMLAttributes<HTMLDivElement> {
  column: Column<TData, TValue>
  title: string
}

export function DataTableColumnHeader<TData, TValue>({
  column,
  title,
  className,
}: DataTableColumnHeaderProps<TData, TValue>) {
  if (!column.getCanSort()) {
    return <div className={cn(className)}>{title}</div>
  }

  return (
    <div className={cn("flex items-center space-x-2", className)}>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        className="-ml-3 h-8 text-xs font-semibold hover:bg-accent/50 flex items-center justify-start"
      >
        <span>{title}</span>
        {column.getIsSorted() === "desc" ? (
          <IconArrowDown className="ml-1.5 h-3.5 w-3.5 text-foreground" />
        ) : column.getIsSorted() === "asc" ? (
          <IconArrowUp className="ml-1.5 h-3.5 w-3.5 text-foreground" />
        ) : (
          <IconArrowsUpDown className="ml-1.5 h-3.5 w-3.5 opacity-40 text-muted-foreground" />
        )}
      </Button>
    </div>
  )
}
