import { BookingStatus, Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import { AnalyticsDateRangeQuery, RevenueAnalyticsQuery } from '../schemas/analytics.schema';
import {
  AnalyticsOverviewDto,
  BookingAnalyticsDto,
  EventAnalyticsItemDto,
  EventAnalyticsResponseDto,
  RevenueAnalyticsDto,
} from '../types/analytics.types';

const REVENUE_BASIS_NOTE =
  'Calculated from booking-time price snapshots of confirmed bookings (excludes cancelled bookings; represents booking value, not settled payment cash).';

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function buildBookedAtWhere(query: AnalyticsDateRangeQuery): Prisma.BookingWhereInput {
  if (!query.startDate && !query.endDate) {
    return {};
  }

  return {
    bookedAt: {
      ...(query.startDate ? { gte: query.startDate } : {}),
      ...(query.endDate ? { lte: query.endDate } : {}),
    },
  };
}

function buildBookedAtSqlFilter(query: AnalyticsDateRangeQuery, alias = 'b'): Prisma.Sql {
  const col = Prisma.raw(`${alias}.booked_at`);
  if (query.startDate && query.endDate) {
    return Prisma.sql`${col} >= ${query.startDate} AND ${col} <= ${query.endDate}`;
  }
  if (query.startDate) {
    return Prisma.sql`${col} >= ${query.startDate}`;
  }
  if (query.endDate) {
    return Prisma.sql`${col} <= ${query.endDate}`;
  }
  return Prisma.sql`TRUE`;
}

interface GroupedBookingRow {
  status: BookingStatus;
  _count: { _all: number };
  _sum: { tickets: number | null; totalPrice: Prisma.Decimal | null };
}

function summarizeBookingGroups(groups: GroupedBookingRow[]) {
  const byStatus = new Map(groups.map((g) => [g.status, g]));
  const confirmed = byStatus.get('CONFIRMED');
  const cancelled = byStatus.get('CANCELLED');

  const confirmedBookings = confirmed?._count._all ?? 0;
  const cancelledBookings = cancelled?._count._all ?? 0;
  const confirmedTickets = confirmed?._sum.tickets ?? 0;
  const cancelledTickets = cancelled?._sum.tickets ?? 0;
  const netConfirmedBookingValue = round2(Number(confirmed?._sum.totalPrice ?? 0));
  const cancelledBookingValue = round2(Number(cancelled?._sum.totalPrice ?? 0));
  const grossBookingValue = round2(netConfirmedBookingValue + cancelledBookingValue);

  return {
    totalBookings: confirmedBookings + cancelledBookings,
    confirmedBookings,
    cancelledBookings,
    confirmedTickets,
    cancelledTickets,
    netConfirmedBookingValue,
    cancelledBookingValue,
    grossBookingValue,
  };
}

export async function getAnalyticsOverview(
  query: AnalyticsDateRangeQuery = {}
): Promise<AnalyticsOverviewDto> {
  return prisma.$transaction(
    async (tx) => {
      const now = new Date();
      const [totalEvents, upcomingEvents, bookingGroups] = await Promise.all([
        tx.event.count(),
        tx.event.count({ where: { dateTime: { gt: now } } }),
        tx.booking.groupBy({
          by: ['status'],
          where: buildBookedAtWhere(query),
          _count: { _all: true },
          _sum: { tickets: true, totalPrice: true },
        }),
      ]);

      const summary = summarizeBookingGroups(bookingGroups);

      return {
        totalEvents,
        upcomingEvents,
        totalTicketsSold: summary.confirmedTickets,
        grossBookingValue: summary.grossBookingValue,
        netConfirmedBookingValue: summary.netConfirmedBookingValue,
        cancelledBookingValue: summary.cancelledBookingValue,
        totalConfirmedBookings: summary.confirmedBookings,
        cancelledBookings: summary.cancelledBookings,
        revenueBasisNote: REVENUE_BASIS_NOTE,
      };
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
    }
  );
}

interface RawRevenueRow {
  period: string;
  confirmed_booking_value: Prisma.Decimal | string | number;
  gross_booking_value: Prisma.Decimal | string | number;
  cancelled_booking_value: Prisma.Decimal | string | number;
  confirmed_bookings: bigint | number;
  tickets_sold: bigint | number;
}

export async function getRevenueAnalytics(
  query: RevenueAnalyticsQuery
): Promise<RevenueAnalyticsDto> {
  const truncUnit = query.granularity === 'month' ? Prisma.sql`'month'` : Prisma.sql`'day'`;
  const formatPattern =
    query.granularity === 'month' ? Prisma.sql`'YYYY-MM'` : Prisma.sql`'YYYY-MM-DD'`;
  const dateCondition = buildBookedAtSqlFilter(query, 'b');

  const rows = await prisma.$queryRaw<RawRevenueRow[]>`
    SELECT
      TO_CHAR(DATE_TRUNC(${truncUnit}, b.booked_at AT TIME ZONE 'UTC'), ${formatPattern}) AS period,
      COALESCE(SUM(CASE WHEN b.status = 'CONFIRMED' THEN b.total_price ELSE 0 END), 0) AS confirmed_booking_value,
      COALESCE(SUM(b.total_price), 0) AS gross_booking_value,
      COALESCE(SUM(CASE WHEN b.status = 'CANCELLED' THEN b.total_price ELSE 0 END), 0) AS cancelled_booking_value,
      COUNT(*) FILTER (WHERE b.status = 'CONFIRMED') AS confirmed_bookings,
      COALESCE(SUM(CASE WHEN b.status = 'CONFIRMED' THEN b.tickets ELSE 0 END), 0) AS tickets_sold
    FROM bookings b
    WHERE ${dateCondition}
    GROUP BY 1
    ORDER BY 1 ASC
  `;

  return {
    granularity: query.granularity,
    series: rows.map((row) => ({
      period: row.period,
      confirmedBookingValue: round2(Number(row.confirmed_booking_value)),
      grossBookingValue: round2(Number(row.gross_booking_value)),
      cancelledBookingValue: round2(Number(row.cancelled_booking_value)),
      confirmedBookings: Number(row.confirmed_bookings),
      ticketsSold: Number(row.tickets_sold),
    })),
  };
}

interface RawEventAnalyticsRow {
  event_id: string;
  event_code: string;
  name: string;
  category: string;
  date_time: Date;
  available_seats: number;
  all_time_confirmed_tickets: bigint | number;
  confirmed_tickets_sold: bigint | number;
  confirmed_booking_value: Prisma.Decimal | string | number;
  gross_booking_value: Prisma.Decimal | string | number;
}

export async function getEventAnalytics(
  query: AnalyticsDateRangeQuery = {}
): Promise<EventAnalyticsResponseDto> {
  const dateCondition = buildBookedAtSqlFilter(query, 'b');

  const rows = await prisma.$queryRaw<RawEventAnalyticsRow[]>`
    SELECT
      e.id AS event_id,
      e.event_code,
      e.name,
      e.category,
      e.date_time,
      e.available_seats,
      COALESCE(SUM(CASE WHEN b.status = 'CONFIRMED' THEN b.tickets ELSE 0 END), 0) AS all_time_confirmed_tickets,
      COALESCE(SUM(CASE WHEN b.status = 'CONFIRMED' AND ${dateCondition} THEN b.tickets ELSE 0 END), 0) AS confirmed_tickets_sold,
      COALESCE(SUM(CASE WHEN b.status = 'CONFIRMED' AND ${dateCondition} THEN b.total_price ELSE 0 END), 0) AS confirmed_booking_value,
      COALESCE(SUM(CASE WHEN ${dateCondition} THEN b.total_price ELSE 0 END), 0) AS gross_booking_value
    FROM events e
    LEFT JOIN bookings b ON b.event_id = e.id
    GROUP BY e.id, e.event_code, e.name, e.category, e.date_time, e.available_seats
    ORDER BY e.date_time ASC
  `;

  const events: EventAnalyticsItemDto[] = rows.map((row) => {
    const availableSeats = Number(row.available_seats);
    const allTimeConfirmed = Number(row.all_time_confirmed_tickets);
    const confirmedTicketsSold = Number(row.confirmed_tickets_sold);
    const totalCapacity = availableSeats + allTimeConfirmed;
    const capacityUtilizationPercent =
      totalCapacity > 0 ? round2((allTimeConfirmed / totalCapacity) * 100) : 0;

    return {
      eventId: row.event_id,
      eventCode: row.event_code,
      name: row.name,
      category: row.category,
      dateTime: new Date(row.date_time),
      availableSeats,
      confirmedTicketsSold,
      totalCapacity,
      capacityUtilizationPercent,
      confirmedBookingValue: round2(Number(row.confirmed_booking_value)),
      grossBookingValue: round2(Number(row.gross_booking_value)),
    };
  });

  const popularEvents = [...events].sort((a, b) => {
    if (b.confirmedTicketsSold !== a.confirmedTicketsSold) {
      return b.confirmedTicketsSold - a.confirmedTicketsSold;
    }
    if (b.confirmedBookingValue !== a.confirmedBookingValue) {
      return b.confirmedBookingValue - a.confirmedBookingValue;
    }
    return a.name.localeCompare(b.name);
  });

  return { events, popularEvents };
}

export async function getBookingAnalytics(
  query: AnalyticsDateRangeQuery = {}
): Promise<BookingAnalyticsDto> {
  return prisma.$transaction(
    async (tx) => {
      const bookingGroups = await tx.booking.groupBy({
        by: ['status'],
        where: buildBookedAtWhere(query),
        _count: { _all: true },
        _sum: { tickets: true, totalPrice: true },
      });

      const summary = summarizeBookingGroups(bookingGroups);
      const confirmationRatePercent =
        summary.totalBookings > 0
          ? round2((summary.confirmedBookings / summary.totalBookings) * 100)
          : 0;
      const cancellationRatePercent =
        summary.totalBookings > 0
          ? round2((summary.cancelledBookings / summary.totalBookings) * 100)
          : 0;

      return {
        ...summary,
        confirmationRatePercent,
        cancellationRatePercent,
      };
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
    }
  );
}
