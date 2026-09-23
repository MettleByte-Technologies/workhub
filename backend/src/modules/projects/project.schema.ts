import { z } from 'zod';

export const createProjectRequestSchema = z.object({
  title: z.string().min(1, 'Title is required').max(255, 'Title must be at most 255 characters'),
  description: z.string().optional().nullable(),
  colorHex: z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Invalid color format (hex code starting with # e.g. #3B82F6)').optional().nullable(),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid start date format (YYYY-MM-DD)').optional().nullable(),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid end date format (YYYY-MM-DD)').optional().nullable(),
  memberIds: z.array(z.string().uuid('Invalid member ID format')).optional().nullable(),
});

export const updateProjectRequestSchema = z.object({
  title: z.string().min(1, 'Title is required').max(255, 'Title must be at most 255 characters'),
  description: z.string().optional().nullable(),
  colorHex: z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Invalid color format (hex code starting with # e.g. #3B82F6)').optional().nullable(),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid start date format (YYYY-MM-DD)').optional().nullable(),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid end date format (YYYY-MM-DD)').optional().nullable(),
  status: z.enum(['planned', 'in_progress', 'completed', 'on_hold', 'cancelled'], {
    errorMap: () => ({ message: 'Invalid status value. Must be planned, in_progress, completed, on_hold, or cancelled' }),
  }),
  memberIds: z.array(z.string().uuid('Invalid member ID format')).optional().nullable(),
});

export const updateProjectStatusRequestSchema = z.object({
  status: z.enum(['planned', 'in_progress', 'completed', 'on_hold', 'cancelled'], {
    errorMap: () => ({ message: 'Invalid status value. Must be planned, in_progress, completed, on_hold, or cancelled' }),
  }),
});

export const projectIdParamSchema = z.object({
  id: z.string().uuid('Invalid project ID format'),
});

export const projectMemberParamSchema = z.object({
  id: z.string().uuid('Invalid project ID format'),
  employeeId: z.string().uuid('Invalid employee ID format'),
});

export const addProjectMemberRequestSchema = z.object({
  employeeId: z.string().uuid('Invalid employee ID format'),
});

export const getProjectsQuerySchema = z.object({
  status: z.enum(['planned', 'in_progress', 'completed', 'on_hold', 'cancelled']).optional().nullable(),
  search: z.string().optional().nullable(),
  employeeId: z.string().uuid('Invalid employee ID format').optional().nullable(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

export const projectMemberSchema = z.object({
  employeeId: z.string().uuid(),
  firstName: z.string(),
  lastName: z.string(),
  avatarUrl: z.string().nullable().optional(),
});

export const projectResponseSchema = z.object({
  id: z.string().uuid(),
  title: z.string(),
  description: z.string().nullable(),
  colorHex: z.string(),
  status: z.enum(['planned', 'in_progress', 'completed', 'on_hold', 'cancelled']),
  startDate: z.string().nullable(),
  endDate: z.string().nullable(),
  members: z.array(projectMemberSchema),
});

export type CreateProjectRequest = z.infer<typeof createProjectRequestSchema>;
export type UpdateProjectRequest = z.infer<typeof updateProjectRequestSchema>;
export type UpdateProjectStatusRequest = z.infer<typeof updateProjectStatusRequestSchema>;
export type ProjectIdParam = z.infer<typeof projectIdParamSchema>;
export type ProjectMemberParam = z.infer<typeof projectMemberParamSchema>;
export type AddProjectMemberRequest = z.infer<typeof addProjectMemberRequestSchema>;
export type GetProjectsQuery = z.infer<typeof getProjectsQuerySchema>;
export type ProjectResponse = z.infer<typeof projectResponseSchema>;
export type ProjectMember = z.infer<typeof projectMemberSchema>;

export const getProjectWorkLogsQuerySchema = z.object({
  employeeId: z.string().uuid('Invalid employee ID format').optional().nullable(),
  fromDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid from date format (YYYY-MM-DD)').optional().nullable(),
  toDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid to date format (YYYY-MM-DD)').optional().nullable(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

export const projectWorkLogSchema = z.object({
  workLogId: z.string().uuid(),
  logDate: z.string(),
  employeeId: z.string().uuid(),
  firstName: z.string(),
  lastName: z.string(),
  email: z.string(),
  avatarUrl: z.string().nullable().optional(),
  startTime: z.string().nullable().optional(),
  endTime: z.string().nullable().optional(),
  workedHours: z.number(),
  projectSummary: z.string(),
});

export const projectWorkLogsResponseSchema = z.object({
  workLogs: z.array(projectWorkLogSchema),
  total: z.number(),
  limit: z.number(),
  offset: z.number(),
});

export const exportProjectWorkLogsQuerySchema = z.object({
  employeeId: z.string().uuid('Invalid employee ID format').optional().nullable(),
  fromDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid from date format (YYYY-MM-DD)').optional().nullable(),
  toDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid to date format (YYYY-MM-DD)').optional().nullable(),
});

export type GetProjectWorkLogsQuery = z.infer<typeof getProjectWorkLogsQuerySchema>;
export type ExportProjectWorkLogsQuery = z.infer<typeof exportProjectWorkLogsQuerySchema>;
export type ProjectWorkLog = z.infer<typeof projectWorkLogSchema>;
export type ProjectWorkLogsResponse = z.infer<typeof projectWorkLogsResponseSchema>;

