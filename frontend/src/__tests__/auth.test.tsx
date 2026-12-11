import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as authApi from '../api/auth.api';
import * as eventsApi from '../api/events.api';
import { renderAppAt } from '../test/testUtils';
import { User } from '../types/models';

vi.mock('../api/auth.api');
vi.mock('../api/events.api');

const regularUser: User = {
  id: 'u-1',
  name: 'Alice',
  email: 'alice@example.com',
  role: 'USER',
  createdAt: new Date().toISOString(),
};

describe('Frontend Authentication & Role-Based Routing', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(eventsApi.listUpcomingEvents).mockResolvedValue([]);
  });

  it('redirects unauthenticated visitors from /events to /login', async () => {
    renderAppAt(['/events']);
    expect(await screen.findByRole('heading', { name: /sign in to stagepass/i })).toBeInTheDocument();
  });

  it('registers a new user and navigates to login', async () => {
    const user = userEvent.setup();
    vi.mocked(authApi.registerUser).mockResolvedValue(regularUser);

    renderAppAt(['/register']);

    await user.type(screen.getByLabelText(/full name/i), 'Alice');
    await user.type(screen.getByLabelText(/email address/i), 'alice@example.com');
    await user.type(screen.getByLabelText(/password/i), 'Password123!');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    await waitFor(() => {
      expect(authApi.registerUser).toHaveBeenCalledWith({
        name: 'Alice',
        email: 'alice@example.com',
        password: 'Password123!',
      });
    });

    expect(await screen.findByRole('heading', { name: /sign in to stagepass/i })).toBeInTheDocument();
  });

  it('logs in a USER, navigates to events, and hides Admin navigation', async () => {
    const user = userEvent.setup();
    vi.mocked(authApi.loginUser).mockResolvedValue({
      token: 'jwt-token-123',
      user: regularUser,
    });

    renderAppAt(['/login']);

    await user.type(screen.getByLabelText(/email address/i), 'alice@example.com');
    await user.type(screen.getByLabelText(/password/i), 'Password123!');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(
      await screen.findByRole('heading', { name: /discover & book your next experience/i })
    ).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /^admin$/i })).not.toBeInTheDocument();
  });

  it('shows server error alert when login fails', async () => {
    const user = userEvent.setup();
    vi.mocked(authApi.loginUser).mockRejectedValue(new Error('Invalid email or password'));

    renderAppAt(['/login']);

    await user.type(screen.getByLabelText(/email address/i), 'alice@example.com');
    await user.type(screen.getByLabelText(/password/i), 'WrongPass');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/invalid email or password/i);
  });

  it('blocks regular USER from accessing /admin and redirects to /events', async () => {
    renderAppAt(['/admin'], regularUser);

    expect(
      await screen.findByRole('heading', { name: /discover & book your next experience/i })
    ).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /manage events/i })).not.toBeInTheDocument();
  });
});
