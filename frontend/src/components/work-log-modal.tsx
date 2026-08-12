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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Field, FieldLabel, FieldError, FieldGroup } from "@/components/ui/field"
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
  const myProjects = React.useMemo(() => myProjectsData ?? [], [myProjectsData])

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

      if (checkoutResult.projects && checkoutResult.projects.length > 0) {
        setProjectRows(
          checkoutResult.projects.map((p) => ({
            projectId: p.projectId,
            projectName: p.projectName,
            projectSummary: "",
            startTime: "",
            endTime: "",
            totalHours: "",
          }))
        )
      } else {
        setProjectRows([])
      }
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

      if (myProjects && myProjects.length > 0) {
        setProjectRows(
          myProjects.map((p) => ({
            projectId: p.id,
            projectName: p.name,
            projectSummary: "",
            startTime: "",
            endTime: "",
            totalHours: "",
          }))
        )
      } else {
        setProjectRows([])
      }
    }
  }, [open, mode, myProjects])

  // --- Reset Forms for Edit / View Mode ---
  React.useEffect(() => {
    if (open && (mode === "edit" || mode === "view") && workLogDetails) {
      setErrors({})
      const logD = new Date(workLogDetails.logDate).toISOString().split("T")[0]
      setDateVal(logD)
      
      const entryT = new Date(workLogDetails.entryTime).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false })
      setEntryTimeVal(entryT)
      
      const exitT = new Date(workLogDetails.exitTime).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false })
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
            projectSummary: p.projectSummary,
            startTime: "",
            endTime: "",
            totalHours: "",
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

  const handleProjectRowChange = (index: number, key: keyof ProjectRow, value: string) => {
    setProjectRows((prev) => {
      const updated = [...prev]
      updated[index] = { ...updated[index], [key]: value }
      return updated
    })

    setErrors((prev) => {
      if (!prev.projects || !prev.projects[index]) return prev
      const updatedRowErrors = { ...prev.projects[index] }
      if (key === "projectSummary" || key === "startTime" || key === "endTime" || key === "totalHours") {
        delete updatedRowErrors[key]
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
      newErrors.breakMinutes = "Break minutes must be a non-negative number"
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
      projectRows.forEach((row, index) => {
        const rowErrors: any = {}
        if (!row.projectSummary.trim()) {
          rowErrors.projectSummary = "Task summary is required"
          isValid = false
        }
        
        // Start time, end time, and project hours are only validated/required in non-view/edit modes
        if (mode !== "view" && mode !== "edit") {
          if (!row.startTime) {
            rowErrors.startTime = "Start time is required"
            isValid = false
          }
          if (!row.endTime) {
            rowErrors.endTime = "End time is required"
            isValid = false
          }
          
          const hrs = parseFloat(row.totalHours)
          if (isNaN(hrs) || hrs <= 0) {
            rowErrors.totalHours = "Total hours must be greater than 0"
            isValid = false
          }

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
        }

        if (Object.keys(rowErrors).length > 0) {
          projectErrors[index] = rowErrors
        }
      })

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
      const hasProjects = projectRows.length > 0
      const summary = hasProjects
        ? projectRows.map((p) => `${p.projectName}: ${p.projectSummary}`).join("\n")
        : overallSummary

      const projectDetails = hasProjects
        ? projectRows.map((p) => ({
            projectId: p.projectId,
            projectSummary: p.projectSummary,
            startTime: p.startTime || null,
            endTime: p.endTime || null,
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
      <DialogContent className="sm:max-w-4xl">
        {isLoadingDetails ? (
          <div className="flex h-48 items-center justify-center text-muted-foreground gap-2">
            <IconLoader className="size-5 animate-spin" />
            <span>Loading log details...</span>
          </div>
        ) : (
          <form onSubmit={handleSubmitLog} noValidate>
            <DialogHeader>
              <DialogTitle>
                {isViewMode ? "View Work Log Details" : mode === "edit" ? "Edit Daily Work Log" : "Daily Work Log"}
              </DialogTitle>
              <DialogDescription>
                {isViewMode
                  ? `Review details and project breakdowns for ${dateVal}.`
                  : `Provide task summaries and verify check-out details for ${dateVal}.`}
              </DialogDescription>
            </DialogHeader>

            <FieldGroup className="py-4">
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <DatePicker
                  id="work-log-date"
                  label="Date"
                  value={dateVal}
                  onChange={(_date, dateString) => {
                    setDateVal(dateString)
                    setErrors((prev) => ({ ...prev, dateVal: undefined }))
                  }}
                  disabled={isViewMode || isCheckOutMode || mode === "edit"}
                  error={errors.dateVal}
                />

                <Field>
                  <FieldLabel>Entry Time</FieldLabel>
                  <Input
                    type="time"
                    value={entryTimeVal}
                    onChange={(e) => {
                      setEntryTimeVal(e.target.value)
                      setErrors((prev) => ({ ...prev, entryTimeVal: undefined }))
                    }}
                    readOnly={isViewMode}
                    className={isViewMode ? "bg-muted cursor-not-allowed" : ""}
                  />
                  {errors.entryTimeVal && <FieldError>{errors.entryTimeVal}</FieldError>}
                </Field>

                <Field>
                  <FieldLabel>Exit Time</FieldLabel>
                  <Input
                    type="time"
                    value={exitTimeVal}
                    onChange={(e) => {
                      setExitTimeVal(e.target.value)
                      setErrors((prev) => ({ ...prev, exitTimeVal: undefined }))
                    }}
                    readOnly={isViewMode}
                    className={isViewMode ? "bg-muted cursor-not-allowed" : ""}
                  />
                  {errors.exitTimeVal && <FieldError>{errors.exitTimeVal}</FieldError>}
                </Field>

                <Field>
                  <FieldLabel>Break (minutes)</FieldLabel>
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
                    className={`${isViewMode ? "bg-muted cursor-not-allowed" : ""} ${
                      errors.breakMinutes ? "border-destructive focus-visible:ring-destructive" : ""
                    }`}
                  />
                  {errors.breakMinutes && <FieldError>{errors.breakMinutes}</FieldError>}
                </Field>
              </div>

              <div className="grid grid-cols-1 gap-4">
                <Field>
                  <FieldLabel>Total Worked Hours</FieldLabel>
                  <Input
                    type="text"
                    value={workedHoursDisplay}
                    readOnly
                    className="bg-muted cursor-not-allowed font-semibold"
                  />
                  <span className="text-xs text-muted-foreground">
                    Automatically calculated based on date, time ranges, and break duration.
                  </span>
                </Field>
              </div>

              {projectRows.length > 0 ? (
                <div className="mt-4 flex flex-col gap-2">
                  <span className="text-sm font-semibold text-foreground">Project-wise Breakdowns</span>
                  <div className="rounded-md border max-h-[300px] overflow-y-auto">
                    <Table>
                      <TableHeader className="bg-muted/50 sticky top-0 z-10">
                        <TableRow>
                          <TableHead className={isViewMode || mode === "edit" ? "w-1/3" : "w-1/4"}>Project</TableHead>
                          <TableHead className={isViewMode || mode === "edit" ? "w-2/3" : "w-2/5"}>Task Summary</TableHead>
                          {(!isViewMode && mode !== "edit") && (
                            <>
                              <TableHead className="w-[12%]">Start</TableHead>
                              <TableHead className="w-[12%]">End</TableHead>
                              <TableHead className="w-[11%]">Hours</TableHead>
                            </>
                          )}
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {projectRows.map((row, index) => {
                          const rowErr = errors.projects?.[index]
                          return (
                            <TableRow key={row.projectId}>
                              <TableCell className="align-top pt-3 font-medium text-sm">
                                {row.projectName}
                              </TableCell>
                              <TableCell className="align-top py-2">
                                <textarea
                                  value={row.projectSummary}
                                  onChange={(e) =>
                                    handleProjectRowChange(index, "projectSummary", e.target.value)
                                  }
                                  rows={2}
                                  readOnly={isViewMode}
                                  className={`w-full min-h-[50px] rounded-md border border-input bg-transparent px-3 py-1.5 text-sm shadow-xs placeholder:text-muted-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:border-ring disabled:cursor-not-allowed disabled:opacity-50 ${
                                    isViewMode ? "bg-muted cursor-not-allowed" : ""
                                  } ${
                                    rowErr?.projectSummary ? "border-destructive focus-visible:ring-destructive" : ""
                                  }`}
                                  placeholder="What did you work on?"
                                />
                                {rowErr?.projectSummary && (
                                  <span className="text-xs text-destructive mt-1 block">
                                    {rowErr.projectSummary}
                                  </span>
                                )}
                              </TableCell>
                              {(!isViewMode && mode !== "edit") && (
                                <>
                                  <TableCell className="align-top py-2">
                                    <Input
                                      type="time"
                                      value={row.startTime}
                                      onChange={(e) =>
                                        handleProjectRowChange(index, "startTime", e.target.value)
                                      }
                                      className={`px-1.5 h-9 ${
                                        rowErr?.startTime ? "border-destructive focus-visible:ring-destructive" : ""
                                      }`}
                                    />
                                    {rowErr?.startTime && (
                                      <span className="text-xs text-destructive mt-1 block">
                                        {rowErr.startTime}
                                      </span>
                                    )}
                                  </TableCell>
                                  <TableCell className="align-top py-2">
                                    <Input
                                      type="time"
                                      value={row.endTime}
                                      onChange={(e) =>
                                        handleProjectRowChange(index, "endTime", e.target.value)
                                      }
                                      className={`px-1.5 h-9 ${
                                        rowErr?.endTime ? "border-destructive focus-visible:ring-destructive" : ""
                                      }`}
                                    />
                                    {rowErr?.endTime && (
                                      <span className="text-xs text-destructive mt-1 block">
                                        {rowErr.endTime}
                                      </span>
                                    )}
                                  </TableCell>
                                  <TableCell className="align-top py-2">
                                    <Input
                                      type="number"
                                      step="0.1"
                                      min="0"
                                      value={row.totalHours}
                                      onChange={(e) =>
                                        handleProjectRowChange(index, "totalHours", e.target.value)
                                      }
                                      className={`px-1.5 h-9 ${
                                        rowErr?.totalHours ? "border-destructive focus-visible:ring-destructive" : ""
                                      }`}
                                      placeholder="0.0"
                                    />
                                    {rowErr?.totalHours && (
                                      <span className="text-xs text-destructive mt-1 block">
                                        {rowErr.totalHours}
                                      </span>
                                    )}
                                  </TableCell>
                                </>
                              )}
                            </TableRow>
                          )
                        })}
                      </TableBody>
                    </Table>
                  </div>
                </div>
              ) : (
                <Field className="mt-2">
                  <FieldLabel htmlFor="overall-summary">Work Summary</FieldLabel>
                  <textarea
                    id="overall-summary"
                    value={overallSummary}
                    onChange={(e) => {
                      setOverallSummary(e.target.value)
                      setErrors((prev) => ({ ...prev, overallSummary: undefined }))
                    }}
                    rows={4}
                    readOnly={isViewMode}
                    className={`w-full min-h-[100px] rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs placeholder:text-muted-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:border-ring disabled:cursor-not-allowed disabled:opacity-50 ${
                      isViewMode ? "bg-muted cursor-not-allowed" : ""
                    } ${
                      errors.overallSummary ? "border-destructive focus-visible:ring-destructive" : ""
                    }`}
                    placeholder="Describe the tasks and deliverables completed during your shift..."
                  />
                  {errors.overallSummary && <FieldError>{errors.overallSummary}</FieldError>}
                </Field>
              )}
            </FieldGroup>

            <DialogFooter className="mt-4 gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={isSubmitting}
              >
                {isViewMode ? "Close" : "Cancel"}
              </Button>
              {!isViewMode && (
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? "Submitting..." : mode === "edit" ? "Save Changes" : "Submit Work Log"}
                </Button>
              )}
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}
