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

export const importLeavesStartSchema = z.object({
  fileKey: z.string().min(1, 'File key is required'),
  mappings: z.object({
    email: z.string().min(1, 'Email column mapping is required'),
    fromDate: z.string().min(1, 'From Date column mapping is required'),
    toDate: z.string().min(1, 'To Date column mapping is required'),
    totalDays: z.string().optional().nullable(),
    reason: z.string().optional().nullable(),
  }),
});

export type ImportLeavesStartRequest = z.infer<typeof importLeavesStartSchema>;
