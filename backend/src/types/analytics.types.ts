export type RevenueGranularity = 'day' | 'month';

export interface AnalyticsOverviewDto {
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

export interface RevenueSeriesPointDto {
  period: string;
  confirmedBookingValue: number;
  grossBookingValue: number;
  cancelledBookingValue: number;
  confirmedBookings: number;
  ticketsSold: number;
}

export interface RevenueAnalyticsDto {
  granularity: RevenueGranularity;
  series: RevenueSeriesPointDto[];
}

export interface EventAnalyticsItemDto {
  eventId: string;
  eventCode: string;
  name: string;
  category: string;
  dateTime: Date;
  availableSeats: number;
  confirmedTicketsSold: number;
  totalCapacity: number;
  capacityUtilizationPercent: number;
  confirmedBookingValue: number;
  grossBookingValue: number;
}

export interface EventAnalyticsResponseDto {
  events: EventAnalyticsItemDto[];
  popularEvents: EventAnalyticsItemDto[];
}

export interface BookingAnalyticsDto {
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
