import { z } from 'zod';

export const checkoutRequestSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date format (YYYY-MM-DD)'),
  exitTime: z.string().datetime({ offset: true, message: 'Invalid exit time format. Expected ISO 8601 datetime.' }),
});

export const attendanceProjectSchema = z.object({
  projectId: z.string().uuid(),
  projectName: z.string(),
  projectSummary: z.string(),
});

export const checkoutResponseSchema = z.object({
  entryTime: z.string(),
  exitTime: z.string(),
  workedHours: z.number(),
  projects: z.array(attendanceProjectSchema),
});

export const attendanceStatusResponseSchema = z.object({
  checkedIn: z.boolean(),
  checkedOut: z.boolean(),
  entryTime: z.string().nullable(),
  exitTime: z.string().nullable(),
  timeEntryId: z.string().uuid().nullable(),
});

export type CheckoutRequest = z.infer<typeof checkoutRequestSchema>;
export type AttendanceProject = z.infer<typeof attendanceProjectSchema>;
export type CheckoutResponse = z.infer<typeof checkoutResponseSchema>;
export type AttendanceStatusResponse = z.infer<typeof attendanceStatusResponseSchema>;
