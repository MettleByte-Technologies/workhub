import { z } from "zod"

export const upsertBankConfigSchema = z.object({
  debitAccountNumber: z.string().min(1, "Debit account number is required"),
  transactionType: z.enum(["NEFT", "IMPS", "IFTO", "RTGS"]),
  beneficiaryCode: z.string().min(1, "Beneficiary code is required"),
})

export const standardDeductionSchema = z.object({
  description: z.string().min(1, "Description is required"),
  amount: z.coerce.number().min(0, "Amount must be a non-negative number"),
  isActive: z.boolean().default(true),
})

export const addEmployeeDeductionSchema = z.object({
  description: z.string().min(1, "Description is required"),
  amount: z.coerce.number().min(0, "Amount must be a non-negative number"),
})

export const updateEmployeeDeductionSchema = z.object({
  description: z.string().min(1, "Description is required"),
  amount: z.coerce.number().min(0, "Amount must be a non-negative number"),
  isActive: z.boolean(),
})

export type UpsertBankConfigInput = z.infer<typeof upsertBankConfigSchema>
export type StandardDeductionInput = z.infer<typeof standardDeductionSchema>
export type AddEmployeeDeductionInput = z.infer<typeof addEmployeeDeductionSchema>
export type UpdateEmployeeDeductionInput = z.infer<typeof updateEmployeeDeductionSchema>

export const salaryComponentSchema = z.object({
  name: z.string().min(1, "Name is required").max(100, "Name must be under 100 characters"),
  category: z.enum(["addition", "deduction"]),
  schedule: z.enum(["every_month", "annual"]),
  releaseMonth: z.coerce.number().int().min(1, "Month must be between 1 and 12").max(12, "Month must be between 1 and 12").optional().nullable(),
}).refine(
  (data) => {
    if (data.schedule === "annual") {
      return data.releaseMonth !== undefined && data.releaseMonth !== null
    }
    return true
  },
  {
    message: "Release month is required for annual schedule",
    path: ["releaseMonth"],
  }
)

export type SalaryComponentInput = z.infer<typeof salaryComponentSchema>
