import { z } from 'zod';

export const leaveStatusSchema = z.enum(['pending', 'approved', 'rejected']);

export const createLeaveRequestSchema = z
  .object({
    fromDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid from date format (YYYY-MM-DD)'),
    toDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid to date format (YYYY-MM-DD)'),
    totalDays: z.coerce.number().positive('Total days must be greater than 0'),
    reason: z.string().max(1000, 'Reason must be at most 1000 characters').optional().nullable(),
  })
  .refine((data) => data.fromDate <= data.toDate, {
    message: 'From date cannot be after to date',
    path: ['toDate'],
  });

export const updateLeaveRequestSchema = z
  .object({
    fromDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid from date format (YYYY-MM-DD)'),
    toDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid to date format (YYYY-MM-DD)'),
    totalDays: z.coerce.number().positive('Total days must be greater than 0'),
    reason: z.string().max(1000, 'Reason must be at most 1000 characters').optional().nullable(),
  })
  .refine((data) => data.fromDate <= data.toDate, {
    message: 'From date cannot be after to date',
    path: ['toDate'],
  });

export const leaveIdParamSchema = z.object({
  id: z.string().uuid('Invalid leave request ID format'),
});

export const getLeavesQuerySchema = z.object({
  status: leaveStatusSchema.optional().nullable(),
  employeeId: z.string().uuid('Invalid employee ID format').optional().nullable(),
  year: z.coerce.number().int().min(1900).max(2100).optional().nullable(),
  month: z.coerce.number().int().min(1).max(12).optional().nullable(),
  search: z.string().optional().nullable(),
  sortBy: z.enum(['fromDate', 'toDate', 'totalDays', 'status', 'employee']).optional().nullable(),
  sortOrder: z.enum(['asc', 'desc']).optional().nullable(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

export const leaveResponseSchema = z.object({
  id: z.string().uuid(),
  employeeId: z.string().uuid(),
  firstName: z.string(),
  lastName: z.string(),
  fromDate: z.string(),
  toDate: z.string(),
  totalDays: z.number(),
  reason: z.string().nullable(),
  status: leaveStatusSchema,
  approvedBy: z.string().uuid().nullable(),
  approvedAt: z.string().nullable(),
});

export const bulkUpdateLeavesSchema = z.object({
  ids: z.array(z.string().uuid('Invalid leave request ID format')).min(1, 'At least one leave request ID is required'),
  status: z.enum(['approved', 'rejected']),
});

export const bulkDeleteLeavesSchema = z.object({
  ids: z.array(z.string().uuid('Invalid leave request ID format')).min(1, 'At least one leave request ID is required'),
});

export type CreateLeaveRequest = z.infer<typeof createLeaveRequestSchema>;
export type UpdateLeaveRequest = z.infer<typeof updateLeaveRequestSchema>;
export type LeaveIdParam = z.infer<typeof leaveIdParamSchema>;
export type GetLeavesQuery = z.infer<typeof getLeavesQuerySchema>;
export type LeaveResponse = z.infer<typeof leaveResponseSchema>;
export type BulkUpdateLeaves = z.infer<typeof bulkUpdateLeavesSchema>;
export type BulkDeleteLeaves = z.infer<typeof bulkDeleteLeavesSchema>;

// CSV Import Schemas
export const importLeavesStartSchema = z.object({
  fileKey: z.string().min(1, 'File key is required'),
  mappings: z.object({
    email: z.string().min(1, 'Email column mapping is required'),
    fromDate: z.string().min(1, 'From Date column mapping is required'),
    toDate: z.string().min(1, 'To Date column mapping is required'),
    totalDays: z.string().optional().nullable(),
    reason: z.string().optional().nullable(),
  }),
});

export const importJobIdParamSchema = z.object({
  id: z.string().uuid('Invalid import job ID format'),
});

export const getLeaveSummaryQuerySchema = z.object({
  year: z.coerce.number().int().min(1900).max(2100).optional(),
});

export const leaveSummaryResponseSchema = z.object({
  year: z.number().int(),
  baseAllowance: z.number(),
  adjustmentDays: z.number(),
  totalAllowance: z.number(),
  usedDays: z.number(),
  remainingDays: z.number(),
  currentMonthDays: z.number(),
  currentYear: z.number().int(),
  currentMonth: z.number().int(),
  pendingCount: z.number().int(),
});

export const updateLeavePolicySchema = z.object({
  annualPaidLeaveDays: z.coerce
    .number()
    .min(0, 'Annual paid leave days cannot be negative')
    .max(365, 'Annual paid leave days cannot exceed 365'),
});

export const getAdminLeaveSummaryQuerySchema = z.object({
  year: z.coerce.number().int().min(1900).max(2100).optional(),
  month: z.coerce.number().int().min(1).max(12).optional().nullable(),
  employeeId: z.string().uuid('Invalid employee ID format').optional().nullable(),
});

export const adminLeaveSummaryResponseSchema = z.object({
  year: z.number().int(),
  month: z.number().int().nullable(),
  employeeId: z.string().uuid().nullable(),
  approvedDays: z.number(),
  employeesWithLeave: z.number().int(),
  pendingCount: z.number().int(),
});

export type ImportLeavesStartRequest = z.infer<typeof importLeavesStartSchema>;
export type ImportJobIdParam = z.infer<typeof importJobIdParamSchema>;
export type GetLeaveSummaryQuery = z.infer<typeof getLeaveSummaryQuerySchema>;
export type LeaveSummaryResponse = z.infer<typeof leaveSummaryResponseSchema>;
export type UpdateLeavePolicyRequest = z.infer<typeof updateLeavePolicySchema>;
export type GetAdminLeaveSummaryQuery = z.infer<typeof getAdminLeaveSummaryQuerySchema>;
export type AdminLeaveSummaryResponse = z.infer<typeof adminLeaveSummaryResponseSchema>;

