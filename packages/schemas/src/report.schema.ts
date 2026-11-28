import { z } from "zod"
import { decimalString } from "./common.schema"

export const GroupIntervalSchema = z.enum(["1h", "4h", "12h", "day", "all"])

export const GetReportsQuerySchema = z.object({
  from: z.coerce.date().describe("Start date and time (ISO 8601 format)"),
  to: z.coerce.date().describe("End date and time (ISO 8601 format)").optional(),
  groupBy: GroupIntervalSchema
})

export type GroupInterval = z.infer<typeof GroupIntervalSchema>
export type GetReportsQuery = z.infer<typeof GetReportsQuerySchema>

export const OrderStatsSchema = z.object({
  timestamp: z.date(),
  intervalInMinutes: z.number(),
  totalRevenue: decimalString("Total revenue"),
  totalCashRevenue: decimalString("Revenue paid by cash"),
  totalCardRevenue: decimalString("Revenue paid by card"),
  totalOrders: z.number(),
  averageCompletionTime: z.number().nullable().optional()
})

export type OrderStats = z.infer<typeof OrderStatsSchema>


export const FoodStatsSchema = z.object({
  id: z.cuid(),
  categoryStatsId: z.cuid(),
  foodId: z.cuid(),
  foodName: z.string(),
  revenue: decimalString("Revenue"),
  quantity: z.number()
})

export type FoodStats = z.infer<typeof FoodStatsSchema>

export const CategoryStatsSchema = z.object({
  id: z.cuid(),
  reportId: z.cuid(),
  categoryId: z.cuid(),
  categoryName: z.string(),
  revenue: decimalString("Revenue"),
  quantity: z.number(),
  foodStats: z.array(FoodStatsSchema)
})

export type CategoryStats = z.infer<typeof CategoryStatsSchema>

export const CashRegisterStatsSchema = z.object({
  id: z.cuid(),
  reportId: z.cuid(),
  cashRegisterId: z.cuid(),
  cashRegisterName: z.string(),
  totalRevenue: decimalString("Total revenue"),
  totalCardRevenue: decimalString("Revenue paid by card"),
  totalCashRevenue: decimalString("Revenue paid by cash")
})

export type CashRegisterStats = z.infer<typeof CashRegisterStatsSchema>

export const ReportSchema = z.object({
  id: z.cuid(),
  timestamp: z.coerce.date(),
  intervalInMinutes: z.number(),
  totalRevenue: decimalString("Total revenue"),
  totalCashRevenue: decimalString("Revenue paid by cash"),
  totalCardRevenue: decimalString("Revenue paid by card"),
  totalOrders: z.number(),
  averageCompletionTime: z.number().nullable().optional(),
  categoryStats: z.array(CategoryStatsSchema),
  cashRegisterStats: z.array(CashRegisterStatsSchema)
})

export const GeneralClosureInputSchema = z.object({
  cashRegister: z.cuid().meta({
    description: "Cash register CUID that request the general closure"
  }),
  from: z.coerce.date().optional().meta({
    description: "Start date and time of the closure (ISO 8601). If omitted, the daily closure is printed (from 7:00 AM)",
    example: "2026-07-15T18:00:00.000Z"
  }),
  to: z.coerce.date().optional().meta({
    description: "End date and time of the closure (ISO 8601). Requires from. If omitted, defaults to now",
    example: "2026-07-15T23:59:59.000Z"
  })
}).superRefine((data, ctx) => {
  if (data.to && !data.from) {
    ctx.addIssue({
      code: "custom",
      message: "from is required when to is set",
      path: ["from"],
    })
  }

  if (data.from && data.from >= (data.to ?? new Date())) {
    ctx.addIssue({
      code: "custom",
      message: data.to ? "from must be before to" : "from must be in the past",
      path: ["from"],
    })
  }
})

export type GeneralClosureInput = z.infer<typeof GeneralClosureInputSchema>

export type Report = z.infer<typeof ReportSchema>

export const GetStatsResponseSchema = z.array(ReportSchema)

export type GetStatsResponse = z.infer<typeof GetStatsResponseSchema>
