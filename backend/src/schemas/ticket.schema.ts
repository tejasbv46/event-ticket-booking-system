import { z } from 'zod';

export const ticketIdParamSchema = z.object({
  id: z.string().uuid('Invalid ticket ID'),
});

export const verifyTicketSchema = z.object({
  token: z.string().trim().min(1, 'Invalid ticket.'),
});

export const ticketHistoryQuerySchema = z.object({
  eventId: z.string().uuid('Invalid event ID').optional(),
  status: z.enum(['ACTIVE', 'USED', 'INVALIDATED']).optional(),
});

export type VerifyTicketInput = z.infer<typeof verifyTicketSchema>;
export type TicketHistoryQuery = z.infer<typeof ticketHistoryQuerySchema>;
