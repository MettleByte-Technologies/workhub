import * as React from "react"
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@/components/ui/avatar"
import { cn } from "@/lib/utils"

export interface EmployeeCellProps {
  name: string
  email?: string | null
  photoUrl?: string | null
  employeeId?: string | number | null
  subtitle?: React.ReactNode
  size?: "sm" | "default" | "lg"
  className?: string
  onClick?: () => void
}

const AVATAR_PALETTES = [
  "bg-blue-100 text-blue-700 border-blue-200/80 dark:bg-blue-950/70 dark:text-blue-300 dark:border-blue-800/60",
  "bg-violet-100 text-violet-700 border-violet-200/80 dark:bg-violet-950/70 dark:text-violet-300 dark:border-violet-800/60",
  "bg-emerald-100 text-emerald-700 border-emerald-200/80 dark:bg-emerald-950/70 dark:text-emerald-300 dark:border-emerald-800/60",
  "bg-amber-100 text-amber-800 border-amber-200/80 dark:bg-amber-950/70 dark:text-amber-300 dark:border-amber-800/60",
  "bg-rose-100 text-rose-700 border-rose-200/80 dark:bg-rose-950/70 dark:text-rose-300 dark:border-rose-800/60",
  "bg-indigo-100 text-indigo-700 border-indigo-200/80 dark:bg-indigo-950/70 dark:text-indigo-300 dark:border-indigo-800/60",
  "bg-teal-100 text-teal-800 border-teal-200/80 dark:bg-teal-950/70 dark:text-teal-300 dark:border-teal-800/60",
  "bg-cyan-100 text-cyan-800 border-cyan-200/80 dark:bg-cyan-950/70 dark:text-cyan-300 dark:border-cyan-800/60",
  "bg-fuchsia-100 text-fuchsia-800 border-fuchsia-200/80 dark:bg-fuchsia-950/70 dark:text-fuchsia-300 dark:border-fuchsia-800/60",
]

export function getAvatarColor(name: string): string {
  if (!name) return AVATAR_PALETTES[0]
  let hash = 0
  for (let i = 0; i < name.length; i++) {
    hash = (hash << 5) - hash + name.charCodeAt(i)
    hash |= 0
  }
  const index = Math.abs(hash) % AVATAR_PALETTES.length
  return AVATAR_PALETTES[index]
}

export function getInitials(name: string): string {
  if (!name) return "?"
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return "?"
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase()
  }
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

export function EmployeeCell({
  name,
  email,
  photoUrl,
  employeeId,
  subtitle,
  size = "default",
  className,
  onClick,
}: EmployeeCellProps) {
  const fallbackText = getInitials(name)
  const colorClass = getAvatarColor(name)

  return (
    <div
      className={cn(
        "flex items-center gap-3 min-w-0 max-w-full text-left",
        onClick && "cursor-pointer group",
        className
      )}
      onClick={onClick}
    >
      <Avatar size={size} className="shrink-0 select-none">
        <AvatarImage src={photoUrl || undefined} alt={name} />
        <AvatarFallback
          className={cn(
            "font-semibold uppercase text-xs border tracking-wider",
            colorClass
          )}
        >
          {fallbackText}
        </AvatarFallback>
      </Avatar>

      <div className="flex flex-col min-w-0 flex-1">
        <div className="flex items-center gap-1.5 min-w-0">
          <span
            className={cn(
              "font-medium text-foreground truncate text-sm leading-tight",
              onClick && "group-hover:underline group-hover:text-primary transition-colors"
            )}
            title={name}
          >
            {name}
          </span>
          {employeeId !== undefined && employeeId !== null && employeeId !== "" && (
            <span className="inline-flex items-center px-1.5 py-0.5 rounded text-xs font-mono font-medium bg-muted/80 text-foreground/80 border border-border/60 shrink-0 select-none">
              #{employeeId}
            </span>
          )}
        </div>
        {subtitle !== undefined ? (
          typeof subtitle === "string" ? (
            <span
              className="text-xs text-muted-foreground truncate leading-normal"
              title={subtitle}
            >
              {subtitle}
            </span>
          ) : (
            subtitle
          )
        ) : email ? (
          <span
            className="text-xs text-muted-foreground truncate leading-normal"
            title={email}
          >
            {email}
          </span>
        ) : null}
      </div>
    </div>
  )
}
