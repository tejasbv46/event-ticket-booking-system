import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as eventsApi from '../api/events.api';
import * as ticketsApi from '../api/tickets.api';
import { renderAppAt } from '../test/testUtils';
import { User } from '../types/models';

vi.mock('../api/events.api');
vi.mock('../api/tickets.api');
vi.mock('../components/QrCameraScanner', () => ({
  QrCameraScanner: ({
    onError,
    onScanSuccess,
  }: {
    onError: (msg: string) => void;
    onScanSuccess: (token: string) => void;
  }) => (
    <div>
      <button type="button" onClick={() => onScanSuccess('scanned-qr-token-123')}>
        Simulate Camera Scan
      </button>
      <button type="button" onClick={() => onError('Camera permission denied.')}>
        Simulate Camera Error
      </button>
    </div>
  ),
}));

const adminUser: User = {
  id: 'admin-1',
  name: 'Gate Admin',
  email: 'admin@example.com',
  role: 'ADMIN',
  createdAt: new Date().toISOString(),
};

const regularUser: User = {
  id: 'user-1',
  name: 'Regular User',
  email: 'user@example.com',
  role: 'USER',
  createdAt: new Date().toISOString(),
};

describe('Admin QR Ticket Scanner & Check-In History', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(eventsApi.listUpcomingEvents).mockResolvedValue([]);
  });

  it('redirects non-ADMIN users away from /admin/scanner', async () => {
    renderAppAt(['/admin/scanner'], regularUser);
    expect(
      await screen.findByRole('heading', { name: /discover & book your next experience/i })
    ).toBeInTheDocument();
  });

  it('supports manual token verification, camera scan, error alerts, and renders check-in history', async () => {
    const user = userEvent.setup();
    vi.mocked(ticketsApi.getTicketVerificationHistory)
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        {
          id: 'tkt-1',
          ticketCode: 'TKT-ABCD1234',
          status: 'USED',
          issuedAt: new Date().toISOString(),
          usedAt: new Date().toISOString(),
          event: {
            id: 'e-1',
            eventCode: 'MUM-JAZZ',
            name: 'Mumbai Jazz Night',
            venue: 'NCPA Mumbai',
            dateTime: new Date().toISOString(),
          },
          holder: { id: 'u-1', name: 'Aarav', email: 'aarav@example.com' },
          checkedInBy: { id: 'admin-1', name: 'Gate Admin', email: 'admin@example.com' },
        },
      ]);

    vi.mocked(ticketsApi.verifyTicketToken).mockResolvedValueOnce({
      status: 'SUCCESS',
      message: 'Ticket verified successfully.',
      ticket: {
        id: 'tkt-1',
        ticketCode: 'TKT-ABCD1234',
        status: 'USED',
        issuedAt: new Date().toISOString(),
        usedAt: new Date().toISOString(),
        event: {
          id: 'e-1',
          eventCode: 'MUM-JAZZ',
          name: 'Mumbai Jazz Night',
          venue: 'NCPA Mumbai',
          dateTime: new Date().toISOString(),
        },
      },
    });

    renderAppAt(['/admin/scanner'], adminUser);

    expect(await screen.findByRole('heading', { name: /ticket verification scanner/i })).toBeInTheDocument();

    // Manual token verification
    await user.type(screen.getByLabelText(/manual ticket token/i), 'manual-token-xyz');
    await user.click(screen.getByRole('button', { name: /verify ticket/i }));

    await waitFor(() => {
      expect(ticketsApi.verifyTicketToken).toHaveBeenCalledWith('manual-token-xyz');
    });

    expect((await screen.findAllByText(/ticket verified successfully\./i)).length).toBeGreaterThanOrEqual(1);
    const historyTable = await screen.findByRole('table');
    expect(within(historyTable).getByText('TKT-ABCD1234')).toBeInTheDocument();
    expect(within(historyTable).getByText('Mumbai Jazz Night')).toBeInTheDocument();
    expect(within(historyTable).getByText('Gate Admin')).toBeInTheDocument();

    // Camera permission denial/error handling
    await user.click(screen.getByRole('button', { name: /simulate camera error/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/camera permission denied/i);

    // Camera scan already-used handling
    vi.mocked(ticketsApi.verifyTicketToken).mockResolvedValueOnce({
      status: 'ALREADY_USED',
      message: 'This ticket has already been checked in.',
    });
    await user.click(screen.getByRole('button', { name: /simulate camera scan/i }));
    await waitFor(() => {
      expect(ticketsApi.verifyTicketToken).toHaveBeenCalledWith('scanned-qr-token-123');
    });
    expect(
      (await screen.findAllByText(/this ticket has already been checked in\./i)).length
    ).toBeGreaterThanOrEqual(1);
  });
});
