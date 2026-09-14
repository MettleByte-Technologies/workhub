import { z } from 'zod';

export const workLogStatusSchema = z.enum(['pending', 'approved', 'rejected']);

export const workLogProjectDetailSchema = z.object({
  projectId: z.string().uuid('Invalid project ID'),
  projectSummary: z.string().min(1, 'Project summary is required').max(1000, 'Project summary must be at most 1000 characters'),
  startTime: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, 'Invalid start time format (HH:MM)').optional().nullable(),
  endTime: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, 'Invalid end time format (HH:MM)').optional().nullable(),
  hours: z.coerce.number().min(0, 'Hours must be non-negative').optional().nullable(),
});

export const createWorkLogRequestSchema = z.object({
  logDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid log date format (YYYY-MM-DD)'),
  entryTime: z.string().datetime({ offset: true, message: 'Invalid entry time. Expected ISO 8601 datetime.' }),
  exitTime: z.string().datetime({ offset: true, message: 'Invalid exit time. Expected ISO 8601 datetime.' }),
  breakMinutes: z.coerce.number().int().min(0, 'Break minutes cannot be negative'),
  summary: z.string().min(1, 'Summary is required').max(2000, 'Summary must be at most 2000 characters'),
  projectDetails: z.array(workLogProjectDetailSchema).optional().nullable(),
});

export const updateWorkLogRequestSchema = z.object({
  entryTime: z.string().datetime({ offset: true, message: 'Invalid entry time. Expected ISO 8601 datetime.' }),
  exitTime: z.string().datetime({ offset: true, message: 'Invalid exit time. Expected ISO 8601 datetime.' }),
  breakMinutes: z.coerce.number().int().min(0, 'Break minutes cannot be negative'),
  summary: z.string().min(1, 'Summary is required').max(2000, 'Summary must be at most 2000 characters'),
  projectDetails: z.array(workLogProjectDetailSchema).optional().nullable(),
});

export const workLogIdParamSchema = z.object({
  id: z.string().uuid('Invalid work log ID format'),
});

export const getWorkLogsQuerySchema = z.object({
  employeeId: z.string().uuid('Invalid employee ID format').optional().nullable(),
  fromDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid from date format (YYYY-MM-DD)').optional().nullable(),
  toDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid to date format (YYYY-MM-DD)').optional().nullable(),
  status: workLogStatusSchema.optional().nullable(),
  search: z.string().optional().nullable(),
  sortBy: z.enum(['logDate', 'workedHours', 'status', 'employee']).optional().nullable(),
  sortOrder: z.enum(['asc', 'desc']).optional().nullable(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

export const bulkUpdateWorkLogsRequestSchema = z.object({
  ids: z.array(z.string().uuid('Invalid work log ID format')).min(1, 'At least one work log ID is required'),
  action: z.enum(['approved', 'rejected']),
});

export const bulkDeleteWorkLogsRequestSchema = z.object({
  ids: z.array(z.string().uuid('Invalid work log ID format')).min(1, 'At least one work log ID is required'),
});

export const workLogResponseSchema = z.object({
  workLogId: z.string().uuid(),
  employeeId: z.string().uuid(),
  firstName: z.string(),
  lastName: z.string(),
  logDate: z.string(),
  entryTime: z.string(),
  exitTime: z.string(),
  workedHours: z.number(),
  summary: z.string(),
  status: z.string(),
});

export const workLogDetailProjectSchema = z.object({
  detailId: z.string().uuid().nullable().optional(),
  projectId: z.string().uuid(),
  projectName: z.string(),
  projectSummary: z.string(),
  startTime: z.string().nullable().optional(),
  endTime: z.string().nullable().optional(),
  hours: z.number().nullable().optional(),
});

export const workLogDetailResponseSchema = z.object({
  workLogId: z.string().uuid(),
  employeeId: z.string().uuid(),
  logDate: z.string(),
  entryTime: z.string(),
  exitTime: z.string(),
  breakMinutes: z.number(),
  workedHours: z.number(),
  summary: z.string(),
  status: z.string(),
  projects: z.array(workLogDetailProjectSchema),
});

export type CreateWorkLogRequest = z.infer<typeof createWorkLogRequestSchema>;
export type UpdateWorkLogRequest = z.infer<typeof updateWorkLogRequestSchema>;
export type WorkLogIdParam = z.infer<typeof workLogIdParamSchema>;
export type GetWorkLogsQuery = z.infer<typeof getWorkLogsQuerySchema>;
export type BulkUpdateWorkLogsRequest = z.infer<typeof bulkUpdateWorkLogsRequestSchema>;
export type BulkDeleteWorkLogsRequest = z.infer<typeof bulkDeleteWorkLogsRequestSchema>;
export type WorkLogResponse = z.infer<typeof workLogResponseSchema>;
export type WorkLogDetailResponse = z.infer<typeof workLogDetailResponseSchema>;
