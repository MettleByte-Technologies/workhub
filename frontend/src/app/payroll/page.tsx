import * as React from "react"
import { useNavigate, useLocation } from "react-router-dom"
import { toast } from "sonner"
import { IconPlus, IconLoader } from "@tabler/icons-react"

import { Button } from "@/components/ui/button"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs"
import { type SalaryComponent } from "@/lib/finance"
import {
  useSalaryComponents,
  useCreateSalaryComponent,
  useUpdateSalaryComponent,
  useDeleteSalaryComponent,
} from "@/features/finance/hooks/use-salary-components"

import { CompanyBankForm } from "./components/company-bank-form"
import { SalaryComponentsTable } from "./components/salary-components-table"
import {
  SalaryComponentDialog,
  type SalaryComponentFormData,
} from "./components/salary-component-dialog"
import { DeleteComponentDialog } from "./components/delete-component-dialog"
import { RunPayrollDialog } from "./components/run-payroll-dialog"

export default function PayrollPage() {
  const navigate = useNavigate()
  const location = useLocation()

  // Sync tab with route path mapping
  const activeSubTab = React.useMemo(() => {
    const path = location.pathname
    if (path.startsWith("/payroll/salary")) return "salary"
    if (path.startsWith("/payroll/run")) return "payrollRun"
    return "company"
  }, [location.pathname])

  React.useEffect(() => {
    if (location.pathname === "/payroll" || location.pathname === "/payroll/") {
      navigate("/payroll/company", { replace: true })
    }
  }, [location.pathname, navigate])

  const handleTabChange = (val: string) => {
    if (val === "payrollRun") {
      navigate("/payroll/run")
    } else {
      navigate(`/payroll/${val}`)
    }
  }

  // --- Salary Components Queries & Mutations ---
  const {
    data: components = [],
    isLoading: isComponentsLoading,
  } = useSalaryComponents({
    enabled: activeSubTab === "salary",
  })
  const createComponentMutation = useCreateSalaryComponent()
  const updateComponentMutation = useUpdateSalaryComponent()
  const deleteComponentMutation = useDeleteSalaryComponent()

  // --- Modal States ---
  const [dialogState, setDialogState] = React.useState<{
    isOpen: boolean
    mode: "add" | "edit"
    component: SalaryComponent | null
  }>({
    isOpen: false,
    mode: "add",
    component: null,
  })

  const [deleteTarget, setDeleteTarget] = React.useState<SalaryComponent | null>(null)
  const [isRunOpen, setIsRunOpen] = React.useState(false)

  // --- Handlers ---
  const handleOpenAdd = React.useCallback(() => {
    setDialogState({ isOpen: true, mode: "add", component: null })
  }, [])

  const handleOpenEdit = React.useCallback((comp: SalaryComponent) => {
    setDialogState({ isOpen: true, mode: "edit", component: comp })
  }, [])

  const handleOpenDelete = React.useCallback((comp: SalaryComponent) => {
    setDeleteTarget(comp)
  }, [])

  const handleComponentSubmit = async (data: SalaryComponentFormData) => {
    try {
      if (dialogState.mode === "add") {
        const payload = {
          name: data.name,
          category: data.category,
          schedule: data.schedule,
          releaseMonth: data.schedule === "annual" ? Number(data.releaseMonth) : null,
          isInformational: data.isInformational ?? false,
          isBasic: data.isBasic ?? false,
        }
        await createComponentMutation.mutateAsync(payload)
        toast.success("Salary component created successfully!")
      } else if (dialogState.component) {
        const payload = {
          name: data.name,
          category: data.category,
          schedule: data.schedule,
          releaseMonth: data.schedule === "annual" ? Number(data.releaseMonth) : null,
          isActive: data.isActive ?? true,
          isInformational: data.isInformational ?? false,
          isBasic: data.isBasic ?? false,
        }
        await updateComponentMutation.mutateAsync({
          id: dialogState.component.id,
          payload,
        })
        toast.success("Salary component updated successfully!")
      }
      setDialogState((prev) => ({ ...prev, isOpen: false }))
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to save salary component."
      )
    }
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return
    try {
      await deleteComponentMutation.mutateAsync(deleteTarget.id)
      toast.success("Salary component deleted successfully!")
      setDeleteTarget(null)
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to delete salary component."
      )
    }
  }

  return (
    <div className="flex flex-1 flex-col">
      {/* Page Header */}
      <div className="flex flex-col gap-1 px-4 lg:px-6 py-4 md:py-6">
        <h2 className="text-2xl font-bold tracking-tight text-foreground">Payroll</h2>
        <p className="text-sm text-muted-foreground">
          Configure bank specifications, global flat additions, and customized individual adjustments.
        </p>
      </div>

      {/* Tabs Layout */}
      <Tabs
        value={activeSubTab}
        onValueChange={handleTabChange}
        className="w-full flex-col justify-start gap-6"
      >
        <div className="px-4 lg:px-6 border-b pb-4">
          <TabsList className="flex w-fit bg-muted p-1 rounded-md">
            <TabsTrigger value="company">Company Settings</TabsTrigger>
            <TabsTrigger value="salary">Salary Components</TabsTrigger>
            <TabsTrigger value="payrollRun">Payroll Run</TabsTrigger>
          </TabsList>
        </div>

        {/* 1. Company Settings Tab */}
        <TabsContent value="company" className="px-4 lg:px-6 py-4 max-w-4xl">
          <CompanyBankForm enabled={activeSubTab === "company"} />
        </TabsContent>

        {/* 2. Salary Components Tab */}
        <TabsContent value="salary" className="px-4 lg:px-6 py-4 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <div className="flex flex-col gap-1">
              <h3 className="text-base font-semibold text-foreground">
                Salary Components Catalog
              </h3>
              <p className="text-sm text-muted-foreground">
                Manage base salary earnings additions and custom deduction component definitions.
              </p>
            </div>
            <Button onClick={handleOpenAdd} size="sm">
              <IconPlus data-icon="inline-start" />
              Add Component
            </Button>
          </div>

          {isComponentsLoading ? (
            <div className="flex items-center justify-center p-8">
              <IconLoader className="animate-spin text-muted-foreground size-8" />
            </div>
          ) : (
            <SalaryComponentsTable
              data={components}
              onEdit={handleOpenEdit}
              onDelete={handleOpenDelete}
            />
          )}
        </TabsContent>

        {/* 3. Payroll Run Tab */}
        <TabsContent value="payrollRun" className="px-4 lg:px-6 py-4 flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <h3 className="text-base font-semibold text-foreground">Run Payroll</h3>
            <p className="text-sm text-muted-foreground">
              Generate the transaction payroll payout report for employee salaries.
            </p>
          </div>
          <div>
            <Button onClick={() => setIsRunOpen(true)} className="w-fit">
              Generate Payroll Report
            </Button>
          </div>
        </TabsContent>
      </Tabs>

      {/* Salary Component Add / Edit Dialog */}
      <SalaryComponentDialog
        open={dialogState.isOpen}
        onOpenChange={(isOpen) =>
          setDialogState((prev) => ({ ...prev, isOpen }))
        }
        mode={dialogState.mode}
        initialData={dialogState.component}
        onSubmit={handleComponentSubmit}
      />

      {/* Radix / shadcn Alert Dialog for Deletion */}
      <DeleteComponentDialog
        open={!!deleteTarget}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
        componentName={deleteTarget?.name}
        onConfirm={handleConfirmDelete}
        isDeleting={deleteComponentMutation.isPending}
      />

      {/* Run Payroll Dialog */}
      <RunPayrollDialog open={isRunOpen} onOpenChange={setIsRunOpen} />
    </div>
  )
}
