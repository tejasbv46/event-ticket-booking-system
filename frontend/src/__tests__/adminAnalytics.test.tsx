import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as analyticsApi from '../api/analytics.api';
import * as eventsApi from '../api/events.api';
import { renderAppAt } from '../test/testUtils';
import { User } from '../types/models';

vi.mock('../api/events.api');
vi.mock('../api/analytics.api');

const adminUser: User = {
  id: 'admin-1',
  name: 'Platform Admin',
  email: 'admin@example.com',
  role: 'ADMIN',
  createdAt: new Date().toISOString(),
};

describe('Admin Organizer Analytics Dashboard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(eventsApi.listUpcomingEvents).mockResolvedValue([]);
  });

  it('renders overview KPIs in INR, booking breakdown, popular events, and capacity utilization', async () => {
    vi.mocked(analyticsApi.getAnalyticsOverview).mockResolvedValue({
      totalEvents: 4,
      upcomingEvents: 3,
      totalTicketsSold: 120,
      grossBookingValue: 180000,
      netConfirmedBookingValue: 150000,
      cancelledBookingValue: 30000,
      totalConfirmedBookings: 32,
      cancelledBookings: 5,
      revenueBasisNote:
        'Calculated from booking-time price snapshots of confirmed bookings (excludes cancelled bookings).',
    });

    vi.mocked(analyticsApi.getRevenueAnalytics).mockResolvedValue({
      granularity: 'day',
      series: [
        {
          period: '2026-12-01',
          confirmedBookingValue: 90000,
          grossBookingValue: 105000,
          cancelledBookingValue: 15000,
          confirmedBookings: 18,
          ticketsSold: 70,
        },
        {
          period: '2026-12-02',
          confirmedBookingValue: 60000,
          grossBookingValue: 75000,
          cancelledBookingValue: 15000,
          confirmedBookings: 14,
          ticketsSold: 50,
        },
      ],
    });

    vi.mocked(analyticsApi.getEventAnalytics).mockResolvedValue({
      events: [
        {
          eventId: 'ev-1',
          eventCode: 'MUM-JAZZ',
          name: 'Mumbai Jazz Night',
          category: 'concert',
          dateTime: new Date(Date.now() + 86400000 * 5).toISOString(),
          availableSeats: 20,
          confirmedTicketsSold: 80,
          totalCapacity: 100,
          capacityUtilizationPercent: 80,
          confirmedBookingValue: 100000,
          grossBookingValue: 120000,
        },
        {
          eventId: 'ev-2',
          eventCode: 'BLR-TECH',
          name: 'Bengaluru Tech Summit',
          category: 'conference',
          dateTime: new Date(Date.now() + 86400000 * 10).toISOString(),
          availableSeats: 60,
          confirmedTicketsSold: 40,
          totalCapacity: 100,
          capacityUtilizationPercent: 40,
          confirmedBookingValue: 50000,
          grossBookingValue: 60000,
        },
      ],
      popularEvents: [
        {
          eventId: 'ev-1',
          eventCode: 'MUM-JAZZ',
          name: 'Mumbai Jazz Night',
          category: 'concert',
          dateTime: new Date(Date.now() + 86400000 * 5).toISOString(),
          availableSeats: 20,
          confirmedTicketsSold: 80,
          totalCapacity: 100,
          capacityUtilizationPercent: 80,
          confirmedBookingValue: 100000,
          grossBookingValue: 120000,
        },
      ],
    });

    vi.mocked(analyticsApi.getBookingAnalytics).mockResolvedValue({
      totalBookings: 37,
      confirmedBookings: 32,
      cancelledBookings: 5,
      confirmedTickets: 120,
      cancelledTickets: 15,
      grossBookingValue: 180000,
      netConfirmedBookingValue: 150000,
      cancelledBookingValue: 30000,
      confirmationRatePercent: 86.49,
      cancellationRatePercent: 13.51,
    });

    renderAppAt(['/admin'], adminUser);

    // 6 overview cards + INR en-IN formatting
    expect(await screen.findByText('₹1,50,000.00')).toBeInTheDocument();
    expect(screen.getByText(/₹1,80,000\.00/)).toBeInTheDocument();
    expect(screen.getByText('120')).toBeInTheDocument();
    expect(screen.getByText('32')).toBeInTheDocument();
    expect(screen.getByText('5')).toBeInTheDocument();

    // Revenue note & sections
    expect(screen.getByText(/booking-time price snapshots/i)).toBeInTheDocument();
    expect(screen.getByText(/revenue over time/i)).toBeInTheDocument();
    expect(screen.getByText(/tickets sold per event/i)).toBeInTheDocument();
    expect(screen.getByText(/most popular events/i)).toBeInTheDocument();
    expect(screen.getByText(/booking statistics/i)).toBeInTheDocument();
    expect(screen.getByText(/event capacity utilization/i)).toBeInTheDocument();

    // Event metrics & capacity
    expect(screen.getAllByText('Mumbai Jazz Night').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('80%')).toBeInTheDocument();
    expect(screen.getByText('80 / 100 seats')).toBeInTheDocument();
  });

  it('applies date-range and granularity filters to analytics queries', async () => {
    const user = userEvent.setup();

    vi.mocked(analyticsApi.getAnalyticsOverview).mockResolvedValue({
      totalEvents: 0,
      upcomingEvents: 0,
      totalTicketsSold: 0,
      grossBookingValue: 0,
      netConfirmedBookingValue: 0,
      cancelledBookingValue: 0,
      totalConfirmedBookings: 0,
      cancelledBookings: 0,
      revenueBasisNote: 'Calculated from booking-time price snapshots.',
    });
    vi.mocked(analyticsApi.getRevenueAnalytics).mockResolvedValue({
      granularity: 'day',
      series: [],
    });
    vi.mocked(analyticsApi.getEventAnalytics).mockResolvedValue({
      events: [],
      popularEvents: [],
    });
    vi.mocked(analyticsApi.getBookingAnalytics).mockResolvedValue({
      totalBookings: 0,
      confirmedBookings: 0,
      cancelledBookings: 0,
      confirmedTickets: 0,
      cancelledTickets: 0,
      grossBookingValue: 0,
      netConfirmedBookingValue: 0,
      cancelledBookingValue: 0,
      confirmationRatePercent: 0,
      cancellationRatePercent: 0,
    });

    renderAppAt(['/admin'], adminUser);

    expect(await screen.findByText(/no revenue data yet/i)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/analytics start date/i), '2026-11-01');
    await user.type(screen.getByLabelText(/analytics end date/i), '2026-11-30');
    await user.selectOptions(screen.getByLabelText(/revenue granularity/i), 'month');
    await user.click(screen.getByRole('button', { name: /apply analytics filters/i }));

    await waitFor(() => {
      expect(analyticsApi.getRevenueAnalytics).toHaveBeenLastCalledWith(
        expect.objectContaining({
          granularity: 'month',
          startDate: expect.stringContaining('2026-11-01'),
          endDate: expect.stringContaining('2026-11-30'),
        })
      );
    });
  });

  it('displays an error alert if analytics fails to load', async () => {
    vi.mocked(analyticsApi.getAnalyticsOverview).mockRejectedValue(
      new Error('Analytics service unavailable')
    );
    vi.mocked(analyticsApi.getRevenueAnalytics).mockRejectedValue(
      new Error('Analytics service unavailable')
    );
    vi.mocked(analyticsApi.getEventAnalytics).mockRejectedValue(
      new Error('Analytics service unavailable')
    );
    vi.mocked(analyticsApi.getBookingAnalytics).mockRejectedValue(
      new Error('Analytics service unavailable')
    );

    renderAppAt(['/admin'], adminUser);

    expect(await screen.findByRole('alert')).toHaveTextContent(/analytics service unavailable/i);
  });
});
