import { z } from "zod"

export const attendanceStatusResponseSchema = z.object({
  success: z.boolean(),
  data: z.object({
    checkedIn: z.boolean(),
    checkedOut: z.boolean(),
    entryTime: z.string().nullable(),
    exitTime: z.string().nullable(),
    timeEntryId: z.string().nullable(),
  }),
})

export type AttendanceStatusResponse = z.infer<typeof attendanceStatusResponseSchema>
