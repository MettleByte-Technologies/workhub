import * as React from "react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import type { CheckOutResult } from "@/lib/attendance"
import {
  useWorkLogDetails,
  useMyProjects,
  useCreateWorkLog,
  useUpdateWorkLog,
} from "@/features/work-logs/hooks/use-work-logs"
import { toast } from "sonner"
import { IconLoader } from "@tabler/icons-react"
import { DatePicker } from "@/components/date-picker"
import { cn } from "@/lib/utils"

export interface WorkLogModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  mode?: "checkout" | "create" | "edit" | "view"
  workLogId?: string | null
  checkoutResult?: CheckOutResult | null
  onSuccess: () => void
}

interface ProjectRow {
  projectId: string
  projectName: string
  projectSummary: string
  startTime: string
  endTime: string
  totalHours: string
}

interface ValidationErrors {
  dateVal?: string
  entryTimeVal?: string
  exitTimeVal?: string
  breakMinutes?: string
  overallSummary?: string
  projects?: {
    [index: number]: {
      projectSummary?: string
      startTime?: string
      endTime?: string
      totalHours?: string
    }
  }
}

const DEFAULT_PROJECTS: { id: string; name: string }[] = [
  { id: "workhub", name: "WorkHub" },
  { id: "assistra", name: "Assistra" },
]

export function WorkLogModal({
  open,
  onOpenChange,
  mode = "checkout",
  workLogId = null,
  checkoutResult = null,
  onSuccess,
}: WorkLogModalProps) {
  const [dateVal, setDateVal] = React.useState("")
  const [entryTimeVal, setEntryTimeVal] = React.useState("")
  const [exitTimeVal, setExitTimeVal] = React.useState("")
  const [breakMinutes, setBreakMinutes] = React.useState<number>(60)
  const [overallSummary, setOverallSummary] = React.useState("")
  const [projectRows, setProjectRows] = React.useState<ProjectRow[]>([])
  const [errors, setErrors] = React.useState<ValidationErrors>({})

  // --- React Query Hooks ---
  const isCreateMode = open && mode === "create"
  const { data: myProjectsData, error: myProjectsError } = useMyProjects({ enabled: isCreateMode })
  const myProjects = React.useMemo(() => {
    if (myProjectsData && myProjectsData.length > 0) {
      return myProjectsData
    }
    return DEFAULT_PROJECTS
  }, [myProjectsData])

  const isEditOrViewMode = open && (mode === "edit" || mode === "view") && !!workLogId
  const { data: workLogDetails, isLoading: isDetailsLoading, error: detailsError } = useWorkLogDetails(
    isEditOrViewMode ? workLogId : null
  )
  const isLoadingDetails = (mode === "edit" || mode === "view") && isDetailsLoading

  const createWorkLogMutation = useCreateWorkLog()
  const updateWorkLogMutation = useUpdateWorkLog()
  const isSubmitting = createWorkLogMutation.isPending || updateWorkLogMutation.isPending

  // Format Helper
  const getIsoString = (dateStr: string, timeStr: string): string => {
    const [h, m] = timeStr.split(":").map(Number)
    const d = new Date(dateStr)
    d.setHours(h, m, 0, 0)
    return d.toISOString()
  }

  // --- Reset Forms for Checkout Mode ---
  React.useEffect(() => {
    if (open && mode === "checkout" && checkoutResult) {
      setBreakMinutes(60)
      setOverallSummary("")
      setErrors({})

      const d = new Date(checkoutResult.exitTime)
      const year = d.getFullYear()
      const month = String(d.getMonth() + 1).padStart(2, "0")
      const day = String(d.getDate()).padStart(2, "0")
      setDateVal(`${year}-${month}-${day}`)

      const entryTime = new Date(checkoutResult.entryTime)
      setEntryTimeVal(entryTime.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false }))

      const exitTime = new Date(checkoutResult.exitTime)
      setExitTimeVal(exitTime.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false }))

      const targetProjects =
        checkoutResult.projects && checkoutResult.projects.length > 0
          ? checkoutResult.projects.map((p) => ({ id: p.projectId, name: p.projectName }))
          : DEFAULT_PROJECTS

      setProjectRows(
        targetProjects.map((p) => ({
          projectId: p.id,
          projectName: p.name,
          projectSummary: "",
          startTime: "",
          endTime: "",
          totalHours: "",
        }))
      )
    }
  }, [open, mode, checkoutResult])

  // --- Reset Forms for Create Mode ---
  React.useEffect(() => {
    if (open && mode === "create") {
      setErrors({})
      const today = new Date()
      const year = today.getFullYear()
      const month = String(today.getMonth() + 1).padStart(2, "0")
      const day = String(today.getDate()).padStart(2, "0")
      setDateVal(`${year}-${month}-${day}`)
      setEntryTimeVal("09:00")
      setExitTimeVal("18:00")
      setBreakMinutes(60)
      setOverallSummary("")

      const sourceProjects = myProjects && myProjects.length > 0 ? myProjects : DEFAULT_PROJECTS
      setProjectRows(
        sourceProjects.map((p) => ({
          projectId: p.id,
          projectName: p.name,
          projectSummary: "",
          startTime: "",
          endTime: "",
          totalHours: "",
        }))
      )
    }
  }, [open, mode, myProjects])

  // --- Reset Forms for Edit / View Mode ---
  React.useEffect(() => {
    if (open && (mode === "edit" || mode === "view") && workLogDetails) {
      setErrors({})
      const logD = new Date(workLogDetails.logDate).toISOString().split("T")[0]
      setDateVal(logD)

      const entryT = new Date(workLogDetails.entryTime).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      })
      setEntryTimeVal(entryT)

      const exitT = new Date(workLogDetails.exitTime).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      })
      setExitTimeVal(exitT)

      setBreakMinutes(workLogDetails.breakMinutes)

      if (!workLogDetails.projects || workLogDetails.projects.length === 0) {
        setOverallSummary(workLogDetails.summary)
        setProjectRows([])
      } else {
        setOverallSummary("")
        setProjectRows(
          workLogDetails.projects.map((p) => ({
            projectId: p.projectId,
            projectName: p.projectName,
            projectSummary: p.projectSummary || "",
            startTime: p.startTime ? p.startTime.slice(0, 5) : "",
            endTime: p.endTime ? p.endTime.slice(0, 5) : "",
            totalHours: p.hours != null ? String(p.hours) : "",
          }))
        )
      }
    }
  }, [open, mode, workLogDetails])

  // --- Error handling effects ---
  React.useEffect(() => {
    if (myProjectsError) {
      console.error("Failed to load projects list:", myProjectsError)
    }
  }, [myProjectsError])

  React.useEffect(() => {
    if (detailsError) {
      console.error("Failed to load work log details:", detailsError)
      toast.error("Failed to load work log context.")
      onOpenChange(false)
    }
  }, [detailsError, onOpenChange])

  // Dynamically calculate worked hours
  const workedHoursDisplay = React.useMemo(() => {
    if (!dateVal || !entryTimeVal || !exitTimeVal) return 0
    try {
      const [entryH, entryM] = entryTimeVal.split(":").map(Number)
      const [exitH, exitM] = exitTimeVal.split(":").map(Number)
      if (isNaN(entryH) || isNaN(exitH)) return 0

      const entryD = new Date(dateVal)
      entryD.setHours(entryH, entryM, 0, 0)

      const exitD = new Date(dateVal)
      exitD.setHours(exitH, exitM, 0, 0)

      let diffMs = exitD.getTime() - entryD.getTime()
      if (diffMs < 0) {
        // Shift crosses midnight
        diffMs += 24 * 60 * 60 * 1000
      }

      const cleanBreak = isNaN(breakMinutes) ? 0 : breakMinutes
      const diffHours = (diffMs - cleanBreak * 60 * 1000) / (3600 * 1000)
      return Math.max(0, parseFloat(diffHours.toFixed(2)))
    } catch {
      return 0
    }
  }, [dateVal, entryTimeVal, exitTimeVal, breakMinutes])

  // Sum of hours across all project cards
  const loggedProjectHours = React.useMemo(() => {
    return projectRows.reduce((acc, curr) => {
      const h = parseFloat(curr.totalHours)
      return acc + (isNaN(h) ? 0 : h)
    }, 0)
  }, [projectRows])

  const handleProjectRowChange = (index: number, key: keyof ProjectRow, value: string) => {
    setProjectRows((prev) => {
      const updated = [...prev]
      const currentRow = { ...updated[index], [key]: value }

      if (key === "startTime" || key === "endTime") {
        const start = key === "startTime" ? value : currentRow.startTime
        const end = key === "endTime" ? value : currentRow.endTime
        if (start && end) {
          const [startH, startM] = start.split(":").map(Number)
          const [endH, endM] = end.split(":").map(Number)
          if (!isNaN(startH) && !isNaN(startM) && !isNaN(endH) && !isNaN(endM)) {
            const startMinutes = startH * 60 + startM
            const endMinutes = endH * 60 + endM
            if (endMinutes > startMinutes) {
              const diffMinutes = endMinutes - startMinutes
              const hoursNum = parseFloat((diffMinutes / 60).toFixed(2))
              currentRow.totalHours = hoursNum > 0 ? String(hoursNum) : ""
            }
          }
        }
      }

      updated[index] = currentRow
      return updated
    })

    setErrors((prev) => {
      if (!prev.projects || !prev.projects[index]) return prev
      const updatedRowErrors = { ...prev.projects[index] }
      if (key === "projectSummary" || key === "startTime" || key === "endTime" || key === "totalHours") {
        delete updatedRowErrors[key]
      }
      if (key === "startTime" || key === "endTime") {
        delete updatedRowErrors.totalHours
      }

      const updatedProjects = { ...prev.projects }
      if (Object.keys(updatedRowErrors).length === 0) {
        delete updatedProjects[index]
      } else {
        updatedProjects[index] = updatedRowErrors
      }

      return {
        ...prev,
        projects: Object.keys(updatedProjects).length > 0 ? updatedProjects : undefined,
      }
    })
  }

  const validateForm = (): boolean => {
    const newErrors: ValidationErrors = {}
    let isValid = true

    if (!dateVal) {
      newErrors.dateVal = "Date is required"
      isValid = false
    }

    if (!entryTimeVal) {
      newErrors.entryTimeVal = "Entry time is required"
      isValid = false
    }

    if (!exitTimeVal) {
      newErrors.exitTimeVal = "Exit time is required"
      isValid = false
    }

    if (isNaN(breakMinutes) || breakMinutes < 0) {
      newErrors.breakMinutes = "Break minutes must be non-negative"
      isValid = false
    }

    const hasProjects = projectRows.length > 0

    if (!hasProjects) {
      if (!overallSummary.trim()) {
        newErrors.overallSummary = "Work summary is required"
        isValid = false
      }
    } else {
      const projectErrors: { [key: number]: any } = {}
      let filledProjectsCount = 0

      projectRows.forEach((row, index) => {
        const rowErrors: any = {}
        const isPartiallyFilled =
          row.projectSummary.trim() !== "" ||
          row.startTime !== "" ||
          row.endTime !== "" ||
          row.totalHours !== ""

        if (isPartiallyFilled || projectRows.length === 1) {
          filledProjectsCount++
          if (!row.projectSummary.trim()) {
            rowErrors.projectSummary = "Task summary is required"
            isValid = false
          }

          if (mode !== "view") {
            if (row.startTime && row.endTime) {
              const [startH, startM] = row.startTime.split(":").map(Number)
              const [endH, endM] = row.endTime.split(":").map(Number)
              const startVal = startH * 60 + startM
              const endVal = endH * 60 + endM
              if (endVal <= startVal) {
                rowErrors.endTime = "End time must be after start time"
                isValid = false
              }
            }

            if (row.totalHours) {
              const hrs = parseFloat(row.totalHours)
              if (isNaN(hrs) || hrs < 0) {
                rowErrors.totalHours = "Hours must be non-negative"
                isValid = false
              }
            }
          }
        }

        if (Object.keys(rowErrors).length > 0) {
          projectErrors[index] = rowErrors
        }
      })

      if (filledProjectsCount === 0) {
        projectErrors[0] = { projectSummary: "Please provide a task summary for at least one project" }
        isValid = false
      }

      if (Object.keys(projectErrors).length > 0) {
        newErrors.projects = projectErrors
      }
    }

    setErrors(newErrors)
    return isValid
  }

  const handleSubmitLog = async (e: React.FormEvent) => {
    e.preventDefault()
    if (mode === "view") {
      onOpenChange(false)
      return
    }

    if (!validateForm()) {
      toast.error("Please fix validation errors in the form.")
      return
    }

    try {
      const activeProjectRows = projectRows.filter(
        (p) => p.projectSummary.trim() || p.startTime || p.endTime || p.totalHours
      )
      const hasProjects = activeProjectRows.length > 0

      const summary = hasProjects
        ? activeProjectRows.map((p) => `${p.projectName}: ${p.projectSummary}`).join("\n")
        : overallSummary

      const projectDetails = hasProjects
        ? activeProjectRows.map((p) => ({
            projectId: p.projectId,
            projectSummary: p.projectSummary,
            startTime: p.startTime ? p.startTime.slice(0, 5) : null,
            endTime: p.endTime ? p.endTime.slice(0, 5) : null,
            hours: p.totalHours ? parseFloat(p.totalHours) : null,
          }))
        : null

      const finalEntryTime = getIsoString(dateVal, entryTimeVal)
      let finalExitTime = getIsoString(dateVal, exitTimeVal)

      // Handle midnight crossing
      const entryTimeMs = new Date(finalEntryTime).getTime()
      const exitTimeMs = new Date(finalExitTime).getTime()
      if (exitTimeMs < entryTimeMs) {
        const nextDay = new Date(exitTimeMs + 24 * 60 * 60 * 1000)
        finalExitTime = nextDay.toISOString()
      }

      if (mode === "edit" && workLogId) {
        await updateWorkLogMutation.mutateAsync({
          id: workLogId,
          payload: {
            entryTime: finalEntryTime,
            exitTime: finalExitTime,
            breakMinutes,
            summary,
            projectDetails,
          },
        })
        toast.success("Work log updated successfully!")
      } else {
        await createWorkLogMutation.mutateAsync({
          logDate: dateVal,
          entryTime: finalEntryTime,
          exitTime: finalExitTime,
          breakMinutes,
          summary,
          projectDetails,
        })
        toast.success("Work log submitted successfully!")
      }

      onOpenChange(false)
      onSuccess()
    } catch (err: any) {
      const errMsg = err.response?.data?.error?.message || "Failed to submit work log"
      toast.error(errMsg)
    }
  }

  const isViewMode = mode === "view"
  const isCheckOutMode = mode === "checkout"

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] flex flex-col p-0 overflow-hidden bg-white dark:bg-card border border-[#e5e5e5] dark:border-border rounded-xl">
        {isLoadingDetails ? (
          <div className="flex h-48 items-center justify-center text-muted-foreground gap-2">
            <IconLoader className="size-5 animate-spin" />
            <span>Loading log details...</span>
          </div>
        ) : (
          <form onSubmit={handleSubmitLog} noValidate className="flex flex-col h-full overflow-hidden">
            {/* Modal Header */}
            <DialogHeader className="px-6 pt-6 pb-2 shrink-0">
              <DialogTitle>
                {isViewMode ? "View Work Log Details" : mode === "edit" ? "Edit Daily Work Log" : "Daily Work Log"}
              </DialogTitle>
              <DialogDescription>
                {isViewMode
                  ? `Review shift details and project deliverables for ${dateVal || "today"}.`
                  : `Provide project deliverables and verify shift check-out details for ${dateVal || "today"}.`}
              </DialogDescription>
            </DialogHeader>

            {/* Scrollable Body */}
            <div className="px-6 py-3 overflow-y-auto flex flex-col gap-5 max-h-[calc(90vh-140px)]">
              {/* ZONE 1: Shift Summary Card */}
              <div className="dark:bg-muted/40 rounded-xl flex flex-col gap-3.5">
                {/* Date (full width, top) */}
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="work-log-date" className="text-sm font-medium text-foreground">
                    Date
                  </label>
                  <DatePicker
                    id="work-log-date"
                    value={dateVal}
                    onChange={(_date, dateString) => {
                      setDateVal(dateString)
                      setErrors((prev) => ({ ...prev, dateVal: undefined }))
                    }}
                    disabled={isViewMode || isCheckOutMode || mode === "edit"}
                    error={errors.dateVal}
                    className="w-full"
                  />
                </div>

                {/* 3-column row: Entry time / Exit time / Break (minutes) */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-sm font-medium text-foreground">
                      Entry Time
                    </label>
                    <Input
                      type="time"
                      value={entryTimeVal}
                      onChange={(e) => {
                        setEntryTimeVal(e.target.value)
                        setErrors((prev) => ({ ...prev, entryTimeVal: undefined }))
                      }}
                      readOnly={isViewMode}
                      className={cn(
                        "h-9 text-sm text-foreground",
                        isViewMode && "bg-muted/50 cursor-not-allowed",
                        errors.entryTimeVal && "border-destructive focus-visible:ring-destructive"
                      )}
                    />
                    {errors.entryTimeVal && <span className="text-xs text-destructive">{errors.entryTimeVal}</span>}
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-sm font-medium text-foreground">
                      Exit Time
                    </label>
                    <Input
                      type="time"
                      value={exitTimeVal}
                      onChange={(e) => {
                        setExitTimeVal(e.target.value)
                        setErrors((prev) => ({ ...prev, exitTimeVal: undefined }))
                      }}
                      readOnly={isViewMode}
                      className={cn(
                        "h-9 text-sm text-foreground",
                        isViewMode && "bg-muted/50 cursor-not-allowed",
                        errors.exitTimeVal && "border-destructive focus-visible:ring-destructive"
                      )}
                    />
                    {errors.exitTimeVal && <span className="text-xs text-destructive">{errors.exitTimeVal}</span>}
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-sm font-medium text-foreground">
                      Break (minutes)
                    </label>
                    <Input
                      type="number"
                      min="0"
                      value={isNaN(breakMinutes) ? "" : breakMinutes}
                      onChange={(e) => {
                        const val = parseInt(e.target.value, 10)
                        setBreakMinutes(isNaN(val) ? NaN : val)
                        setErrors((prev) => ({ ...prev, breakMinutes: undefined }))
                      }}
                      readOnly={isViewMode}
                      className={cn(
                        "h-9 text-sm text-foreground",
                        isViewMode && "bg-muted/50 cursor-not-allowed",
                        errors.breakMinutes && "border-destructive focus-visible:ring-destructive"
                      )}
                    />
                    {errors.breakMinutes && <span className="text-xs text-destructive">{errors.breakMinutes}</span>}
                  </div>
                </div>

                {/* Divider */}
                <div className="border-t border-border/60 my-0.5" />

                {/* Total worked hours readout */}
                <div className="flex items-center justify-between pt-0.5">
                  <span className="text-sm font-medium text-muted-foreground">
                    Total worked hours
                  </span>
                  <span className="text-xl font-bold tracking-tight text-foreground">
                    {workedHoursDisplay.toFixed(1)} hrs
                  </span>
                </div>
              </div>

              {/* ZONE 2: Project Breakdown Section */}
              <div className="flex flex-col gap-3">
                {/* Heading + Progress Indicator */}
                <div className="flex items-center justify-between pt-1">
                  <h3 className="text-sm font-semibold text-foreground tracking-tight">
                    Project Breakdown
                  </h3>
                  <span className="text-xs text-muted-foreground">
                    <strong className="font-semibold text-foreground">
                      {loggedProjectHours.toFixed(1)}
                    </strong>{" "}
                    of{" "}
                    <strong className="font-semibold text-foreground">
                      {workedHoursDisplay.toFixed(1)} hrs
                    </strong>{" "}
                    logged
                  </span>
                </div>

                {/* Project Cards List */}
                {projectRows.length > 0 ? (
                  <div className="flex flex-col gap-3.5">
                    {projectRows.map((row, index) => {
                      const rowErr = errors.projects?.[index]
                      return (
                        <div
                          key={row.projectId || index}
                          className="rounded-xl bg-white dark:bg-card flex flex-col gap-3.5"
                        >
                          {/* Project Name as Bold Label */}
                          <div className="flex items-center justify-between">
                            <span className="text-sm font-semibold text-foreground">
                              {row.projectName}
                            </span>
                          </div>

                          {/* Task summary textarea, full width, above the time fields */}
                          <div className="flex flex-col gap-1.5">
                            <label className="text-sm font-medium text-foreground">
                              Task Summary
                            </label>
                            <textarea
                              value={row.projectSummary}
                              onChange={(e) => handleProjectRowChange(index, "projectSummary", e.target.value)}
                              rows={2}
                              readOnly={isViewMode}
                              placeholder={`What did you accomplish on ${row.projectName}?`}
                              className={cn(
                                "w-full min-h-[64px] rounded-md border border-input bg-transparent px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground shadow-xs focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring focus-visible:border-ring transition-all resize-y",
                                isViewMode && "bg-muted/40 cursor-not-allowed",
                                rowErr?.projectSummary && "border-destructive focus-visible:ring-destructive"
                              )}
                            />
                            {rowErr?.projectSummary && (
                              <span className="text-xs text-destructive">{rowErr.projectSummary}</span>
                            )}
                          </div>

                          {/* 3-column row: Start time / End time / Hours */}
                          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 sm:gap-4">
                            <div className="sm:col-span-4 flex flex-col gap-1.5">
                              <label className="text-sm font-medium text-foreground">
                                Start Time
                              </label>
                              <Input
                                type="time"
                                value={row.startTime}
                                onChange={(e) => handleProjectRowChange(index, "startTime", e.target.value)}
                                readOnly={isViewMode}
                                className={cn(
                                  "h-9 text-sm text-foreground",
                                  isViewMode && "bg-muted/40 cursor-not-allowed",
                                  rowErr?.startTime && "border-destructive focus-visible:ring-destructive"
                                )}
                              />
                              {rowErr?.startTime && <span className="text-xs text-destructive">{rowErr.startTime}</span>}
                            </div>

                            <div className="sm:col-span-4 flex flex-col gap-1.5">
                              <label className="text-sm font-medium text-foreground">
                                End Time
                              </label>
                              <Input
                                type="time"
                                value={row.endTime}
                                onChange={(e) => handleProjectRowChange(index, "endTime", e.target.value)}
                                readOnly={isViewMode}
                                className={cn(
                                  "h-9 text-sm text-foreground",
                                  isViewMode && "bg-muted/40 cursor-not-allowed",
                                  rowErr?.endTime && "border-destructive focus-visible:ring-destructive"
                                )}
                              />
                              {rowErr?.endTime && <span className="text-xs text-destructive">{rowErr.endTime}</span>}
                            </div>

                            <div className="sm:col-span-4 flex flex-col gap-1.5">
                              <label className="text-sm font-medium text-foreground">
                                Hours
                              </label>
                              <Input
                                type="number"
                                step="0.1"
                                min="0"
                                placeholder="0.0"
                                value={row.totalHours}
                                onChange={(e) => handleProjectRowChange(index, "totalHours", e.target.value)}
                                readOnly={isViewMode}
                                className={cn(
                                  "h-9 text-sm text-foreground",
                                  isViewMode && "bg-muted/40 cursor-not-allowed",
                                  rowErr?.totalHours && "border-destructive focus-visible:ring-destructive"
                                )}
                              />
                              {rowErr?.totalHours && <span className="text-xs text-destructive">{rowErr.totalHours}</span>}
                            </div>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                ) : (
                  /* Fallback Overall Summary Card if no projects assigned */
                  <div className="border border-border rounded-xl bg-white dark:bg-card p-4 sm:p-5 flex flex-col gap-3 shadow-2xs">
                    <div className="flex flex-col gap-1.5">
                      <label className="text-sm font-medium text-foreground">
                        Work Summary
                      </label>
                      <textarea
                        value={overallSummary}
                        onChange={(e) => {
                          setOverallSummary(e.target.value)
                          setErrors((prev) => ({ ...prev, overallSummary: undefined }))
                        }}
                        rows={4}
                        readOnly={isViewMode}
                        placeholder="Describe the tasks, tickets, and deliverables completed during your shift..."
                        className={cn(
                          "w-full min-h-[96px] rounded-md border border-input bg-transparent px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground shadow-xs focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring focus-visible:border-ring transition-all resize-y",
                          isViewMode && "bg-muted/40 cursor-not-allowed",
                          errors.overallSummary && "border-destructive focus-visible:ring-destructive"
                        )}
                      />
                      {errors.overallSummary && (
                        <span className="text-xs text-destructive">{errors.overallSummary}</span>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Modal Footer */}
            <DialogFooter className="px-6 py-4 border-t border-border bg-white dark:bg-card flex items-center justify-end gap-2 shrink-0">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={isSubmitting}
              >
                {isViewMode ? "Close" : "Cancel"}
              </Button>
              {!isViewMode && (
                <Button
                  type="submit"
                  disabled={isSubmitting}
                >
                  {isSubmitting
                    ? "Submitting..."
                    : mode === "edit"
                    ? "Save Changes"
                    : "Submit Work Log"}
                </Button>
              )}
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}
