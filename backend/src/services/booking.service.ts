import { BookingStatus, Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import { BookingDto, toBookingDto } from '../types/booking.types';
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '../utils/errors';
import {
  invalidateTicketsForCancelledBooking,
  issueTicketsForBooking,
} from './ticket.service';

interface LockedEventRow {
  id: string;
  date_time: Date;
  ticket_price: Prisma.Decimal | string | number;
  available_seats: number;
}

interface LockedBookingRow {
  id: string;
  user_id: string;
  event_id: string;
  tickets: number;
  status: BookingStatus;
}

/**
 * Acquires a PostgreSQL row-level FOR UPDATE lock on an event inside a transaction.
 */
async function lockEventRow(
  tx: Prisma.TransactionClient,
  eventId: string,
  notFoundMessage = 'Event not found'
): Promise<LockedEventRow> {
  const rows = await tx.$queryRaw<LockedEventRow[]>`
    SELECT id, date_time, ticket_price, available_seats
    FROM events
    WHERE id = ${eventId}
    FOR UPDATE
  `;

  const event = rows[0];
  if (!event) {
    throw new NotFoundError(notFoundMessage);
  }
  return event;
}

/**
 * Books tickets for an event inside an atomic PostgreSQL transaction.
 * Locks the target event row with SELECT ... FOR UPDATE to serialize concurrent
 * seat checks and prevent overselling.
 */
export async function bookEventTickets(
  userId: string,
  eventId: string,
  tickets: number
): Promise<BookingDto> {
  return prisma.$transaction(
    async (tx) => {
      const event = await lockEventRow(tx, eventId);

      if (new Date(event.date_time) <= new Date()) {
        throw new BadRequestError('Cannot book tickets for a past event');
      }

      if (event.available_seats < tickets) {
        throw new ConflictError('Insufficient seats available');
      }

      const totalPrice = new Prisma.Decimal(event.ticket_price.toString()).mul(tickets);

      await tx.event.update({
        where: { id: eventId },
        data: {
          availableSeats: {
            decrement: tickets,
          },
        },
      });

      const booking = await tx.booking.create({
        data: {
          userId,
          eventId,
          tickets,
          totalPrice,
          status: 'CONFIRMED',
        },
        include: {
          event: true,
        },
      });

      const issuedTickets = await issueTicketsForBooking(tx, {
        bookingId: booking.id,
        eventId,
        userId,
        count: tickets,
      });

      return toBookingDto(booking, issuedTickets);
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
    }
  );
}

/**
 * Returns all bookings belonging to the authenticated user, including event details.
 */
export async function getUserBookings(userId: string): Promise<BookingDto[]> {
  const bookings = await prisma.booking.findMany({
    where: { userId },
    include: { event: true, payment: true },
    orderBy: { bookedAt: 'desc' },
  });

  return bookings.map((booking) => toBookingDto(booking));
}

/**
 * Cancels a user's confirmed booking inside an atomic transaction.
 * Locks the booking row and its event row with SELECT ... FOR UPDATE to prevent
 * duplicate cancellation or double seat restoration under concurrent requests.
 */
export async function cancelUserBooking(userId: string, bookingId: string): Promise<BookingDto> {
  return prisma.$transaction(
    async (tx) => {
      const bookingRows = await tx.$queryRaw<LockedBookingRow[]>`
        SELECT id, user_id, event_id, tickets, status
        FROM bookings
        WHERE id = ${bookingId}
        FOR UPDATE
      `;

      const booking = bookingRows[0];
      if (!booking) {
        throw new NotFoundError('Booking not found');
      }

      if (booking.user_id !== userId) {
        throw new ForbiddenError('You can only cancel your own bookings');
      }

      if (booking.status === 'CANCELLED') {
        throw new ConflictError('Booking is already cancelled');
      }

      const event = await lockEventRow(tx, booking.event_id, 'Associated event not found');

      if (new Date(event.date_time) <= new Date()) {
        throw new BadRequestError('Cannot cancel booking after the event has started');
      }

      await invalidateTicketsForCancelledBooking(tx, {
        bookingId,
        userId,
      });

      const updatedBooking = await tx.booking.update({
        where: { id: bookingId },
        data: {
          status: 'CANCELLED',
          cancelledAt: new Date(),
        },
      });

      const updatedEvent = await tx.event.update({
        where: { id: booking.event_id },
        data: {
          availableSeats: {
            increment: booking.tickets,
          },
        },
      });

      return toBookingDto({ ...updatedBooking, event: updatedEvent });
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
    }
  );
}
