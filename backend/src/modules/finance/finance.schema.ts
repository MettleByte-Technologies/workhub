import { z } from 'zod';
import { BANK_OPTIONS, BANK_FIELD_CONFIG } from './bank-config.constants';

// Company Bank Config Validation Schema (Legacy single-account upsert)
export const upsertBankConfigSchema = z.object({
  debitAccountNumber: z
    .string()
    .trim()
    .min(9, 'Debit account number must be between 9 and 18 digits')
    .max(18, 'Debit account number must be between 9 and 18 digits')
    .regex(/^\d+$/, 'Debit account number must contain only numeric digits'),
  transactionType: z
    .string()
    .min(1, 'Transaction type is required')
    .max(4, 'Transaction type must be at most 4 characters')
    .regex(/^[a-zA-Z0-9]+$/, 'Transaction type must be alphanumeric'),
  beneficiaryCode: z
    .string()
    .max(20, 'Beneficiary code must be at most 20 characters')
    .regex(/^[a-zA-Z0-9]*$/, 'Beneficiary code must be alphanumeric')
    .optional()
    .nullable()
    .or(z.literal('')),
});

const bankAccountBodySchema = z
  .object({
    label: z
      .string()
      .trim()
      .min(1, 'Account name is required')
      .max(100, 'Account name must be at most 100 characters'),
    bank: z.enum(BANK_OPTIONS),
    debitAccountNumber: z
      .string()
      .trim()
      .min(9, 'Debit account number must be between 9 and 18 digits')
      .max(18, 'Debit account number must be between 9 and 18 digits')
      .regex(/^\d+$/, 'Debit account number must contain only numeric digits'),
    transactionType: z.enum(['NEFT', 'IMPS', 'IFTO', 'RTGS', 'N', 'I', 'R']).default('NEFT'),
    beneficiaryCode: z
      .string()
      .trim()
      .max(20, 'Beneficiary code must be at most 20 characters')
      .regex(/^[a-zA-Z0-9]*$/, 'Beneficiary code must be alphanumeric')
      .optional()
      .nullable()
      .or(z.literal('')),
    isDefault: z.boolean().default(false),
  })
  .superRefine((data, ctx) => {
    const capability = BANK_FIELD_CONFIG[data.bank];
    if (capability.beneficiaryCodeRequired && !(data.beneficiaryCode || '').trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Beneficiary code is required for ${data.bank} accounts`,
        path: ['beneficiaryCode'],
      });
    }
  });

export const createBankConfigSchema = bankAccountBodySchema;
export const updateBankConfigSchema = bankAccountBodySchema;

export const bankConfigIdParamSchema = z.object({
  id: z.string().uuid('Invalid bank account ID format'),
});

export const getBankConfigsQuerySchema = z.object({
  bank: z.enum(BANK_OPTIONS).optional(),
});

// Company Standard Deduction Validation Schema
export const standardDeductionSchema = z.object({
  description: z.string().min(1, 'Description is required'),
  amount: z.coerce.number().min(0, 'Amount must be a non-negative number'),
  isActive: z.boolean().default(true),
});

// Add Employee Deduction Validation Schema
export const addEmployeeDeductionSchema = z.object({
  employeeId: z.string().uuid('Invalid employee ID'),
  description: z.string().min(1, 'Description is required'),
  amount: z.coerce.number().min(0, 'Amount must be a non-negative number'),
});

// Update Employee Deduction Validation Schema
export const updateEmployeeDeductionSchema = z.object({
  description: z.string().min(1, 'Description is required'),
  amount: z.coerce.number().min(0, 'Amount must be a non-negative number'),
  isActive: z.boolean(),
});

export type UpsertBankConfigInput = z.infer<typeof upsertBankConfigSchema>;
export type CreateBankConfigInput = z.infer<typeof createBankConfigSchema>;
export type UpdateBankConfigInput = z.infer<typeof updateBankConfigSchema>;
export type BankConfigIdParam = z.infer<typeof bankConfigIdParamSchema>;
export type GetBankConfigsQuery = z.infer<typeof getBankConfigsQuerySchema>;
export type StandardDeductionInput = z.infer<typeof standardDeductionSchema>;
export type AddEmployeeDeductionInput = z.infer<typeof addEmployeeDeductionSchema>;
export type UpdateEmployeeDeductionInput = z.infer<typeof updateEmployeeDeductionSchema>;
