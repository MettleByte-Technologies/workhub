import { z } from 'zod';

export const createHolidayRequestSchema = z
  .object({
    name: z.string().trim().min(1, 'Name is required').max(255, 'Name must be at most 255 characters'),
    holidayDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid holiday date format (YYYY-MM-DD)').optional(),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid start date format (YYYY-MM-DD)').optional(),
    endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid end date format (YYYY-MM-DD)').optional(),
  })
  .refine(
    (data) => !!(data.holidayDate || data.startDate),
    { message: 'Holiday date or start date is required', path: ['startDate'] }
  )
  .refine(
    (data) => {
      const start = data.startDate || data.holidayDate;
      const end = data.endDate || data.holidayDate;
      if (start && end) {
        return start <= end;
      }
      return true;
    },
    { message: 'Start date must be before or equal to end date', path: ['endDate'] }
  );

export const updateHolidayRequestSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(255, 'Name must be at most 255 characters'),
  holidayDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid holiday date format (YYYY-MM-DD)'),
});

export const holidayIdParamSchema = z.object({
  id: z.string().uuid('Invalid holiday ID format'),
});

export const getHolidaysQuerySchema = z.object({
  year: z.coerce.number().int().min(1900).max(2100).optional().nullable(),
  search: z.string().optional().nullable(),
  sortBy: z.enum(['name', 'holidayDate']).optional().nullable(),
  sortOrder: z.enum(['asc', 'desc']).optional().nullable(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

export const bulkDeleteHolidaysRequestSchema = z.object({
  ids: z.array(z.string().uuid('Invalid holiday ID format')).min(1, 'At least one holiday ID is required'),
});

export const holidayResponseSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  holidayDate: z.string(),
});

export type CreateHolidayRequest = z.infer<typeof createHolidayRequestSchema>;
export type UpdateHolidayRequest = z.infer<typeof updateHolidayRequestSchema>;
export type HolidayIdParam = z.infer<typeof holidayIdParamSchema>;
export type GetHolidaysQuery = z.infer<typeof getHolidaysQuerySchema>;
export type BulkDeleteHolidaysRequest = z.infer<typeof bulkDeleteHolidaysRequestSchema>;
export type HolidayResponse = z.infer<typeof holidayResponseSchema>;

