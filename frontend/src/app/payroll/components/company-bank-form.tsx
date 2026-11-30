import * as React from "react"
import {
  IconBuildingBank,
  IconEdit,
  IconLoader,
  IconPlus,
  IconStar,
  IconTrash,
} from "@tabler/icons-react"
import { toast } from "sonner"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  BANK_FIELD_CONFIG,
  maskAccountNumber,
  type BankConfigAccount,
} from "@/lib/finance"
import {
  useBankConfigs,
  useDeleteBankConfig,
  useSetDefaultBankConfig,
} from "@/features/finance/hooks/use-bank-config"
import { BankAccountDialog } from "./bank-account-dialog"

function getErrorMessage(error: unknown, fallback: string): string {
  const err = error as { response?: { data?: { message?: string; error?: { message?: string } } }; message?: string }
  return err?.response?.data?.error?.message || err?.response?.data?.message || err?.message || fallback
}

export function CompanyBankForm({ enabled }: { enabled: boolean }) {
  const { data: accounts = [], isLoading } = useBankConfigs({ enabled })
  const setDefaultMutation = useSetDefaultBankConfig()
  const deleteMutation = useDeleteBankConfig()

  const [dialogOpen, setDialogOpen] = React.useState(false)
  const [editingAccount, setEditingAccount] = React.useState<BankConfigAccount | null>(null)
  const [deleteTarget, setDeleteTarget] = React.useState<BankConfigAccount | null>(null)

  const handleOpenAdd = () => {
    setEditingAccount(null)
    setDialogOpen(true)
  }

  const handleOpenEdit = (account: BankConfigAccount) => {
    setEditingAccount(account)
    setDialogOpen(true)
  }

  const handleSetDefault = async (account: BankConfigAccount) => {
    try {
      await setDefaultMutation.mutateAsync(account.id)
      toast.success(`"${account.label}" set as default for ${account.bank}.`)
    } catch (error) {
      toast.error(getErrorMessage(error, "Failed to update default bank account."))
    }
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return
    try {
      await deleteMutation.mutateAsync(deleteTarget.id)
      toast.success(`"${deleteTarget.label}" deleted successfully.`)
      setDeleteTarget(null)
    } catch (error) {
      toast.error(getErrorMessage(error, "Failed to delete bank account."))
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <IconLoader className="animate-spin text-muted-foreground size-8" />
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle>Company bank accounts</CardTitle>
          <CardDescription>
            Manage debit accounts for ICICI and IndusInd payroll payout exports.
          </CardDescription>
          <CardAction>
            <Button onClick={handleOpenAdd} size="sm">
              <IconPlus data-icon="inline-start" />
              Add bank account
            </Button>
          </CardAction>
        </CardHeader>

        <CardContent>
          {accounts.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed py-10 px-4 text-center">
              <div className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
                <IconBuildingBank className="size-5" />
              </div>
              <div className="flex flex-col gap-1">
                <p className="text-sm font-medium text-foreground">
                  No company bank accounts configured
                </p>
                <p className="text-xs text-muted-foreground">
                  Add an ICICI or IndusInd debit account to enable payroll payout exports.
                </p>
              </div>
              <Button onClick={handleOpenAdd} size="sm">
                <IconPlus data-icon="inline-start" />
                Add bank account
              </Button>
            </div>
          ) : (
            <div className="rounded-md border overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Account Name</TableHead>
                    <TableHead>Bank</TableHead>
                    <TableHead>Account Number</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Beneficiary Code</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {accounts.map((account) => {
                    const usesBeneCode = BANK_FIELD_CONFIG[account.bank].usesBeneficiaryCode
                    const isSettingDefault =
                      setDefaultMutation.isPending && setDefaultMutation.variables === account.id

                    return (
                      <TableRow key={account.id}>
                        <TableCell className="font-medium">
                          <div className="flex flex-wrap items-center gap-2">
                            <span>{account.label}</span>
                            {account.isDefault && (
                              <Badge variant="secondary">Default for {account.bank}</Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">{account.bank}</Badge>
                        </TableCell>
                        <TableCell className="font-mono text-muted-foreground">
                          {maskAccountNumber(account.debitAccountNumber)}
                        </TableCell>
                        <TableCell className="font-mono">{account.transactionType}</TableCell>
                        <TableCell className="font-mono text-muted-foreground">
                          {usesBeneCode ? account.beneficiaryCode || "-" : "—"}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1">
                            {!account.isDefault && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                disabled={isSettingDefault}
                                onClick={() => handleSetDefault(account)}
                              >
                                <IconStar data-icon="inline-start" />
                                Set as default
                              </Button>
                            )}
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-sm"
                              onClick={() => handleOpenEdit(account)}
                              title="Edit bank account"
                            >
                              <IconEdit />
                              <span className="sr-only">Edit</span>
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-sm"
                              className="text-destructive hover:text-destructive"
                              onClick={() => setDeleteTarget(account)}
                              title="Delete bank account"
                            >
                              <IconTrash />
                              <span className="sr-only">Delete</span>
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <BankAccountDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        initialData={editingAccount}
      />

      <AlertDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
      >
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Bank Account</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete{" "}
              {deleteTarget ? (
                <span className="font-semibold text-foreground">"{deleteTarget.label}"</span>
              ) : (
                "this bank account"
              )}
              ?
              {deleteTarget?.isDefault
                ? ` Another ${deleteTarget.bank} account will automatically become default if available.`
                : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteMutation.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={deleteMutation.isPending}
              onClick={(e) => {
                e.preventDefault()
                handleConfirmDelete()
              }}
            >
              {deleteMutation.isPending ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
