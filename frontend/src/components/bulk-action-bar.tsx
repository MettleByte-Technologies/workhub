import * as React from "react"
import { cn } from "@/lib/utils"

export interface BulkActionBarProps extends React.HTMLAttributes<HTMLDivElement> {
  selectedCount: number
  entityName?: string
  entityNamePlural?: string
  show?: boolean
  children: React.ReactNode
}

export function BulkActionBar({
  selectedCount,
  entityName = "item",
  entityNamePlural,
  show,
  children,
  className,
  ...props
}: BulkActionBarProps) {
  const isVisible = show !== undefined ? show : selectedCount > 0

  if (!isVisible || selectedCount <= 0) {
    return null
  }

  const pluralLabel = entityNamePlural || `${entityName}s`
  const label = selectedCount === 1 ? entityName : pluralLabel

  return (
    <div
      role="region"
      aria-label="Bulk actions toolbar"
      className={cn(
        "fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center justify-between gap-6 px-6 py-3 rounded-full border bg-background/95 backdrop-blur-md shadow-2xl animate-in fade-in slide-in-from-bottom-4 duration-300",
        className
      )}
      {...props}
    >
      <span className="text-sm font-medium text-foreground whitespace-nowrap">
        <strong className="text-primary">{selectedCount}</strong> {label} selected
      </span>
      <div className="flex items-center gap-2">{children}</div>
    </div>
  )
}
