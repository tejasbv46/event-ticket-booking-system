import crypto from 'node:crypto';
import { PaymentMethod, PaymentStatus, Prisma } from '@prisma/client';
import { env } from '../config/env';
import { prisma } from '../config/prisma';
import { CreatePaymentAttemptInput } from '../schemas/payment.schema';
import { BookingDto, toBookingDto } from '../types/booking.types';
import { PaymentDto, toPaymentDto } from '../types/payment.types';
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '../utils/errors';
import { recordAuditLog } from './audit.service';
import { issueTicketsForBooking } from './ticket.service';

function generateMockTransactionRef(): string {
  return `TXN-DEMO-${crypto.randomBytes(5).toString('hex').toUpperCase()}`;
}

function getSimulatedDelayMs(): number {
  if (env.NODE_ENV === 'test' && !process.env.MOCK_PAYMENT_DELAY_MS) {
    return 5;
  }
  return env.MOCK_PAYMENT_DELAY_MS;
}

function buildSafeDisplayMeta(input: CreatePaymentAttemptInput): Prisma.InputJsonObject {
  switch (input.method) {
    case 'UPI':
      return {
        upiApp: input.demoInput.upiApp,
        upiHandle: input.demoInput.upiHandle,
      };
    case 'CARD':
      return {
        cardholderName: input.demoInput.cardholderName,
        cardBrand: input.demoInput.cardBrand,
        last4: input.demoInput.last4,
      };
    case 'NET_BANKING':
      return {
        bankCode: input.demoInput.bankCode,
        bankName: input.demoInput.bankName,
      };
  }
}

function getDeterministicDeclineReason(
  method: PaymentMethod,
  displayMeta: Record<string, unknown> | null,
  scenario?: 'AUTO' | 'DECLINE'
): string | null {
  if (scenario === 'DECLINE') {
    return 'Simulated payment decline triggered.';
  }

  if (method === 'UPI') {
    const handle = String(displayMeta?.upiHandle ?? '').toLowerCase();
    if (handle === 'decline@demoupi') {
      return 'Simulated UPI authorization was declined by demo provider.';
    }
  }

  if (method === 'CARD' && String(displayMeta?.last4 ?? '') === '0002') {
    return 'Simulated card payment declined by demo issuer.';
  }

  if (method === 'NET_BANKING' && String(displayMeta?.bankCode ?? '').toUpperCase() === 'DEMO_DECLINE') {
    return 'Simulated bank authorization declined.';
  }

  return null;
}

/**
 * Creates a PENDING mock payment attempt with server-computed INR amount and idempotency protection.
 * Never accepts card numbers, CVV, UPI PINs, or client-supplied payment amounts/statuses.
 */
export async function createPaymentAttempt(
  userId: string,
  input: CreatePaymentAttemptInput
): Promise<{ payment: PaymentDto; created: boolean }> {
  const existing = await prisma.payment.findUnique({
    where: {
      userId_idempotencyKey: {
        userId,
        idempotencyKey: input.idempotencyKey,
      },
    },
    include: { event: true },
  });

  if (existing) {
    return { payment: toPaymentDto(existing), created: false };
  }

  const event = await prisma.event.findUnique({
    where: { id: input.eventId },
  });

  if (!event) {
    throw new NotFoundError('Event not found');
  }

  if (event.dateTime <= new Date()) {
    throw new BadRequestError('Cannot initiate checkout for a past event');
  }

  if (event.availableSeats < input.tickets) {
    throw new ConflictError('Insufficient seats available');
  }

  const serverAmount = new Prisma.Decimal(event.ticketPrice.toString()).mul(input.tickets);
  const displayMeta = buildSafeDisplayMeta(input);

  try {
    const created = await prisma.$transaction(async (tx) => {
      const payment = await tx.payment.create({
        data: {
          userId,
          eventId: input.eventId,
          tickets: input.tickets,
          amount: serverAmount,
          currency: 'INR',
          method: input.method,
          status: 'PENDING',
          transactionRef: generateMockTransactionRef(),
          idempotencyKey: input.idempotencyKey,
          displayMeta,
          isSimulated: true,
        },
        include: { event: true },
      });

      await recordAuditLog(tx, {
        action: 'PAYMENT_ATTEMPT_CREATED',
        actorUserId: userId,
        entityType: 'PAYMENT',
        entityId: payment.id,
        metadata: {
          eventId: input.eventId,
          tickets: input.tickets,
          method: input.method,
          amount: Number(serverAmount),
          transactionRef: payment.transactionRef,
          isSimulated: true,
        },
      });

      return payment;
    });

    return { payment: toPaymentDto(created), created: true };
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      const raceExisting = await prisma.payment.findUnique({
        where: {
          userId_idempotencyKey: {
            userId,
            idempotencyKey: input.idempotencyKey,
          },
        },
        include: { event: true },
      });
      if (raceExisting) {
        return { payment: toPaymentDto(raceExisting), created: false };
      }
    }
    throw err;
  }
}

interface LockedPaymentRow {
  id: string;
  user_id: string;
  event_id: string;
  booking_id: string | null;
  tickets: number;
  amount: Prisma.Decimal | string | number;
  method: PaymentMethod;
  status: PaymentStatus;
  transaction_ref: string;
  display_meta: Record<string, unknown> | null;
}

interface LockedEventRow {
  id: string;
  date_time: Date;
  ticket_price: Prisma.Decimal | string | number;
  available_seats: number;
}

/**
 * Processes a PENDING mock payment server-side using PostgreSQL row-level locks.
 * Re-validates seat availability, prevents duplicate confirmations, creates the Booking +
 * QR digital tickets inside the same transaction, and marks failed attempts without deducting seats.
 */
export async function confirmMockPayment(
  userId: string,
  paymentId: string,
  scenario?: 'AUTO' | 'DECLINE'
): Promise<{ httpStatus: number; payment: PaymentDto; booking?: BookingDto }> {
  const delayMs = getSimulatedDelayMs();
  if (delayMs > 0) {
    await new Promise((resolve) => setTimeout(resolve, delayMs));
  }

  return prisma.$transaction(
    async (tx) => {
      const paymentRows = await tx.$queryRaw<LockedPaymentRow[]>`
        SELECT
          id,
          user_id,
          event_id,
          booking_id,
          tickets,
          amount,
          method,
          status,
          transaction_ref,
          display_meta
        FROM payments
        WHERE id = ${paymentId}
        FOR UPDATE
      `;

      const lockedPayment = paymentRows[0];
      if (!lockedPayment) {
        throw new NotFoundError('Payment attempt not found');
      }

      if (lockedPayment.user_id !== userId) {
        throw new ForbiddenError('You can only confirm your own payment attempts');
      }

      if (lockedPayment.status === 'SUCCESS') {
        throw new ConflictError('Payment has already been completed');
      }

      if (lockedPayment.status === 'FAILED') {
        throw new ConflictError('Payment attempt has already failed; please start a new checkout');
      }

      const declineReason = getDeterministicDeclineReason(
        lockedPayment.method,
        lockedPayment.display_meta,
        scenario
      );

      if (declineReason) {
        const failed = await tx.payment.update({
          where: { id: paymentId },
          data: {
            status: 'FAILED',
            failureReason: declineReason,
            processedAt: new Date(),
          },
          include: { event: true },
        });

        await recordAuditLog(tx, {
          action: 'PAYMENT_FAILED',
          actorUserId: userId,
          entityType: 'PAYMENT',
          entityId: paymentId,
          metadata: { reason: declineReason, transactionRef: lockedPayment.transaction_ref },
        });

        return { httpStatus: 402, payment: toPaymentDto(failed) };
      }

      const eventRows = await tx.$queryRaw<LockedEventRow[]>`
        SELECT id, date_time, ticket_price, available_seats
        FROM events
        WHERE id = ${lockedPayment.event_id}
        FOR UPDATE
      `;

      const lockedEvent = eventRows[0];
      if (!lockedEvent || new Date(lockedEvent.date_time) <= new Date()) {
        const reason = !lockedEvent
          ? 'Event is no longer available'
          : 'Event has already started';
        const failed = await tx.payment.update({
          where: { id: paymentId },
          data: {
            status: 'FAILED',
            failureReason: reason,
            processedAt: new Date(),
          },
          include: { event: true },
        });

        await recordAuditLog(tx, {
          action: 'PAYMENT_FAILED',
          actorUserId: userId,
          entityType: 'PAYMENT',
          entityId: paymentId,
          metadata: { reason, transactionRef: lockedPayment.transaction_ref },
        });

        return { httpStatus: 409, payment: toPaymentDto(failed) };
      }

      if (lockedEvent.available_seats < lockedPayment.tickets) {
        const reason = 'Insufficient seats available at confirmation';
        const failed = await tx.payment.update({
          where: { id: paymentId },
          data: {
            status: 'FAILED',
            failureReason: reason,
            processedAt: new Date(),
          },
          include: { event: true },
        });

        await recordAuditLog(tx, {
          action: 'PAYMENT_FAILED',
          actorUserId: userId,
          entityType: 'PAYMENT',
          entityId: paymentId,
          metadata: { reason, transactionRef: lockedPayment.transaction_ref },
        });

        return { httpStatus: 409, payment: toPaymentDto(failed) };
      }

      await tx.event.update({
        where: { id: lockedPayment.event_id },
        data: {
          availableSeats: {
            decrement: lockedPayment.tickets,
          },
        },
      });

      const booking = await tx.booking.create({
        data: {
          userId,
          eventId: lockedPayment.event_id,
          tickets: lockedPayment.tickets,
          totalPrice: new Prisma.Decimal(lockedPayment.amount.toString()),
          status: 'CONFIRMED',
        },
        include: {
          event: true,
        },
      });

      const issuedTickets = await issueTicketsForBooking(tx, {
        bookingId: booking.id,
        eventId: lockedPayment.event_id,
        userId,
        count: lockedPayment.tickets,
      });

      const now = new Date();
      const succeeded = await tx.payment.update({
        where: { id: paymentId },
        data: {
          status: 'SUCCESS',
          bookingId: booking.id,
          processedAt: now,
        },
        include: { event: true },
      });

      await recordAuditLog(tx, {
        action: 'PAYMENT_SUCCEEDED',
        actorUserId: userId,
        entityType: 'PAYMENT',
        entityId: paymentId,
        metadata: {
          bookingId: booking.id,
          eventId: lockedPayment.event_id,
          amount: Number(lockedPayment.amount),
          transactionRef: lockedPayment.transaction_ref,
          isSimulated: true,
        },
      });

      return {
        httpStatus: 200,
        payment: toPaymentDto(succeeded),
        booking: toBookingDto({ ...booking, payment: succeeded }, issuedTickets),
      };
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
    }
  );
}

/**
 * Lists all payment attempts belonging to the authenticated user.
 */
export async function getMyPayments(userId: string): Promise<PaymentDto[]> {
  const payments = await prisma.payment.findMany({
    where: { userId },
    include: { event: true },
    orderBy: { createdAt: 'desc' },
  });

  return payments.map((payment) => toPaymentDto(payment));
}

/**
 * Returns a single payment attempt only if owned by the authenticated user.
 */
export async function getPaymentById(userId: string, paymentId: string): Promise<PaymentDto> {
  const payment = await prisma.payment.findUnique({
    where: { id: paymentId },
    include: { event: true },
  });

  if (!payment) {
    throw new NotFoundError('Payment attempt not found');
  }

  if (payment.userId !== userId) {
    throw new ForbiddenError('You can only view your own payment details');
  }

  return toPaymentDto(payment);
}
