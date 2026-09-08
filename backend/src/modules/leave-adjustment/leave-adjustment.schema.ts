import { z } from 'zod';

export const createLeaveAdjustmentRequestSchema = z.object({
  employeeId: z.string().uuid('Invalid employee ID format'),
  year: z.coerce.number().int().min(1900, 'Year must be after 1900').max(2100, 'Year must be before 2100'),
  fromMonth: z.coerce.number().int().min(1, 'Month must be between 1 and 12').max(12, 'Month must be between 1 and 12'),
  adjustmentDays: z.coerce.number().refine((val) => val !== 0, 'Adjustment days cannot be 0'),
  reason: z.string().max(1000, 'Reason must be at most 1000 characters').optional().nullable(),
});

export const updateLeaveAdjustmentRequestSchema = z.object({
  adjustmentDays: z.coerce.number().refine((val) => val !== 0, 'Adjustment days cannot be 0'),
  reason: z.string().max(1000, 'Reason must be at most 1000 characters').optional().nullable(),
});

export const leaveAdjustmentIdParamSchema = z.object({
  id: z.string().uuid('Invalid leave adjustment ID format'),
});

export const getLeaveAdjustmentsQuerySchema = z.object({
  employeeId: z.string().uuid('Invalid employee ID format').optional().nullable(),
  year: z.coerce.number().int().min(1900).max(2100).default(() => new Date().getFullYear()),
});

export const lockLeaveAdjustmentsRequestSchema = z.object({
  year: z.coerce.number().int().min(1900, 'Year must be after 1900').max(2100, 'Year must be before 2100'),
  month: z.coerce.number().int().min(1, 'Month must be between 1 and 12').max(12, 'Month must be between 1 and 12'),
});

export const leaveAdjustmentResponseSchema = z.object({
  adjustmentId: z.string().uuid(),
  employeeId: z.string().uuid().optional().nullable(),
  employeeName: z.string().optional().nullable(),
  fromMonth: z.number().int(),
  adjustmentDays: z.number(),
  reason: z.string().nullable(),
  isLocked: z.boolean(),
  createdByName: z.string().nullable(),
  createdAt: z.string().nullable(),
  modifiedByName: z.string().nullable(),
  modifiedAt: z.string().nullable(),
});

export type CreateLeaveAdjustmentRequest = z.infer<typeof createLeaveAdjustmentRequestSchema>;
export type UpdateLeaveAdjustmentRequest = z.infer<typeof updateLeaveAdjustmentRequestSchema>;
export type LeaveAdjustmentIdParam = z.infer<typeof leaveAdjustmentIdParamSchema>;
export type GetLeaveAdjustmentsQuery = z.infer<typeof getLeaveAdjustmentsQuerySchema>;
export type LockLeaveAdjustmentsRequest = z.infer<typeof lockLeaveAdjustmentsRequestSchema>;
export type LeaveAdjustmentResponse = z.infer<typeof leaveAdjustmentResponseSchema>;
