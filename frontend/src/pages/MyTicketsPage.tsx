import { QrCode } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { getApiErrorMessage } from '../api/client';
import { getMyTickets, reissueTicketToken } from '../api/tickets.api';
import { EmptyState } from '../components/EmptyState';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { TicketQrCard } from '../components/TicketQrCard';
import { useToast } from '../context/ToastContext';
import { DigitalTicketItem, TicketStatus } from '../types/models';
import { getCachedTicketToken, saveTicketToken } from '../utils/ticketTokenCache';

type StatusFilter = 'ALL' | TicketStatus;

export function MyTicketsPage() {
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const bookingIdFilter = searchParams.get('bookingId');

  const [tickets, setTickets] = useState<DigitalTicketItem[]>([]);
  const [tokenMap, setTokenMap] = useState<Record<string, string>>({});
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reissuingId, setReissuingId] = useState<string | null>(null);

  const loadTickets = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getMyTickets();
      setTickets(data);

      const initialTokens: Record<string, string> = {};
      for (const item of data) {
        const cached = getCachedTicketToken(item.id);
        if (cached) {
          initialTokens[item.id] = cached;
        }
      }
      setTokenMap(initialTokens);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load your digital tickets.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTickets();
  }, [loadTickets]);

  const handleReissue = async (ticketId: string) => {
    setReissuingId(ticketId);
    try {
      const updated = await reissueTicketToken(ticketId);
      saveTicketToken(updated.id, updated.qrToken);
      setTokenMap((prev) => ({ ...prev, [updated.id]: updated.qrToken }));
      setTickets((prev) => prev.map((t) => (t.id === updated.id ? { ...t, ...updated } : t)));
      showToast(`Fresh QR pass issued for ${updated.ticketCode}.`, 'success');
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Could not reissue QR pass.'), 'error');
    } finally {
      setReissuingId(null);
    }
  };

  const filteredTickets = tickets.filter((t) => {
    if (bookingIdFilter && t.bookingId !== bookingIdFilter) return false;
    if (statusFilter !== 'ALL' && t.status !== statusFilter) return false;
    return true;
  });

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#141416] flex items-center gap-2">
            <QrCode className="h-6 w-6 text-[#C83E2B]" />
            My Digital Tickets
          </h1>
          <p className="text-sm text-slate-600">
            Present your individual QR pass at venue entry. Reissuing invalidates the prior QR code.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {bookingIdFilter ? (
            <button
              type="button"
              onClick={() => setSearchParams({})}
              className="rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
            >
              Show All Tickets
            </button>
          ) : null}
          <Link
            to="/bookings"
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            My Bookings
          </Link>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {(['ALL', 'ACTIVE', 'USED', 'INVALIDATED'] as StatusFilter[]).map((status) => (
          <button
            key={status}
            type="button"
            onClick={() => setStatusFilter(status)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              statusFilter === status
                ? 'bg-indigo-600 text-white'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {status}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingSpinner label="Loading your digital tickets..." />
      ) : error ? (
        <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center">
          <p className="text-sm font-medium text-rose-800">{error}</p>
          <button
            type="button"
            onClick={loadTickets}
            className="mt-3 rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700"
          >
            Retry
          </button>
        </div>
      ) : filteredTickets.length === 0 ? (
        <EmptyState
          title="No digital tickets found"
          description={
            tickets.length === 0
              ? 'Book tickets for an upcoming event to generate your QR passes.'
              : 'No tickets match the selected filter.'
          }
          action={
            <Link
              to="/events"
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              Browse Events
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filteredTickets.map((ticket) => (
            <TicketQrCard
              key={ticket.id}
              ticket={ticket}
              qrToken={tokenMap[ticket.id] ?? null}
              reissuing={reissuingId === ticket.id}
              onReissue={handleReissue}
            />
          ))}
        </div>
      )}
    </div>
  );
}
