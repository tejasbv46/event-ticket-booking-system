import { z } from 'zod';

const isoDateTimeSchema = z.preprocess(
  (val) => {
    if (typeof val !== 'string' && !(val instanceof Date)) {
      return undefined;
    }
    const parsed = new Date(val);
    return Number.isNaN(parsed.getTime()) ? undefined : parsed;
  },
  z.date({ required_error: 'Valid dateTime is required', invalid_type_error: 'Valid dateTime is required' })
);

const optionalImageUrlSchema = z.preprocess((val) => {
  if (val === undefined || val === null) return undefined;
  if (typeof val === 'string' && val.trim() === '') return null;
  return typeof val === 'string' ? val.trim() : val;
}, z.string().max(500).refine((v) => v.startsWith('/') || /^https?:\/\//i.test(v), {
  message: 'imageUrl must start with http://, https://, or /',
}).nullable().optional());

export const createEventSchema = z.object({
  eventCode: z.string().trim().min(1, 'Event code is required').max(50).transform((v) => v.toUpperCase()),
  name: z.string().trim().min(1, 'Event name is required').max(150),
  venue: z.string().trim().min(1, 'Venue is required').max(150),
  category: z.string().trim().min(1, 'Category is required').max(80),
  dateTime: isoDateTimeSchema,
  ticketPrice: z.number().finite().min(0, 'Ticket price must be non-negative'),
  availableSeats: z.number().int('Available seats must be a whole number').min(0, 'Available seats cannot be negative'),
  imageUrl: optionalImageUrlSchema,
});

const optionalQueryDate = z.preprocess((val) => {
  if (val === undefined || val === '') return undefined;
  return val;
}, isoDateTimeSchema.optional());

const optionalQueryPrice = z.preprocess((val) => {
  if (val === undefined || val === '') return undefined;
  const num = Number(val);
  return Number.isFinite(num) ? num : Number.NaN;
}, z.number().finite('Price filter must be a valid number').min(0, 'Price filter cannot be negative').optional());

export const searchEventsSchema = z
  .object({
    q: z.string().trim().min(1).optional(),
    name: z.string().trim().min(1).optional(),
    venue: z.string().trim().min(1).optional(),
    category: z.string().trim().min(1).optional(),
    startDate: optionalQueryDate,
    endDate: optionalQueryDate,
    minPrice: optionalQueryPrice,
    maxPrice: optionalQueryPrice,
  })
  .superRefine((data, ctx) => {
    if (data.minPrice !== undefined && data.maxPrice !== undefined && data.minPrice > data.maxPrice) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['minPrice'],
        message: 'minPrice cannot exceed maxPrice',
      });
    }
    if (data.startDate !== undefined && data.endDate !== undefined && data.startDate > data.endDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['startDate'],
        message: 'startDate cannot be after endDate',
      });
    }
  });

export const eventIdParamSchema = z.object({
  id: z.string().uuid('Invalid event ID'),
});

export const updateEventSchema = createEventSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

export const addSeatsSchema = z.object({
  seats: z.number().int('Seats must be a whole number').min(1, 'Seats to add must be at least 1'),
});

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type AddSeatsInput = z.infer<typeof addSeatsSchema>;
export type SearchEventsQuery = z.infer<typeof searchEventsSchema>;
