import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as analyticsApi from '../api/analytics.api';
import * as eventsApi from '../api/events.api';
import { renderAppAt } from '../test/testUtils';
import { EventItem, User } from '../types/models';

vi.mock('../api/events.api');
vi.mock('../api/analytics.api');

const adminUser: User = {
  id: 'admin-1',
  name: 'Platform Admin',
  email: 'admin@example.com',
  role: 'ADMIN',
  createdAt: new Date().toISOString(),
};

const futureDate = new Date(Date.now() + 10 * 86400000).toISOString();

const adminEvent: EventItem = {
  id: 'e-admin-1',
  eventCode: 'TECH-2026',
  name: 'Tech Conference',
  venue: 'Metro Center',
  category: 'conference',
  dateTime: futureDate,
  ticketPrice: 1299,
  availableSeats: 50,
  createdAt: futureDate,
  updatedAt: futureDate,
};

describe('Admin Dashboard & Event Management Flows', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(analyticsApi.getAnalyticsOverview).mockResolvedValue({
      totalEvents: 0,
      upcomingEvents: 0,
      totalTicketsSold: 0,
      grossBookingValue: 0,
      netConfirmedBookingValue: 0,
      cancelledBookingValue: 0,
      totalConfirmedBookings: 0,
      cancelledBookings: 0,
      revenueBasisNote: 'Snapshot note',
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
  });

  it('allows ADMIN to view events, add seats, and delete an event', async () => {
    const user = userEvent.setup();
    vi.mocked(eventsApi.listUpcomingEvents).mockResolvedValue([adminEvent]);
    vi.mocked(eventsApi.addEventSeats).mockResolvedValue({
      ...adminEvent,
      availableSeats: 75,
    });
    vi.mocked(eventsApi.deleteEvent).mockResolvedValue();

    renderAppAt(['/admin'], adminUser);

    expect(await screen.findByText('Tech Conference')).toBeInTheDocument();
    expect(screen.getByText('₹1,299.00')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /^admin$/i })).toBeInTheDocument();

    // Add Seats flow
    await user.click(screen.getByRole('button', { name: /add seats/i }));
    const seatDialog = await screen.findByRole('dialog');
    const input = within(seatDialog).getByLabelText(/seats to add/i);
    await user.clear(input);
    await user.type(input, '25');
    await user.click(within(seatDialog).getByRole('button', { name: /^add seats$/i }));

    await waitFor(() => {
      expect(eventsApi.addEventSeats).toHaveBeenCalledWith('e-admin-1', 25);
    });
    const table = screen.getByRole('table');
    expect(await within(table).findByText('75')).toBeInTheDocument();

    // Delete flow
    await user.click(screen.getByRole('button', { name: /delete/i }));
    const deleteDialog = await screen.findByRole('dialog');
    await user.click(within(deleteDialog).getByRole('button', { name: /delete event/i }));

    await waitFor(() => {
      expect(eventsApi.deleteEvent).toHaveBeenCalledWith('e-admin-1');
    });
    expect(screen.queryByText('Tech Conference')).not.toBeInTheDocument();
  });

  it('allows ADMIN to create a new event and handles duplicate eventCode errors', async () => {
    const user = userEvent.setup();
    vi.mocked(eventsApi.listUpcomingEvents).mockResolvedValue([]);
    vi.mocked(eventsApi.createEvent)
      .mockRejectedValueOnce(new Error('An event with event code "TECH-2026" already exists'))
      .mockResolvedValueOnce(adminEvent);

    renderAppAt(['/admin/events/new'], adminUser);

    expect(screen.getByLabelText(/ticket price \(₹\)/i)).toBeInTheDocument();
    await user.type(screen.getByLabelText(/event code/i), 'tech-2026');
    await user.type(screen.getByLabelText(/event name/i), 'Tech Conference');
    await user.type(screen.getByLabelText(/venue/i), 'Metro Center');
    await user.type(screen.getByLabelText(/date & time/i), '2027-05-15T18:00');
    await user.click(screen.getByRole('button', { name: /create event/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/already exists/i);

    await user.click(screen.getByRole('button', { name: /create event/i }));

    await waitFor(() => {
      expect(eventsApi.createEvent).toHaveBeenCalledTimes(2);
    });
    expect(await screen.findByRole('heading', { name: /manage events/i })).toBeInTheDocument();
  });
});
