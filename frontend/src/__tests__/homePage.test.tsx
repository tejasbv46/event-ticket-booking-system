import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as eventsApi from '../api/events.api';
import { renderAppAt } from '../test/testUtils';
import { EventItem, User } from '../types/models';

vi.mock('../api/events.api');

const regularUser: User = {
  id: 'u-1',
  name: 'Alice',
  email: 'alice@example.com',
  role: 'USER',
  createdAt: new Date().toISOString(),
};

const futureDate = new Date(Date.now() + 7 * 86400000).toISOString();

const liveEvent: EventItem = {
  id: 'live-1',
  eventCode: 'LIVE-IND-01',
  name: 'Live Bengaluru Indie Showcase',
  venue: 'Indiranagar Club, Bengaluru',
  category: 'concert',
  dateTime: futureDate,
  ticketPrice: 1199,
  availableSeats: 24,
  imageUrl: '/posters/indie-acoustic.jpg',
  createdAt: futureDate,
  updatedAt: futureDate,
};

describe('StagePass Editorial Homepage (/)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(eventsApi.listUpcomingEvents).mockResolvedValue([liveEvent]);
    vi.mocked(eventsApi.searchEvents).mockResolvedValue([liveEvent]);
  });

  it('renders announcement bar, navigation, hero search, sample preview events, categories, FAQ accordion, and footer for guests', async () => {
    const user = userEvent.setup();
    renderAppAt(['/']);

    // Announcement bar & Hero
    expect(screen.getByText(/instant qr passes/i)).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: /unforgettable live nights, booked in seconds\./i })
    ).toBeInTheDocument();

    // Navigation items
    const nav = screen.getByRole('navigation', { name: /primary navigation/i });
    expect(within(nav).getByRole('link', { name: /explore/i })).toBeInTheDocument();
    expect(within(nav).getByRole('link', { name: /categories/i })).toBeInTheDocument();
    expect(within(nav).getByRole('link', { name: /my bookings/i })).toBeInTheDocument();

    // Clearly labeled sample showcase & INR pricing
    expect(screen.getByText(/sample preview · sign in for live seat inventory/i)).toBeInTheDocument();
    expect(screen.getAllByText('₹1,500.00').length).toBeGreaterThanOrEqual(1);

    // Core editorial sections
    expect(screen.getByRole('heading', { name: /event categories/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /most popular right now/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /how booking works/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /trusted across cities/i })).toBeInTheDocument();

    // Interactive FAQ accordion
    const faqButton = screen.getByRole('button', {
      name: /how does stagepass prevent double-booking/i,
    });
    expect(faqButton).toHaveAttribute('aria-expanded', 'false');
    await user.click(faqButton);
    expect(faqButton).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText(/SELECT \.\.\. FOR UPDATE row-level locking/i)).toBeInTheDocument();

    // Hero search filters sample showcase cleanly
    await user.type(screen.getByLabelText(/search events/i), 'Comedy');
    await user.click(screen.getByRole('button', { name: /find events/i }));
    expect(screen.getAllByText('Stand-Up Comedy Special Live').length).toBeGreaterThanOrEqual(1);
  });

  it('loads real live API events on / when authenticated and supports hero live search', async () => {
    const user = userEvent.setup();
    renderAppAt(['/'], regularUser);

    expect((await screen.findAllByText('Live Bengaluru Indie Showcase')).length).toBeGreaterThanOrEqual(1);
    expect(eventsApi.listUpcomingEvents).toHaveBeenCalledTimes(1);
    expect(
      screen.queryByText(/sample preview · sign in for live seat inventory/i)
    ).not.toBeInTheDocument();

    await user.type(screen.getByLabelText(/search events/i), 'Indie');
    await user.click(screen.getByRole('button', { name: /find events/i }));

    await waitFor(() => {
      expect(eventsApi.searchEvents).toHaveBeenCalledWith({
        q: 'Indie',
        venue: undefined,
        category: undefined,
      });
    });
  });
});
