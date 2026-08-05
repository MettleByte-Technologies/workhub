import { z } from 'zod';

// Company Bank Config Validation Schema
export const upsertBankConfigSchema = z.object({
  debitAccountNumber: z
    .string()
    .length(12, 'Debit account number must be exactly 12 digits')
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
export type StandardDeductionInput = z.infer<typeof standardDeductionSchema>;
export type AddEmployeeDeductionInput = z.infer<typeof addEmployeeDeductionSchema>;
export type UpdateEmployeeDeductionInput = z.infer<typeof updateEmployeeDeductionSchema>;
