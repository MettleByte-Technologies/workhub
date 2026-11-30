import { z } from "zod"
import { BANK_FIELD_CONFIG } from "@/lib/finance"

export const upsertBankConfigSchema = z.object({
  debitAccountNumber: z
    .string()
    .trim()
    .min(9, "Debit account number must be between 9 and 18 digits")
    .max(18, "Debit account number must be between 9 and 18 digits")
    .regex(/^\d+$/, "Debit account number must contain only numeric digits"),
  transactionType: z.enum(["NEFT", "IMPS", "IFTO", "RTGS"]),
  beneficiaryCode: z
    .string()
    .max(20, "Beneficiary code must be at most 20 characters")
    .regex(/^[a-zA-Z0-9]*$/, "Beneficiary code must be alphanumeric")
    .optional()
    .nullable()
    .or(z.literal("")),
})

export const bankAccountFormSchema = z
  .object({
    label: z
      .string()
      .trim()
      .min(1, "Account name is required")
      .max(100, "Account name must be at most 100 characters"),
    bank: z.enum(["ICICI", "IndusInd"]),
    debitAccountNumber: z
      .string()
      .trim()
      .min(9, "Debit account number must be between 9 and 18 digits")
      .max(18, "Debit account number must be between 9 and 18 digits")
      .regex(/^\d+$/, "Debit account number must contain only numeric digits"),
    transactionType: z.enum(["NEFT", "IMPS", "IFTO", "RTGS"]),
    beneficiaryCode: z
      .string()
      .trim()
      .max(20, "Beneficiary code must be at most 20 characters")
      .regex(/^[a-zA-Z0-9]*$/, "Beneficiary code must be alphanumeric")
      .optional()
      .or(z.literal("")),
    isDefault: z.boolean(),
  })
  .superRefine((data, ctx) => {
    const capability = BANK_FIELD_CONFIG[data.bank]
    if (capability.beneficiaryCodeRequired && !(data.beneficiaryCode || "").trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Beneficiary code is required for ${data.bank} accounts`,
        path: ["beneficiaryCode"],
      })
    }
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
export type BankAccountFormInput = z.infer<typeof bankAccountFormSchema>
export type StandardDeductionInput = z.infer<typeof standardDeductionSchema>
export type AddEmployeeDeductionInput = z.infer<typeof addEmployeeDeductionSchema>
export type UpdateEmployeeDeductionInput = z.infer<typeof updateEmployeeDeductionSchema>

export const salaryComponentSchema = z.object({
  name: z.string().min(1, "Name is required").max(100, "Name must be under 100 characters"),
  category: z.enum(["addition", "deduction"]),
  schedule: z.enum(["every_month", "annual"]),
  releaseMonth: z.coerce.number().int().min(1, "Month must be between 1 and 12").max(12, "Month must be between 1 and 12").optional().nullable(),
  isInformational: z.boolean().default(false),
  isActive: z.boolean().optional(),
  isBasic: z.boolean().default(false),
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
).refine(
  (data) => {
    if (data.isBasic) {
      return data.category === "addition" && data.schedule === "every_month"
    }
    return true
  },
  {
    message: "Basic salary component must be an addition with an every month schedule",
    path: ["isBasic"],
  }
)

export type SalaryComponentInput = z.infer<typeof salaryComponentSchema>
