import { type Column } from "@tanstack/react-table"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import {
  IconChevronUp,
  IconChevronDown,
  IconSelector,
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

  const isSorted = column.getIsSorted()

  return (
    <div className={cn("flex items-center space-x-2", className)}>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => column.toggleSorting(isSorted === "asc")}
        className="group -ml-3 h-8 text-xs font-semibold hover:bg-accent/50 flex items-center justify-start select-none"
      >
        <span>{title}</span>
        {isSorted === "desc" ? (
          <IconChevronDown className="ml-1.5 size-3.5 text-foreground shrink-0 transition-transform" stroke={2} />
        ) : isSorted === "asc" ? (
          <IconChevronUp className="ml-1.5 size-3.5 text-foreground shrink-0 transition-transform" stroke={2} />
        ) : (
          <IconSelector className="ml-1.5 size-3.5 text-muted-foreground opacity-0 group-hover:opacity-60 transition-opacity shrink-0" stroke={1.5} />
        )}
      </Button>
    </div>
  )
}
