import { z } from 'zod';

// --- Enums ---
const taskPriorityEnum = z.enum(['low', 'medium', 'high', 'urgent'], {
  errorMap: () => ({ message: 'Invalid priority. Must be low, medium, high, or urgent' }),
});

const taskStatusEnum = z.enum(['todo', 'in_progress', 'in_review', 'done', 'blocked'], {
  errorMap: () => ({ message: 'Invalid status. Must be todo, in_progress, in_review, done, or blocked' }),
});

// --- Param Schemas ---
export const taskIdParamSchema = z.object({
  id: z.string().uuid('Invalid task ID format'),
});

export const assigneeParamSchema = z.object({
  id: z.string().uuid('Invalid task ID format'),
  employeeId: z.string().uuid('Invalid employee ID format'),
});

export const employeeTasksParamSchema = z.object({
  employeeId: z.string().uuid('Invalid employee ID format'),
});

export const projectTasksParamSchema = z.object({
  projectId: z.string().uuid('Invalid project ID format'),
});

// --- Request Schemas ---
export const createTaskRequestSchema = z.object({
  projectId: z.string().uuid('Invalid project ID format'),
  name: z.string().min(1, 'Task name is required').max(255, 'Task name must be at most 255 characters'),
  description: z.string().max(5000, 'Description must be at most 5000 characters').optional().nullable(),
  priority: taskPriorityEnum,
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid due date format (YYYY-MM-DD)').optional().nullable(),
  assigneeIds: z.array(z.string().uuid('Invalid assignee ID format')).optional().nullable(),
});

export const updateTaskRequestSchema = z.object({
  name: z.string().min(1, 'Task name is required').max(255, 'Task name must be at most 255 characters'),
  description: z.string().max(5000, 'Description must be at most 5000 characters').optional().nullable(),
  priority: taskPriorityEnum,
  status: taskStatusEnum,
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid due date format (YYYY-MM-DD)').optional().nullable(),
});

export const updateTaskStatusRequestSchema = z.object({
  status: taskStatusEnum,
});

export const addTaskAssigneeRequestSchema = z.object({
  employeeId: z.string().uuid('Invalid employee ID format'),
});

export const updateTaskAssigneesRequestSchema = z.object({
  assigneeIds: z.array(z.string().uuid('Invalid assignee ID format')),
});

export const bulkUpdateTaskStatusRequestSchema = z.object({
  ids: z.array(z.string().uuid('Invalid task ID format')).min(1, 'At least one task ID is required'),
  status: taskStatusEnum,
});

export const bulkDeleteTasksRequestSchema = z.object({
  ids: z.array(z.string().uuid('Invalid task ID format')).min(1, 'At least one task ID is required'),
});

// --- Query Schemas ---
export const taskQuerySchema = z.object({
  projectId: z.string().uuid('Invalid project ID format').optional().nullable(),
  status: taskStatusEnum.optional().nullable(),
  priority: taskPriorityEnum.optional().nullable(),
  assigneeId: z.string().uuid('Invalid assignee ID format').optional().nullable(),
  fromDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid from date format (YYYY-MM-DD)').optional().nullable(),
  toDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid to date format (YYYY-MM-DD)').optional().nullable(),
  search: z.string().optional().nullable(),
  sortBy: z.enum(['name', 'projectName', 'status', 'priority', 'dueDate']).optional().nullable(),
  sortOrder: z.enum(['asc', 'desc']).optional().nullable(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

export const employeeTasksQuerySchema = z.object({
  status: taskStatusEnum.optional().nullable(),
  priority: taskPriorityEnum.optional().nullable(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

export const projectTasksQuerySchema = z.object({
  status: taskStatusEnum.optional().nullable(),
  priority: taskPriorityEnum.optional().nullable(),
  search: z.string().optional().nullable(),
  sortBy: z.enum(['name', 'projectName', 'status', 'priority', 'dueDate']).optional().nullable(),
  sortOrder: z.enum(['asc', 'desc']).optional().nullable(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});

// --- Response Schemas ---
export const taskAssigneeSchema = z.object({
  assigneeId: z.string().uuid(),
  employeeId: z.string().uuid(),
  firstName: z.string(),
  lastName: z.string(),
  email: z.string(),
});

export const taskListAssigneeSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  photoUrl: z.string().nullable().optional(),
});

export const taskResponseSchema = z.object({
  id: z.string().uuid(),
  projectId: z.string().uuid(),
  name: z.string(),
  description: z.string().nullable(),
  priority: z.string(),
  status: z.string(),
  dueDate: z.string().nullable(),
  assignees: z.array(taskAssigneeSchema),
});

export const taskListResponseSchema = z.object({
  id: z.string().uuid(),
  projectId: z.string().uuid(),
  projectName: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  priority: z.string(),
  status: z.string(),
  dueDate: z.string().nullable(),
  assignees: z.array(taskListAssigneeSchema),
  assigneeCount: z.number().optional(),
});

export const employeeTaskResponseSchema = z.object({
  id: z.string().uuid(),
  projectId: z.string().uuid(),
  projectName: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  priority: z.string(),
  status: z.string(),
  dueDate: z.string().nullable(),
});

export const projectTaskResponseSchema = taskListResponseSchema;

// --- Inferred Types ---
export type TaskIdParam = z.infer<typeof taskIdParamSchema>;
export type AssigneeParam = z.infer<typeof assigneeParamSchema>;
export type EmployeeTasksParam = z.infer<typeof employeeTasksParamSchema>;
export type ProjectTasksParam = z.infer<typeof projectTasksParamSchema>;

export type CreateTaskRequest = z.infer<typeof createTaskRequestSchema>;
export type UpdateTaskRequest = z.infer<typeof updateTaskRequestSchema>;
export type UpdateTaskStatusRequest = z.infer<typeof updateTaskStatusRequestSchema>;
export type AddTaskAssigneeRequest = z.infer<typeof addTaskAssigneeRequestSchema>;
export type UpdateTaskAssigneesRequest = z.infer<typeof updateTaskAssigneesRequestSchema>;
export type BulkUpdateTaskStatusRequest = z.infer<typeof bulkUpdateTaskStatusRequestSchema>;
export type BulkDeleteTasksRequest = z.infer<typeof bulkDeleteTasksRequestSchema>;

export type TaskQuery = z.infer<typeof taskQuerySchema>;
export type EmployeeTasksQuery = z.infer<typeof employeeTasksQuerySchema>;
export type ProjectTasksQuery = z.infer<typeof projectTasksQuerySchema>;

export type TaskAssignee = z.infer<typeof taskAssigneeSchema>;
export type TaskListAssignee = z.infer<typeof taskListAssigneeSchema>;
export type TaskResponse = z.infer<typeof taskResponseSchema>;
export type TaskListResponse = z.infer<typeof taskListResponseSchema>;
export type EmployeeTaskResponse = z.infer<typeof employeeTaskResponseSchema>;
export type ProjectTaskResponse = z.infer<typeof projectTaskResponseSchema>;
