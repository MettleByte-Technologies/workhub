import { z } from "zod"

export const holidayFormSchema = z
  .object({
    mode: z.enum(["single", "range"]),
    name: z.string().trim().min(1, "Holiday title is required").max(255, "Holiday title must be at most 255 characters"),
    holidayDate: z.string().optional(),
    startDate: z.string().optional(),
    endDate: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.mode === "single") {
      if (!data.holidayDate || !/^\d{4}-\d{2}-\d{2}$/.test(data.holidayDate)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Please select a holiday date",
          path: ["holidayDate"],
        })
      }
    } else {
      if (!data.startDate || !/^\d{4}-\d{2}-\d{2}$/.test(data.startDate)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Please select a start date",
          path: ["startDate"],
        })
      }
      if (!data.endDate || !/^\d{4}-\d{2}-\d{2}$/.test(data.endDate)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Please select an end date",
          path: ["endDate"],
        })
      }
      if (data.startDate && data.endDate && data.startDate > data.endDate) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "End date must be on or after start date",
          path: ["endDate"],
        })
      }
    }
  })

export type HolidayFormInput = z.infer<typeof holidayFormSchema>

