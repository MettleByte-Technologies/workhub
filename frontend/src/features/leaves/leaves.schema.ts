import { z } from "zod"

export const leaveFormSchema = z
  .object({
    type: z.enum(["half", "full"]),
    singleDate: z.string().optional().or(z.literal("")),
    dateRange: z
      .object({
        from: z.date().optional().nullable(),
        to: z.date().optional().nullable(),
      })
      .optional()
      .nullable(),
    reason: z.string().min(1, "Reason is required").max(1000, "Reason must be at most 1000 characters"),
  })
  .refine(
    (data) => {
      if (data.type === "half") {
        return !!data.singleDate && /^\d{4}-\d{2}-\d{2}$/.test(data.singleDate)
      }
      return !!data.dateRange?.from && !!data.dateRange?.to
    },
    {
      message: "Please select start and end dates",
      path: ["dateRange"],
    }
  )

export type LeaveFormInput = z.infer<typeof leaveFormSchema>
