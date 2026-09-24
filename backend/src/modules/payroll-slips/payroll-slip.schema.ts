import { z } from 'zod';

export const getPayrollSlipsQuerySchema = z.object({
  year: z.coerce.number().int().min(2000).max(2100).optional(),
  month: z.coerce.number().int().min(1).max(12).optional(),
  employeeId: z.string().uuid().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  offset: z.coerce.number().int().min(0).default(0),
});

export const bulkDownloadPayrollSlipsSchema = z.object({
  payrollSlipIds: z.array(z.string().uuid()).min(1),
});

export const payrollSlipResponseSchema = z.object({
  id: z.string().uuid(),
  employeeId: z.string().uuid(),
  firstName: z.string(),
  lastName: z.string(),
  year: z.number(),
  month: z.number(),
  generatedAt: z.string(),
});

export const getPayrollSlipsResponseSchema = z.object({
  slips: z.array(payrollSlipResponseSchema),
  total: z.number(),
  limit: z.number(),
  offset: z.number(),
});

export type GetPayrollSlipsQuery = z.infer<typeof getPayrollSlipsQuerySchema>;
export type BulkDownloadPayrollSlipsRequest = z.infer<typeof bulkDownloadPayrollSlipsSchema>;
export type PayrollSlipResponse = z.infer<typeof payrollSlipResponseSchema>;
export type GetPayrollSlipsResponse = z.infer<typeof getPayrollSlipsResponseSchema>;
