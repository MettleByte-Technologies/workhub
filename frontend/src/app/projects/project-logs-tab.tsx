import * as React from "react"
import { IconLoader, IconCalendar } from "@tabler/icons-react"
import { toast } from "sonner"
import axios from "axios"
import type { DateRange } from "react-day-picker"

import { Button } from "@/components/ui/button"
import { Field, FieldLabel } from "@/components/ui/field"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { DateRangePicker } from "@/components/date-range-picker"
import { ProjectWorkLogTable } from "@/components/project-work-log-table"

import { getProjectWorkLogs, type ProjectWorkLog } from "@/lib/projects"
import { getEmployees, type Employee } from "@/lib/employees"

const getErrorMessage = (error: unknown, fallback: string): string => {
  if (axios.isAxiosError(error) && error.response?.data?.error?.message) {
    return error.response.data.error.message
  }
  if (error instanceof Error) {
    return error.message
  }
  return fallback
}

interface ProjectLogsTabProps {
  projectId: string
}

export function ProjectLogsTab({ projectId }: ProjectLogsTabProps) {
  const [projectLogs, setProjectLogs] = React.useState<ProjectWorkLog[]>([])
  const [employees, setEmployees] = React.useState<Employee[]>([])
  const [isLoading, setIsLoading] = React.useState(true)

  // Filters State
  const [selectedEmployeeId, setSelectedEmployeeId] = React.useState<string>("all")
  const [dateRange, setDateRange] = React.useState<DateRange | null>(null)

  // Format dates for backend API
  const fromDate = React.useMemo(() => {
    if (!dateRange?.from) return ""
    const d = dateRange.from
    const year = d.getFullYear()
    const month = String(d.getMonth() + 1).padStart(2, "0")
    const day = String(d.getDate()).padStart(2, "0")
    return `${year}-${month}-${day}`
  }, [dateRange])

  const toDate = React.useMemo(() => {
    if (!dateRange?.to) return ""
    const d = dateRange.to
    const year = d.getFullYear()
    const month = String(d.getMonth() + 1).padStart(2, "0")
    const day = String(d.getDate()).padStart(2, "0")
    return `${year}-${month}-${day}`
  }, [dateRange])

  // Fetch active employees list for filter on load
  React.useEffect(() => {
    const fetchEmployeesList = async () => {
      try {
        const result = await getEmployees({ status: "active" })
        setEmployees(result.employees)
      } catch (error) {
        console.error("Failed to load employees list:", error)
      }
    }
    fetchEmployeesList()
  }, [])

  // Fetch project specific work logs
  React.useEffect(() => {
    const fetchLogs = async () => {
      setIsLoading(true)
      try {
        const empIdParam = selectedEmployeeId === "all" ? null : selectedEmployeeId
        const { workLogs } = await getProjectWorkLogs(projectId, {
          employeeId: empIdParam,
          fromDate: fromDate || null,
          toDate: toDate || null,
          limit: 100, // Fetch up to 100 logs and let TanStack Table paginate client-side
          offset: 0,
        })
        setProjectLogs(workLogs)
      } catch (error) {
        console.error(error)
        toast.error(getErrorMessage(error, "Failed to load project work logs"))
      } finally {
        setIsLoading(false)
      }
    }

    fetchLogs()
  }, [projectId, selectedEmployeeId, fromDate, toDate])

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-0.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-0.5">
          <h3 className="text-lg font-semibold text-foreground">Project Work Logs</h3>
          <p className="text-xs text-muted-foreground">
            Track employee work submissions and hours logged against this project.
          </p>
        </div>
      </div>

      {/* Filters Row */}
      <div className="flex flex-wrap items-end gap-3 p-4 border rounded-lg bg-card text-card-foreground">
        <Field className="w-full sm:w-56">
          <FieldLabel htmlFor="employee-select">Employee</FieldLabel>
          <Select
            value={selectedEmployeeId}
            onValueChange={setSelectedEmployeeId}
          >
            <SelectTrigger id="employee-select" className="h-9 bg-background">
              <SelectValue placeholder="All Employees" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Employees</SelectItem>
              {employees.map((emp) => (
                <SelectItem key={emp.id} value={emp.id}>
                  {emp.firstName} {emp.lastName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>

        <Field className="w-full sm:w-64">
          <FieldLabel htmlFor="date-range">Date Range</FieldLabel>
          <DateRangePicker
            value={dateRange}
            onChange={(range) => setDateRange(range || null)}
          />
        </Field>

        {(selectedEmployeeId !== "all" || dateRange !== null) && (
          <Button
            variant="ghost"
            onClick={() => {
              setSelectedEmployeeId("all")
              setDateRange(null)
            }}
            className="h-9 text-xs text-muted-foreground hover:text-foreground shrink-0"
          >
            Reset Filters
          </Button>
        )}
      </div>

      {isLoading ? (
        <div className="flex h-36 items-center justify-center text-muted-foreground gap-2">
          <IconLoader className="size-5 animate-spin" />
          <span>Fetching project work logs...</span>
        </div>
      ) : projectLogs.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-8 text-center text-muted-foreground border border-dashed rounded-lg bg-muted/20">
          <IconCalendar className="size-10 text-muted-foreground/50 mb-2" />
          <h4 className="font-medium text-foreground text-sm">No Work Logs Recorded</h4>
          <p className="text-xs max-w-xs mt-1">
            No work logs match the selected filters under this project.
          </p>
        </div>
      ) : (
        <ProjectWorkLogTable data={projectLogs} />
      )}
    </div>
  )
}
