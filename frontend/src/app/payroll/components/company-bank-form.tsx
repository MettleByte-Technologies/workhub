import * as React from "react"
import { useForm, Controller } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { IconLoader } from "@tabler/icons-react"
import { toast } from "sonner"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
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
  Field,
  FieldGroup,
  FieldLabel,
  FieldError,
  FieldSet,
} from "@/components/ui/field"
import {
  useBankConfig,
  useUpsertBankConfig,
} from "@/features/finance/hooks/use-bank-config"
import {
  upsertBankConfigSchema,
  type UpsertBankConfigInput,
} from "@/features/finance/finance.schema"

export function CompanyBankForm({ enabled }: { enabled: boolean }) {
  const [isEditMode, setIsEditMode] = React.useState(false)

  const { data: bankConfig, isLoading } = useBankConfig({ enabled })
  const upsertBankMutation = useUpsertBankConfig()

  const form = useForm<UpsertBankConfigInput>({
    resolver: zodResolver(upsertBankConfigSchema),
    defaultValues: {
      debitAccountNumber: "",
      transactionType: "NEFT",
      beneficiaryCode: "",
    },
  })

  const {
    register,
    handleSubmit,
    control,
    reset,
    formState: { errors, isSubmitting },
  } = form

  // Sync loaded bank config into form
  React.useEffect(() => {
    if (bankConfig) {
      reset({
        debitAccountNumber: bankConfig.debitAccountNumber,
        transactionType: bankConfig.transactionType,
        beneficiaryCode: bankConfig.beneficiaryCode || "",
      })
    }
  }, [bankConfig, reset])

  const onSubmit = async (data: UpsertBankConfigInput) => {
    const payload = {
      ...data,
      beneficiaryCode: data.beneficiaryCode || "",
    }
    try {
      await upsertBankMutation.mutateAsync(payload)
      toast.success("Bank configuration saved successfully!")
      setIsEditMode(false)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save bank config.")
    }
  }

  const handleCancel = () => {
    if (bankConfig) {
      reset({
        debitAccountNumber: bankConfig.debitAccountNumber,
        transactionType: bankConfig.transactionType,
        beneficiaryCode: bankConfig.beneficiaryCode || "",
      })
    } else {
      reset({
        debitAccountNumber: "",
        transactionType: "NEFT",
        beneficiaryCode: "",
      })
    }
    setIsEditMode(false)
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <IconLoader className="animate-spin text-muted-foreground size-8" />
      </div>
    )
  }

  const isPending = upsertBankMutation.isPending || isSubmitting
  const isDebitInvalid = !!errors.debitAccountNumber
  const isTypeInvalid = !!errors.transactionType
  const isBeneInvalid = !!errors.beneficiaryCode

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-6">
      <FieldGroup>
        <FieldSet>
          {/* Debit Account Number */}
          <Field data-invalid={isDebitInvalid}>
            <FieldLabel htmlFor="debitAccountNumber">Debit Account Number</FieldLabel>
            <Input
              id="debitAccountNumber"
              readOnly={!isEditMode}
              aria-invalid={isDebitInvalid}
              className={cn(
                "transition-all duration-200",
                !isEditMode &&
                  "border-transparent bg-transparent shadow-none px-0 cursor-default focus-visible:ring-0 focus-visible:border-transparent"
              )}
              placeholder="Enter debit account number"
              {...register("debitAccountNumber")}
            />
            {isDebitInvalid && (
              <FieldError>{String(errors.debitAccountNumber?.message)}</FieldError>
            )}
          </Field>

          {/* Transaction Type */}
          <Field data-invalid={isTypeInvalid}>
            <FieldLabel htmlFor="transactionType">Transaction Type</FieldLabel>
            <Controller
              name="transactionType"
              control={control}
              render={({ field }) => (
                <Select
                  value={field.value}
                  onValueChange={field.onChange}
                  disabled={!isEditMode}
                >
                  <SelectTrigger
                    id="transactionType"
                    aria-invalid={isTypeInvalid}
                    className={cn(
                      "transition-all duration-200 disabled:opacity-100 disabled:text-foreground disabled:cursor-default disabled:bg-transparent",
                      !isEditMode && "border-transparent bg-transparent shadow-none px-0 [&_svg]:hidden"
                    )}
                  >
                    <SelectValue placeholder="Select type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem value="NEFT">NEFT</SelectItem>
                      <SelectItem value="IMPS">IMPS</SelectItem>
                      <SelectItem value="IFTO">IFTO</SelectItem>
                      <SelectItem value="RTGS">RTGS</SelectItem>
                    </SelectGroup>
                  </SelectContent>
                </Select>
              )}
            />
            {isTypeInvalid && (
              <FieldError>{String(errors.transactionType?.message)}</FieldError>
            )}
          </Field>

          {/* Beneficiary Code */}
          <Field data-invalid={isBeneInvalid}>
            <FieldLabel htmlFor="beneficiaryCode">Beneficiary Code</FieldLabel>
            <Input
              id="beneficiaryCode"
              readOnly={!isEditMode}
              aria-invalid={isBeneInvalid}
              className={cn(
                "transition-all duration-200",
                !isEditMode &&
                  "border-transparent bg-transparent shadow-none px-0 cursor-default focus-visible:ring-0 focus-visible:border-transparent"
              )}
              placeholder="Enter beneficiary code (optional)"
              {...register("beneficiaryCode")}
            />
            {isBeneInvalid && (
              <FieldError>{String(errors.beneficiaryCode?.message)}</FieldError>
            )}
          </Field>
        </FieldSet>

        {/* Action Buttons */}
        <Field>
          {isEditMode ? (
            <div className="flex gap-2">
              <Button type="submit" disabled={isPending} className="w-fit">
                {isPending && <IconLoader data-icon="inline-start" className="animate-spin" />}
                {isPending ? "Saving..." : "Save Config"}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={handleCancel}
                disabled={isPending}
                className="w-fit"
              >
                Cancel
              </Button>
            </div>
          ) : (
            <Button
              type="button"
              onClick={() => setIsEditMode(true)}
              className="w-fit"
            >
              Edit Settings
            </Button>
          )}
        </Field>
      </FieldGroup>
    </form>
  )
}
