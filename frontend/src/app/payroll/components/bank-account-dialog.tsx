import * as React from "react"
import { useForm, Controller, useWatch } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { IconLoader } from "@tabler/icons-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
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
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldSet,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  BANK_FIELD_CONFIG,
  BANK_OPTIONS,
  type BankConfigAccount,
  type BankType,
} from "@/lib/finance"
import {
  bankAccountFormSchema,
  type BankAccountFormInput,
} from "@/features/finance/finance.schema"
import {
  useCreateBankConfig,
  useUpdateBankConfig,
} from "@/features/finance/hooks/use-bank-config"

export interface BankAccountDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  initialData?: BankConfigAccount | null
  lockedBank?: BankType
  onSaved?: (account: BankConfigAccount) => void
}

function getErrorMessage(error: unknown, fallback: string): string {
  const err = error as { response?: { data?: { message?: string; error?: { message?: string } } }; message?: string }
  return err?.response?.data?.error?.message || err?.response?.data?.message || err?.message || fallback
}

export function BankAccountDialog({
  open,
  onOpenChange,
  initialData,
  lockedBank,
  onSaved,
}: BankAccountDialogProps) {
  const isEdit = Boolean(initialData)
  const createMutation = useCreateBankConfig()
  const updateMutation = useUpdateBankConfig()

  const {
    register,
    handleSubmit,
    control,
    setValue,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<BankAccountFormInput>({
    resolver: zodResolver(bankAccountFormSchema),
    defaultValues: {
      label: "",
      bank: lockedBank ?? "ICICI",
      debitAccountNumber: "",
      transactionType: "NEFT",
      beneficiaryCode: "",
      isDefault: false,
    },
  })

  const selectedBank = useWatch({ control, name: "bank" })
  const bankCapability = BANK_FIELD_CONFIG[selectedBank]

  React.useEffect(() => {
    if (!open) return
    if (initialData) {
      reset({
        label: initialData.label,
        bank: initialData.bank,
        debitAccountNumber: initialData.debitAccountNumber,
        transactionType: initialData.transactionType,
        beneficiaryCode: initialData.beneficiaryCode || "",
        isDefault: initialData.isDefault,
      })
    } else {
      reset({
        label: "",
        bank: lockedBank ?? "ICICI",
        debitAccountNumber: "",
        transactionType: "NEFT",
        beneficiaryCode: "",
        isDefault: false,
      })
    }
  }, [open, initialData, lockedBank, reset])

  React.useEffect(() => {
    if (!bankCapability.usesBeneficiaryCode) {
      setValue("beneficiaryCode", "")
    }
  }, [bankCapability.usesBeneficiaryCode, setValue])

  const onSubmit = async (data: BankAccountFormInput) => {
    const payload = {
      label: data.label.trim(),
      bank: data.bank,
      debitAccountNumber: data.debitAccountNumber.trim(),
      transactionType: data.transactionType,
      beneficiaryCode: BANK_FIELD_CONFIG[data.bank].usesBeneficiaryCode
        ? data.beneficiaryCode?.trim() || null
        : null,
      isDefault: data.isDefault,
    }

    try {
      const saved =
        isEdit && initialData
          ? await updateMutation.mutateAsync({ id: initialData.id, payload })
          : await createMutation.mutateAsync(payload)

      toast.success(
        isEdit ? "Bank account updated successfully!" : "Bank account added successfully!"
      )
      onSaved?.(saved)
      onOpenChange(false)
    } catch (error) {
      toast.error(getErrorMessage(error, "Failed to save bank account."))
    }
  }

  const isPending = createMutation.isPending || updateMutation.isPending || isSubmitting

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-5">
          <DialogHeader>
            <DialogTitle>{isEdit ? "Edit Bank Account" : "Add Bank Account"}</DialogTitle>
            <DialogDescription>
              {isEdit
                ? "Update bank account details for payroll payout exports."
                : "Configure a debit account for ICICI or IndusInd payroll exports."}
            </DialogDescription>
          </DialogHeader>

          <FieldGroup>
            <FieldSet className="gap-4">
              <Field data-invalid={!!errors.label}>
                <FieldLabel htmlFor="bank-account-label">Account Name</FieldLabel>
                <Input
                  id="bank-account-label"
                  placeholder="e.g. ICICI Current – Main"
                  maxLength={100}
                  aria-invalid={!!errors.label}
                  {...register("label")}
                />
                {errors.label && <FieldError>{String(errors.label.message)}</FieldError>}
              </Field>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field data-invalid={!!errors.bank}>
                  <FieldLabel htmlFor="bank-account-bank">Bank</FieldLabel>
                  <Controller
                    name="bank"
                    control={control}
                    render={({ field }) => (
                      <Select
                        value={field.value}
                        onValueChange={(val) => field.onChange(val as BankType)}
                        disabled={Boolean(lockedBank)}
                      >
                        <SelectTrigger id="bank-account-bank" aria-invalid={!!errors.bank}>
                          <SelectValue placeholder="Select bank" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectGroup>
                            {BANK_OPTIONS.map((bank) => (
                              <SelectItem key={bank} value={bank}>
                                {bank}
                              </SelectItem>
                            ))}
                          </SelectGroup>
                        </SelectContent>
                      </Select>
                    )}
                  />
                  {errors.bank && <FieldError>{String(errors.bank.message)}</FieldError>}
                </Field>

                <Field data-invalid={!!errors.transactionType}>
                  <FieldLabel htmlFor="bank-account-tx-type">Transaction Type</FieldLabel>
                  <Controller
                    name="transactionType"
                    control={control}
                    render={({ field }) => (
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger
                          id="bank-account-tx-type"
                          aria-invalid={!!errors.transactionType}
                        >
                          <SelectValue placeholder="Select type" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectGroup>
                            <SelectItem value="NEFT">NEFT</SelectItem>
                            <SelectItem value="RTGS">RTGS</SelectItem>
                            <SelectItem value="IMPS">IMPS</SelectItem>
                            <SelectItem value="IFTO">IFTO</SelectItem>
                          </SelectGroup>
                        </SelectContent>
                      </Select>
                    )}
                  />
                  {errors.transactionType && (
                    <FieldError>{String(errors.transactionType.message)}</FieldError>
                  )}
                </Field>
              </div>

              <Field data-invalid={!!errors.debitAccountNumber}>
                <FieldLabel htmlFor="bank-account-number">Debit Account Number</FieldLabel>
                <Input
                  id="bank-account-number"
                  placeholder="9 to 18 digit numeric account number"
                  maxLength={18}
                  className="font-mono"
                  aria-invalid={!!errors.debitAccountNumber}
                  {...register("debitAccountNumber")}
                />
                {errors.debitAccountNumber ? (
                  <FieldError>{String(errors.debitAccountNumber.message)}</FieldError>
                ) : (
                  <FieldDescription>
                    Enter 9 to 18 numeric digits (IndusInd bulk files allow up to 12 digits).
                  </FieldDescription>
                )}
              </Field>

              {bankCapability.usesBeneficiaryCode && (
                <Field data-invalid={!!errors.beneficiaryCode}>
                  <FieldLabel htmlFor="bank-account-bene-code">
                    Beneficiary Code
                    {!bankCapability.beneficiaryCodeRequired && (
                      <span className="ml-1 text-xs text-muted-foreground font-normal">
                        (Optional)
                      </span>
                    )}
                  </FieldLabel>
                  <Input
                    id="bank-account-bene-code"
                    placeholder="e.g. BN2026"
                    maxLength={20}
                    className="font-mono"
                    aria-invalid={!!errors.beneficiaryCode}
                    {...register("beneficiaryCode")}
                  />
                  {errors.beneficiaryCode && (
                    <FieldError>{String(errors.beneficiaryCode.message)}</FieldError>
                  )}
                </Field>
              )}

              <Controller
                name="isDefault"
                control={control}
                render={({ field }) => (
                  <Field orientation="horizontal">
                    <Checkbox
                      id="bank-account-default"
                      checked={field.value}
                      onCheckedChange={(checked) => field.onChange(checked === true)}
                    />
                    <FieldLabel htmlFor="bank-account-default" className="font-normal">
                      Make default for {selectedBank}
                    </FieldLabel>
                  </Field>
                )}
              />
            </FieldSet>
          </FieldGroup>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isPending}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending && <IconLoader data-icon="inline-start" className="animate-spin" />}
              {isPending ? "Saving..." : isEdit ? "Save Changes" : "Add Account"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
