export type Role = 'USER' | 'ADMIN';

export type BookingStatus = 'CONFIRMED' | 'CANCELLED';

export type PaymentMethod = 'UPI' | 'CARD' | 'NET_BANKING';

export type PaymentStatus = 'PENDING' | 'SUCCESS' | 'FAILED';

export interface PaymentSummary {
  id: string;
  method: PaymentMethod;
  status: PaymentStatus;
  transactionRef: string;
  amount: number;
  currency?: string;
  isSimulated: boolean;
  processedAt: string | null;
  displayMeta?: Record<string, unknown> | null;
}

export interface PaymentAttemptItem extends PaymentSummary {
  userId: string;
  eventId: string;
  bookingId: string | null;
  tickets: number;
  failureReason: string | null;
  createdAt: string;
  event?: {
    id: string;
    eventCode: string;
    name: string;
    venue: string;
    dateTime: string;
  };
}

export type CreatePaymentAttemptPayload =
  | {
      eventId: string;
      tickets: number;
      method: 'UPI';
      idempotencyKey: string;
      demoInput: { upiApp: string; upiHandle: string };
    }
  | {
      eventId: string;
      tickets: number;
      method: 'CARD';
      idempotencyKey: string;
      demoInput: { cardholderName: string; cardBrand: string; last4: string };
    }
  | {
      eventId: string;
      tickets: number;
      method: 'NET_BANKING';
      idempotencyKey: string;
      demoInput: { bankCode: string; bankName: string };
    };

export interface ConfirmPaymentResponse {
  payment: PaymentAttemptItem;
  booking?: BookingItem;
}

export type TicketStatus = 'ACTIVE' | 'USED' | 'INVALIDATED';

export interface IssuedTicketItem {
  id: string;
  ticketCode: string;
  status: TicketStatus;
  issuedAt: string;
  qrToken: string;
}

export interface DigitalTicketItem {
  id: string;
  ticketCode: string;
  bookingId: string;
  eventId: string;
  status: TicketStatus;
  issuedAt: string;
  usedAt: string | null;
  event?: {
    id: string;
    eventCode: string;
    name: string;
    venue: string;
    category: string;
    dateTime: string;
  };
  booking?: {
    id: string;
    tickets: number;
    totalPrice: number;
    status: BookingStatus;
    bookedAt: string;
  };
}

export interface ReissuedTicketItem extends DigitalTicketItem {
  qrToken: string;
}

export type TicketVerificationStatus =
  | 'SUCCESS'
  | 'ALREADY_USED'
  | 'CANCELLED'
  | 'OUTSIDE_CHECKIN_WINDOW'
  | 'NOT_FOUND'
  | 'INVALID';

export interface TicketVerificationResponse {
  status: TicketVerificationStatus;
  message: string;
  ticket?: {
    id: string;
    ticketCode: string;
    status: TicketStatus;
    issuedAt: string;
    usedAt: string | null;
    event?: {
      id: string;
      eventCode: string;
      name: string;
      venue: string;
      dateTime: string;
    };
  };
}

export interface TicketHistoryItem {
  id: string;
  ticketCode: string;
  status: TicketStatus;
  issuedAt: string;
  usedAt: string | null;
  event: {
    id: string;
    eventCode: string;
    name: string;
    venue: string;
    dateTime: string;
  };
  holder: {
    id: string;
    name: string;
    email: string;
  };
  checkedInBy: {
    id: string;
    name: string;
    email: string;
  } | null;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  createdAt: string;
}

export interface EventItem {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  ticketPrice: number;
  availableSeats: number;
  imageUrl?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface BookingItem {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  totalPrice: number;
  status: BookingStatus;
  bookedAt: string;
  cancelledAt: string | null;
  event?: EventItem;
  issuedTickets?: IssuedTicketItem[];
  payment?: PaymentSummary | null;
}

export interface SearchEventsParams {
  q?: string;
  name?: string;
  venue?: string;
  category?: string;
  startDate?: string;
  endDate?: string;
  minPrice?: number;
  maxPrice?: number;
}

export interface EventMutationPayload {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  ticketPrice: number;
  availableSeats: number;
  imageUrl?: string | null;
}

export type RevenueGranularity = 'day' | 'month';

export interface AnalyticsFilterParams {
  startDate?: string;
  endDate?: string;
  granularity?: RevenueGranularity;
}

export interface AnalyticsOverview {
  totalEvents: number;
  upcomingEvents: number;
  totalTicketsSold: number;
  grossBookingValue: number;
  netConfirmedBookingValue: number;
  cancelledBookingValue: number;
  totalConfirmedBookings: number;
  cancelledBookings: number;
  revenueBasisNote: string;
}

export interface RevenueSeriesPoint {
  period: string;
  confirmedBookingValue: number;
  grossBookingValue: number;
  cancelledBookingValue: number;
  confirmedBookings: number;
  ticketsSold: number;
}

export interface RevenueAnalyticsResponse {
  granularity: RevenueGranularity;
  series: RevenueSeriesPoint[];
}

export interface EventAnalyticsItem {
  eventId: string;
  eventCode: string;
  name: string;
  category: string;
  dateTime: string;
  availableSeats: number;
  confirmedTicketsSold: number;
  totalCapacity: number;
  capacityUtilizationPercent: number;
  confirmedBookingValue: number;
  grossBookingValue: number;
}

export interface EventAnalyticsResponse {
  events: EventAnalyticsItem[];
  popularEvents: EventAnalyticsItem[];
}

export interface BookingAnalyticsSummary {
  totalBookings: number;
  confirmedBookings: number;
  cancelledBookings: number;
  confirmedTickets: number;
  cancelledTickets: number;
  grossBookingValue: number;
  netConfirmedBookingValue: number;
  cancelledBookingValue: number;
  confirmationRatePercent: number;
  cancellationRatePercent: number;
}
