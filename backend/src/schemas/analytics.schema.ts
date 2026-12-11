import { z } from 'zod';

const optionalIsoDateSchema = z.preprocess((val) => {
  if (val === undefined || val === '') return undefined;
  if (typeof val !== 'string' && !(val instanceof Date)) return Number.NaN;
  const parsed = new Date(val);
  return Number.isNaN(parsed.getTime()) ? Number.NaN : parsed;
}, z.date({ invalid_type_error: 'Invalid date filter format' }).optional());

const dateRangeFields = z.object({
  startDate: optionalIsoDateSchema,
  endDate: optionalIsoDateSchema,
});

function validateDateRange(
  data: { startDate?: Date; endDate?: Date },
  ctx: z.RefinementCtx
): void {
  if (data.startDate !== undefined && data.endDate !== undefined && data.startDate > data.endDate) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['startDate'],
      message: 'startDate cannot be after endDate',
    });
  }
}

export const analyticsDateRangeSchema = dateRangeFields.superRefine(validateDateRange);

export const revenueAnalyticsQuerySchema = dateRangeFields
  .extend({
    granularity: z.enum(['day', 'month']).default('day'),
  })
  .superRefine(validateDateRange);

export type AnalyticsDateRangeQuery = z.infer<typeof analyticsDateRangeSchema>;
export type RevenueAnalyticsQuery = z.infer<typeof revenueAnalyticsQuerySchema>;
