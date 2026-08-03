import { z } from 'zod';

// Company Bank Config Validation Schema
export const upsertBankConfigSchema = z.object({
  debitAccountNumber: z.string().min(1, 'Debit account number is required'),
  transactionType: z.string().min(1, 'Transaction type is required').max(10, 'Transaction type is too long'),
  beneficiaryCode: z.string().min(1, 'Beneficiary code is required'),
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
