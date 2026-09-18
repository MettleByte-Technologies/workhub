export const taskPriorityMap = {
  urgent: "destructive",
  high: "warning",
  medium: "info",
  low: "neutral",
} as const

export const leaveStatusMap = {
  approved: "success",
  rejected: "destructive",
  pending: "warning",
} as const

export const workLogStatusMap = {
  approved: "success",
  rejected: "destructive",
  pending: "warning",
} as const

export const taskStatusMap = {
  todo: "neutral",
  in_progress: "info",
  in_review: "accent",
  done: "success",
  blocked: "destructive",
} as const

export const projectStatusMap = {
  planned: "neutral",
  in_progress: "info",
  completed: "success",
  on_hold: "warning",
  cancelled: "destructive",
} as const

export const componentTypeMap = {
  frontend: "info",
  backend: "neutral",
} as const
