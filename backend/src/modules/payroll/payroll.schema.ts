import { z } from 'zod';
import type { DbPayrollRecord } from './payroll.repository';
import { BANK_OPTIONS, type BankType } from '../finance/bank-config.constants';

export const getPayrollSchema = z.object({
  year: z.coerce.number().int().min(2000).max(2100),
  month: z.coerce.number().int().min(1).max(12),
  accountId: z.string().uuid('Invalid bank account ID').optional(),
  bank: z.enum(BANK_OPTIONS).optional(),
});

export const selectedPayrollSlipsSchema = z.object({
  year: z.coerce.number().int().min(2000).max(2100),
  month: z.coerce.number().int().min(1).max(12),
  employeeIds: z.array(z.string().min(1)).min(1),
});

export type GetPayrollInput = z.infer<typeof getPayrollSchema>;
export type SelectedPayrollSlipsInput = z.infer<typeof selectedPayrollSlipsSchema>;

export type PayrollPreviewResponse = {
  year: number;
  month: number;
  company: {
    accountId: string | null;
    label: string | null;
    bank: BankType;
    debitAccountNumber: string;
    transactionType: string;
    beneficiaryCode: string | null;
    valueDate: string; // DD-MM-YYYY
  };
  employees: Array<{
    employeeId: string;
    employeeCode?: number | null;
    beneficiaryName: string;
    beneficiaryAccountNo: string;
    ifscCode: string;
    beneficiaryEmail: string;
    beneMobileNo: string | null; // Optional field for mobile number
    customerRefNo: string;
    bankCustomerRefNo?: string | null;
    grossSalary: number;
    totalAdditions: number;
    totalDeductions: number;
    unpaidLeaveDays: number;
    unpaidLeaveDeduction: number;
    netSalary: number;
    pymtProdTypeCode?: string;
    pymtMode?: string;
    debitAccNo?: string;
    debitNarr?: string;
    creditNarr?: string;
    remark?: string;
    pymtDate?: string;
    refNo?: string;
    addlInfo1?: string;
    addlInfo2?: string;
    addlInfo3?: string;
    addlInfo4?: string;
    addlInfo5?: string;
  }>;
  rawRecords?: DbPayrollRecord[];
};