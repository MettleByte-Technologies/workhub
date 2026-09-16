import * as React from "react"
import { useNavigate } from "react-router-dom"
import { IconUserPlus, IconTrash, IconUser, IconSearch } from "@tabler/icons-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Field,
  FieldGroup,
  FieldLabel,
  FieldSet,
} from "@/components/ui/field"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { EmployeeCell } from "@/components/employee-cell"
import { useAuth } from "@/hooks/use-auth"
import {
  type ProjectMemberDetail,
} from "@/lib/projects"
import { useEmployees } from "@/features/employees/hooks/use-employees"
import { useAddProjectMember, useRemoveProjectMember } from "@/features/projects/hooks/use-projects"
import { getErrorMessage } from "@/lib/utils"

interface ProjectMembersTabProps {
  projectId: string
  members: ProjectMemberDetail[]
}

export function ProjectMembersTab({ projectId, members }: ProjectMembersTabProps) {
  const navigate = useNavigate()
  const auth = useAuth()
  const isAdmin = auth.status === "authenticated" && auth.user?.role === "admin"

  const [searchQuery, setSearchQuery] = React.useState("")
  const [isAddMemberOpen, setIsAddMemberOpen] = React.useState(false)
  const [selectedEmployeeId, setSelectedEmployeeId] = React.useState("")
  const [memberToRemove, setMemberToRemove] = React.useState<ProjectMemberDetail | null>(null)

  // --- React Query Hooks ---
  const { data: employeesData, error: employeesError } = useEmployees("active", { enabled: isAddMemberOpen && isAdmin })
  const employees = React.useMemo(() => employeesData ?? [], [employeesData])

  const addProjectMemberMutation = useAddProjectMember()
  const isAddingMember = addProjectMemberMutation.isPending

  const removeProjectMemberMutation = useRemoveProjectMember()
  const isRemovingMember = removeProjectMemberMutation.isPending

  // --- Error handling effects ---
  React.useEffect(() => {
    if (employeesError) {
      console.error("Failed to load employees list:", employeesError)
    }
  }, [employeesError])

  const handleAddMember = async () => {
    if (!projectId || !selectedEmployeeId) return
    try {
      await addProjectMemberMutation.mutateAsync({ projectId, employeeId: selectedEmployeeId })
      toast.success("Project member added successfully!")
      setIsAddMemberOpen(false)
      setSelectedEmployeeId("")
    } catch (error) {
      console.error(error)
      toast.error(getErrorMessage(error, "Failed to add project member"))
    }
  }

  const handleConfirmRemoveMember = async () => {
    if (!projectId || !memberToRemove) return
    try {
      await removeProjectMemberMutation.mutateAsync({ projectId, employeeId: memberToRemove.employeeId })
      toast.success("Member removed from project!")
      setMemberToRemove(null)
    } catch (error) {
      console.error(error)
      toast.error(getErrorMessage(error, "Failed to remove member"))
    }
  }

  const nonMemberEmployees = React.useMemo(() => {
    return employees.filter((emp) => !members.some((m) => m.employeeId === emp.id))
  }, [employees, members])

  const filteredMembers = React.useMemo(() => {
    if (!searchQuery.trim()) return members
    const query = searchQuery.toLowerCase().trim()
    return members.filter((member) => {
      const fullName = `${member.firstName} ${member.lastName}`.toLowerCase()
      const email = (member.email || "").toLowerCase()
      const designation = (member.designation || "").toLowerCase()
      const code = (member.employeeCode || "").toLowerCase()
      return fullName.includes(query) || email.includes(query) || designation.includes(query) || code.includes(query)
    })
  }, [members, searchQuery])

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div className="flex flex-col gap-0.5">
          <div className="flex items-center gap-2">
            <h3 className="text-lg font-semibold text-foreground">Project Workspace Members</h3>
            {members.length > 0 && (
              <Badge variant="secondary" className="text-xs font-normal">
                {members.length} {members.length === 1 ? "Member" : "Members"}
              </Badge>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            Manage employee associations assigned to the project and track roles.
          </p>
        </div>
        {isAdmin && (
          <Button size="sm" onClick={() => setIsAddMemberOpen(true)}>
            <IconUserPlus className="size-4 mr-1" />
            <span>Add Member</span>
          </Button>
        )}
      </div>

      <Separator />

      {members.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-8 text-center text-muted-foreground border border-dashed rounded-lg bg-muted/20">
          <IconUser className="size-10 text-muted-foreground/50 mb-2" />
          <h4 className="font-medium text-foreground text-sm">No Members Assigned</h4>
          <p className="text-xs max-w-xs mt-1">
            Add team employees to grant them access to this project scope and work deliverables.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {members.length > 3 && (
            <div className="flex items-center justify-between gap-2">
              <div className="relative flex-1 max-w-xs">
                <IconSearch className="absolute left-2.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                <Input
                  placeholder="Search members..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-8"
                />
              </div>
            </div>
          )}

          <div className="rounded-lg border bg-card overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead className="w-[320px]">Member</TableHead>
                  <TableHead>Designation</TableHead>
                  <TableHead>Email</TableHead>
                  {isAdmin && <TableHead className="w-[80px] text-right">Actions</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredMembers.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={isAdmin ? 4 : 3} className="h-24 text-center text-muted-foreground text-sm">
                      {searchQuery ? "No members found matching your search." : "No members assigned."}
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredMembers.map((member) => (
                    <TableRow key={member.memberId}>
                      <TableCell>
                        <EmployeeCell
                          name={`${member.firstName} ${member.lastName}`}
                          photoUrl={member.photoUrl || member.avatarUrl}
                          employeeId={member.employeeCode || member.employeeId}
                          onClick={() => navigate(`/employees/${member.employeeId}`)}
                        />
                      </TableCell>
                      <TableCell className="text-muted-foreground text-sm font-normal">
                        {member.designation || "Employee"}
                      </TableCell>
                      <TableCell className="text-muted-foreground text-sm">
                        {member.email}
                      </TableCell>
                      {isAdmin && (
                        <TableCell className="text-right">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => setMemberToRemove(member)}
                            className="text-muted-foreground hover:text-destructive hover:bg-destructive/10 size-8"
                            title="Remove member"
                          >
                            <IconTrash className="size-4" />
                            <span className="sr-only">Remove</span>
                          </Button>
                        </TableCell>
                      )}
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </div>
      )}

      {/* Add Member dialog */}
      <Dialog open={isAddMemberOpen} onOpenChange={setIsAddMemberOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add Team Member</DialogTitle>
            <DialogDescription>
              Select an active company employee to assign to the project.
            </DialogDescription>
          </DialogHeader>

          <FieldGroup className="py-4">
            <FieldSet>
              <Field>
                <FieldLabel htmlFor="employee-select">Company Employee</FieldLabel>
                <Select value={selectedEmployeeId} onValueChange={setSelectedEmployeeId}>
                  <SelectTrigger id="employee-select" className="w-full">
                    <SelectValue placeholder="Choose employee..." />
                  </SelectTrigger>
                  <SelectContent side="bottom">
                    {nonMemberEmployees.length === 0 ? (
                      <SelectItem value="_empty" disabled>
                        All active employees are already members
                      </SelectItem>
                    ) : (
                      nonMemberEmployees.map((emp) => (
                        <SelectItem key={emp.id} value={emp.id}>
                          {emp.firstName} {emp.lastName} ({emp.designation || "Employee"})
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
              </Field>
            </FieldSet>
          </FieldGroup>

          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => setIsAddMemberOpen(false)}>
              Cancel
            </Button>
            <Button
              type="button"
              onClick={handleAddMember}
              disabled={isAddingMember || !selectedEmployeeId || selectedEmployeeId === "_empty"}
            >
              {isAddingMember ? "Adding..." : "Add Member"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Remove Member Confirmation Dialog */}
      <Dialog open={!!memberToRemove} onOpenChange={(open) => !open && setMemberToRemove(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Remove Project Member</DialogTitle>
            <DialogDescription>
              Are you sure you want to remove {memberToRemove?.firstName} {memberToRemove?.lastName} from this project? They will lose access to this project workspace.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setMemberToRemove(null)}
              disabled={isRemovingMember}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleConfirmRemoveMember}
              disabled={isRemovingMember}
            >
              {isRemovingMember ? "Removing..." : "Remove"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
