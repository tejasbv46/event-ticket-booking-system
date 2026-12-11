import {
  AnalyticsFilterParams,
  AnalyticsOverview,
  BookingAnalyticsSummary,
  EventAnalyticsResponse,
  RevenueAnalyticsResponse,
} from '../types/models';
import { apiClient } from './client';

function cleanFilterParams(params?: AnalyticsFilterParams): Record<string, string> {
  if (!params) return {};
  return Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== undefined && value !== '')
  ) as Record<string, string>;
}

export async function getAnalyticsOverview(
  params?: Omit<AnalyticsFilterParams, 'granularity'>
): Promise<AnalyticsOverview> {
  const { data } = await apiClient.get<{ overview: AnalyticsOverview }>(
    '/admin/analytics/overview',
    { params: cleanFilterParams(params) }
  );
  return data.overview;
}

export async function getRevenueAnalytics(
  params?: AnalyticsFilterParams
): Promise<RevenueAnalyticsResponse> {
  const { data } = await apiClient.get<RevenueAnalyticsResponse>('/admin/analytics/revenue', {
    params: cleanFilterParams(params),
  });
  return data;
}

export async function getEventAnalytics(
  params?: Omit<AnalyticsFilterParams, 'granularity'>
): Promise<EventAnalyticsResponse> {
  const { data } = await apiClient.get<EventAnalyticsResponse>('/admin/analytics/events', {
    params: cleanFilterParams(params),
  });
  return data;
}

export async function getBookingAnalytics(
  params?: Omit<AnalyticsFilterParams, 'granularity'>
): Promise<BookingAnalyticsSummary> {
  const { data } = await apiClient.get<{ bookings: BookingAnalyticsSummary }>(
    '/admin/analytics/bookings',
    { params: cleanFilterParams(params) }
  );
  return data.bookings;
}
