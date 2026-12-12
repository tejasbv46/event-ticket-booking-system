import { z } from 'zod';

const upiDemoInputSchema = z
  .object({
    upiApp: z.string().trim().min(1, 'UPI app is required').max(40),
    upiHandle: z
      .string()
      .trim()
      .min(3, 'Demo UPI ID must be at least 3 characters')
      .max(80)
      .regex(/^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+$/, 'Enter a valid demo UPI ID (e.g., name@upi)'),
  })
  .strict();

const cardDemoInputSchema = z
  .object({
    cardholderName: z.string().trim().min(2, 'Cardholder name is required').max(80),
    cardBrand: z.string().trim().min(1).max(30).default('Demo Card'),
    last4: z.string().regex(/^\d{4}$/, 'Only the last 4 digits of a demo card may be submitted'),
  })
  .strict();

const netBankingDemoInputSchema = z
  .object({
    bankCode: z.string().trim().min(2, 'Bank code is required').max(30),
    bankName: z.string().trim().min(2, 'Bank name is required').max(80),
  })
  .strict();

const baseAttemptFields = {
  eventId: z.string().uuid('Invalid event ID'),
  tickets: z.number().int('Tickets must be a whole number').min(1, 'At least 1 ticket is required'),
  idempotencyKey: z
    .string()
    .trim()
    .min(4, 'Idempotency key is required')
    .max(100),
};

export const createPaymentAttemptSchema = z.discriminatedUnion('method', [
  z
    .object({
      ...baseAttemptFields,
      method: z.literal('UPI'),
      demoInput: upiDemoInputSchema,
    })
    .strict(),
  z
    .object({
      ...baseAttemptFields,
      method: z.literal('CARD'),
      demoInput: cardDemoInputSchema,
    })
    .strict(),
  z
    .object({
      ...baseAttemptFields,
      method: z.literal('NET_BANKING'),
      demoInput: netBankingDemoInputSchema,
    })
    .strict(),
]);

export const paymentIdParamSchema = z.object({
  id: z.string().uuid('Invalid payment ID'),
});

export const confirmPaymentSchema = z
  .object({
    scenario: z.enum(['AUTO', 'DECLINE']).optional(),
  })
  .strict();

export type CreatePaymentAttemptInput = z.infer<typeof createPaymentAttemptSchema>;
export type ConfirmPaymentInput = z.infer<typeof confirmPaymentSchema>;
