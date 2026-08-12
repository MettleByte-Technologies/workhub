import { z } from 'zod';

export const componentCategorySchema = z.enum(['addition', 'deduction']);
export const componentScheduleSchema = z.enum(['every_month', 'annual']);

export const salaryComponentSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1, 'Name is required').max(100),
  category: componentCategorySchema,
  schedule: componentScheduleSchema,
  releaseMonth: z.number().int().min(1).max(12).nullable(),
  isActive: z.boolean(),
  isInformational: z.boolean(),
  isBasic: z.boolean(),
});

export const createSalaryComponentRequestSchema = z.object({
  name: z.string().min(1, 'Name is required').max(100),
  category: componentCategorySchema,
  schedule: componentScheduleSchema,
  releaseMonth: z.coerce.number().int().min(1).max(12).optional().nullable(),
  isInformational: z.boolean(),
  isBasic: z.boolean().default(false),
});

export const updateSalaryComponentRequestSchema = z.object({
  name: z.string().min(1, 'Name is required').max(100),
  category: componentCategorySchema,
  schedule: componentScheduleSchema,
  releaseMonth: z.coerce.number().int().min(1).max(12).optional().nullable(),
  isActive: z.boolean(),
  isInformational: z.boolean(),
  isBasic: z.boolean(),
});

export const salaryComponentIdParamSchema = z.object({
  id: z.string().uuid('Invalid ID format'),
});

export const salaryComponentResponseSchema = salaryComponentSchema;

export type SalaryComponent = z.infer<typeof salaryComponentSchema>;
export type CreateSalaryComponentRequest = z.infer<typeof createSalaryComponentRequestSchema>;
export type UpdateSalaryComponentRequest = z.infer<typeof updateSalaryComponentRequestSchema>;
export type SalaryComponentIdParam = z.infer<typeof salaryComponentIdParamSchema>;
