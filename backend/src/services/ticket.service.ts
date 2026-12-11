import crypto from 'node:crypto';
import { BookingStatus, Prisma, TicketStatus } from '@prisma/client';
import { env } from '../config/env';
import { prisma } from '../config/prisma';
import { TicketHistoryQuery } from '../schemas/ticket.schema';
import {
  DigitalTicketDto,
  IssuedTicketDto,
  ReissuedTicketDto,
  TicketHistoryItemDto,
  TicketVerificationResponseDto,
} from '../types/ticket.types';
import { ConflictError, ForbiddenError, NotFoundError } from '../utils/errors';
import { generateSecureTicketCredentials, hashTicketToken } from '../utils/ticketToken';
import { recordAuditLog } from './audit.service';

interface TicketWithRelations {
  id: string;
  ticketCode: string;
  bookingId: string;
  eventId: string;
  status: TicketStatus;
  issuedAt: Date;
  usedAt: Date | null;
  event: {
    id: string;
    eventCode: string;
    name: string;
    venue: string;
    category: string;
    dateTime: Date;
  };
  booking: {
    id: string;
    tickets: number;
    totalPrice: Prisma.Decimal;
    status: BookingStatus;
    bookedAt: Date;
  };
}

function toDigitalTicketDto(ticket: TicketWithRelations): DigitalTicketDto {
  return {
    id: ticket.id,
    ticketCode: ticket.ticketCode,
    bookingId: ticket.bookingId,
    eventId: ticket.eventId,
    status: ticket.status,
    issuedAt: ticket.issuedAt,
    usedAt: ticket.usedAt,
    event: ticket.event,
    booking: {
      id: ticket.booking.id,
      tickets: ticket.booking.tickets,
      totalPrice: Number(ticket.booking.totalPrice),
      status: ticket.booking.status,
      bookedAt: ticket.booking.bookedAt,
    },
  };
}

const SAFE_TICKET_SELECT = {
  id: true,
  ticketCode: true,
  bookingId: true,
  eventId: true,
  status: true,
  issuedAt: true,
  usedAt: true,
  event: {
    select: {
      id: true,
      eventCode: true,
      name: true,
      venue: true,
      category: true,
      dateTime: true,
    },
  },
  booking: {
    select: {
      id: true,
      tickets: true,
      totalPrice: true,
      status: true,
      bookedAt: true,
    },
  },
} as const;

/**
 * Generates and persists `count` individual digital tickets inside an active booking transaction.
 * Stores only SHA-256 token hashes in PostgreSQL and returns raw QR tokens once for initial delivery.
 */
export async function issueTicketsForBooking(
  tx: Prisma.TransactionClient,
  params: {
    bookingId: string;
    eventId: string;
    userId: string;
    count: number;
  }
): Promise<IssuedTicketDto[]> {
  const issuedAt = new Date();
  const records = Array.from({ length: params.count }, () => {
    const creds = generateSecureTicketCredentials();
    return {
      id: crypto.randomUUID(),
      ticketCode: creds.ticketCode,
      bookingId: params.bookingId,
      eventId: params.eventId,
      userId: params.userId,
      tokenHash: creds.tokenHash,
      rawToken: creds.rawToken,
      status: TicketStatus.ACTIVE,
      issuedAt,
    };
  });

  await tx.ticket.createMany({
    data: records.map((r) => ({
      id: r.id,
      ticketCode: r.ticketCode,
      bookingId: r.bookingId,
      eventId: r.eventId,
      userId: r.userId,
      tokenHash: r.tokenHash,
      status: r.status,
      issuedAt: r.issuedAt,
    })),
  });

  await recordAuditLog(tx, {
    action: 'TICKETS_ISSUED',
    actorUserId: params.userId,
    entityType: 'BOOKING',
    entityId: params.bookingId,
    metadata: {
      eventId: params.eventId,
      ticketCount: params.count,
      ticketIds: records.map((r) => r.id),
    },
  });

  return records.map((r) => ({
    id: r.id,
    ticketCode: r.ticketCode,
    status: r.status,
    issuedAt: r.issuedAt,
    qrToken: r.rawToken,
  }));
}

/**
 * Locks and invalidates all ACTIVE tickets for a cancelled booking.
 * Rejects cancellation with 409 Conflict if any ticket in the booking has already been USED.
 */
export async function invalidateTicketsForCancelledBooking(
  tx: Prisma.TransactionClient,
  params: {
    bookingId: string;
    userId: string;
  }
): Promise<void> {
  const lockedTickets = await tx.$queryRaw<Array<{ id: string; status: TicketStatus }>>`
    SELECT id, status
    FROM tickets
    WHERE booking_id = ${params.bookingId}
    FOR UPDATE
  `;

  if (lockedTickets.some((t) => t.status === 'USED')) {
    throw new ConflictError(
      'Cannot cancel booking because one or more tickets have already been checked in'
    );
  }

  if (lockedTickets.length === 0) {
    return;
  }

  await tx.ticket.updateMany({
    where: {
      bookingId: params.bookingId,
      status: 'ACTIVE',
    },
    data: {
      status: 'INVALIDATED',
    },
  });

  await recordAuditLog(tx, {
    action: 'BOOKING_TICKETS_INVALIDATED',
    actorUserId: params.userId,
    entityType: 'BOOKING',
    entityId: params.bookingId,
    metadata: {
      invalidatedCount: lockedTickets.filter((t) => t.status === 'ACTIVE').length,
    },
  });
}

/**
 * Lists all digital tickets owned by the authenticated user without exposing token hashes.
 */
export async function getMyTickets(userId: string): Promise<DigitalTicketDto[]> {
  const tickets = await prisma.ticket.findMany({
    where: { userId },
    select: SAFE_TICKET_SELECT,
    orderBy: { issuedAt: 'desc' },
  });

  return tickets.map(toDigitalTicketDto);
}

interface LockedTicketForReissue {
  id: string;
  user_id: string;
  booking_id: string;
  event_id: string;
  ticket_code: string;
  status: TicketStatus;
  booking_status: BookingStatus;
}

/**
 * Atomically rotates an ACTIVE ticket's QR token, overwriting its SHA-256 hash in PostgreSQL
 * so the previous QR token is immediately invalidated, and records an audit log entry.
 */
export async function reissueUserTicketToken(
  userId: string,
  ticketId: string
): Promise<ReissuedTicketDto> {
  return prisma.$transaction(
    async (tx) => {
      const rows = await tx.$queryRaw<LockedTicketForReissue[]>`
        SELECT
          t.id,
          t.user_id,
          t.booking_id,
          t.event_id,
          t.ticket_code,
          t.status,
          b.status AS booking_status
        FROM tickets t
        INNER JOIN bookings b ON b.id = t.booking_id
        WHERE t.id = ${ticketId}
        FOR UPDATE OF t
      `;

      const locked = rows[0];
      if (!locked) {
        throw new NotFoundError('Ticket not found');
      }

      if (locked.user_id !== userId) {
        throw new ForbiddenError('You can only reissue tokens for your own tickets');
      }

      if (locked.status === 'USED') {
        throw new ConflictError('Cannot reissue a ticket that has already been used');
      }

      if (locked.status === 'INVALIDATED' || locked.booking_status === 'CANCELLED') {
        throw new ConflictError('Cannot reissue an invalidated or cancelled ticket');
      }

      const fresh = generateSecureTicketCredentials();
      const now = new Date();

      const updated = await tx.ticket.update({
        where: { id: ticketId },
        data: {
          tokenHash: fresh.tokenHash,
          issuedAt: now,
        },
        select: SAFE_TICKET_SELECT,
      });

      await recordAuditLog(tx, {
        action: 'TICKET_REISSUED',
        actorUserId: userId,
        entityType: 'TICKET',
        entityId: ticketId,
        metadata: {
          bookingId: locked.booking_id,
          eventId: locked.event_id,
          ticketCode: locked.ticket_code,
        },
      });

      return {
        ...toDigitalTicketDto(updated),
        qrToken: fresh.rawToken,
      };
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
    }
  );
}

interface LockedTicketForVerify {
  id: string;
  ticket_code: string;
  booking_id: string;
  event_id: string;
  user_id: string;
  status: TicketStatus;
  issued_at: Date;
  used_at: Date | null;
  booking_status: BookingStatus;
  event_code: string;
  event_name: string;
  event_venue: string;
  event_category: string;
  event_date_time: Date;
}

/**
 * Verifies a QR ticket token inside an atomic PostgreSQL transaction with FOR UPDATE row locking.
 * Prevents concurrent duplicate check-ins and enforces event check-in window limits.
 */
export async function verifyAdminTicket(
  adminUserId: string,
  rawToken: string
): Promise<{ httpStatus: number; body: TicketVerificationResponseDto }> {
  const tokenHash = hashTicketToken(rawToken);

  return prisma.$transaction(
    async (tx) => {
      const rows = await tx.$queryRaw<LockedTicketForVerify[]>`
        SELECT
          t.id,
          t.ticket_code,
          t.booking_id,
          t.event_id,
          t.user_id,
          t.status,
          t.issued_at,
          t.used_at,
          b.status AS booking_status,
          e.event_code,
          e.name AS event_name,
          e.venue AS event_venue,
          e.category AS event_category,
          e.date_time AS event_date_time
        FROM tickets t
        INNER JOIN bookings b ON b.id = t.booking_id
        INNER JOIN events e ON e.id = t.event_id
        WHERE t.token_hash = ${tokenHash}
        FOR UPDATE OF t
      `;

      const locked = rows[0];
      if (!locked) {
        return {
          httpStatus: 404,
          body: {
            status: 'NOT_FOUND',
            message: 'Ticket not found.',
          },
        };
      }

      const eventSummary = {
        id: locked.event_id,
        eventCode: locked.event_code,
        name: locked.event_name,
        venue: locked.event_venue,
        category: locked.event_category,
        dateTime: new Date(locked.event_date_time),
      };

      const baseTicketSummary = {
        id: locked.id,
        ticketCode: locked.ticket_code,
        status: locked.status,
        issuedAt: new Date(locked.issued_at),
        usedAt: locked.used_at ? new Date(locked.used_at) : null,
        event: eventSummary,
      };

      if (locked.status === 'USED') {
        return {
          httpStatus: 409,
          body: {
            status: 'ALREADY_USED',
            message: 'This ticket has already been checked in.',
            ticket: baseTicketSummary,
          },
        };
      }

      if (locked.status === 'INVALIDATED' || locked.booking_status === 'CANCELLED') {
        return {
          httpStatus: 409,
          body: {
            status: 'CANCELLED',
            message: 'This ticket belongs to a cancelled booking.',
            ticket: baseTicketSummary,
          },
        };
      }

      const now = new Date();
      const eventTimeMs = new Date(locked.event_date_time).getTime();
      const earliestCheckInMs = eventTimeMs - env.TICKET_CHECKIN_EARLY_HOURS * 60 * 60 * 1000;
      const latestCheckInMs = eventTimeMs + env.TICKET_CHECKIN_LATE_HOURS * 60 * 60 * 1000;

      if (now.getTime() < earliestCheckInMs) {
        return {
          httpStatus: 400,
          body: {
            status: 'OUTSIDE_CHECKIN_WINDOW',
            message: `Check-in is not open yet. Opens ${env.TICKET_CHECKIN_EARLY_HOURS} hours before the event starts.`,
            ticket: baseTicketSummary,
          },
        };
      }

      if (now.getTime() > latestCheckInMs) {
        return {
          httpStatus: 400,
          body: {
            status: 'OUTSIDE_CHECKIN_WINDOW',
            message: `Check-in window closed ${env.TICKET_CHECKIN_LATE_HOURS} hours after the event started.`,
            ticket: baseTicketSummary,
          },
        };
      }

      const updated = await tx.ticket.update({
        where: { id: locked.id },
        data: {
          status: 'USED',
          usedAt: now,
          checkedInById: adminUserId,
        },
        select: {
          id: true,
          ticketCode: true,
          status: true,
          issuedAt: true,
          usedAt: true,
        },
      });

      await recordAuditLog(tx, {
        action: 'TICKET_VERIFIED',
        actorUserId: adminUserId,
        entityType: 'TICKET',
        entityId: locked.id,
        metadata: {
          ticketCode: locked.ticket_code,
          bookingId: locked.booking_id,
          eventId: locked.event_id,
        },
      });

      return {
        httpStatus: 200,
        body: {
          status: 'SUCCESS',
          message: 'Ticket verified successfully.',
          ticket: {
            ...updated,
            event: eventSummary,
          },
        },
      };
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
    }
  );
}

/**
 * Returns ticket check-in / verification history for administrators without exposing token hashes.
 */
export async function getTicketVerificationHistory(
  query: TicketHistoryQuery = {}
): Promise<TicketHistoryItemDto[]> {
  const statusFilter = query.status ?? 'USED';

  const rows = await prisma.ticket.findMany({
    where: {
      status: statusFilter,
      ...(query.eventId ? { eventId: query.eventId } : {}),
    },
    select: {
      id: true,
      ticketCode: true,
      status: true,
      issuedAt: true,
      usedAt: true,
      event: {
        select: {
          id: true,
          eventCode: true,
          name: true,
          venue: true,
          category: true,
          dateTime: true,
        },
      },
      user: {
        select: {
          id: true,
          name: true,
          email: true,
        },
      },
      checkedInBy: {
        select: {
          id: true,
          name: true,
          email: true,
        },
      },
    },
    orderBy: [{ usedAt: 'desc' }, { issuedAt: 'desc' }],
  });

  return rows.map((row) => ({
    id: row.id,
    ticketCode: row.ticketCode,
    status: row.status,
    issuedAt: row.issuedAt,
    usedAt: row.usedAt,
    event: row.event,
    holder: row.user,
    checkedInBy: row.checkedInBy,
  }));
}
