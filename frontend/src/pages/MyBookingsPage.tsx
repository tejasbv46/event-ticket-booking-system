import { Calendar, MapPin, QrCode, Ticket, XCircle } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { cancelBooking, getMyBookings } from '../api/bookings.api';
import { getApiErrorMessage } from '../api/client';
import { ConfirmModal } from '../components/ConfirmModal';
import { EmptyState } from '../components/EmptyState';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { useToast } from '../context/ToastContext';
import { BookingItem } from '../types/models';
import { formatCurrency, formatEventDate, isEventStarted } from '../utils/format';

export function MyBookingsPage() {
  const { showToast } = useToast();
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cancelTarget, setCancelTarget] = useState<BookingItem | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getMyBookings();
      setBookings(data);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load your bookings.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBookings();
  }, [loadBookings]);

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      const updated = await cancelBooking(cancelTarget.id);
      setBookings((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
      showToast('Booking cancelled and seats restored.', 'success');
      setCancelTarget(null);
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Failed to cancel booking.'), 'error');
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">My Bookings</h1>
          <p className="text-sm text-slate-600">
            View your ticket reservations and cancel eligible upcoming bookings.
          </p>
        </div>
        <div className="flex items-center gap-2 self-start">
          <Link
            to="/tickets"
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            <QrCode className="h-4 w-4" />
            My Digital Tickets
          </Link>
          <Link
            to="/events"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Browse Events
          </Link>
        </div>
      </div>

      {loading ? (
        <LoadingSpinner label="Loading your bookings..." />
      ) : error ? (
        <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center">
          <p className="text-sm font-medium text-rose-800">{error}</p>
          <button
            type="button"
            onClick={loadBookings}
            className="mt-3 rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700"
          >
            Retry
          </button>
        </div>
      ) : bookings.length === 0 ? (
        <EmptyState
          title="No bookings yet"
          description="You haven't booked any tickets yet. Explore upcoming events to reserve your seats."
          action={
            <Link
              to="/events"
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              Explore Events
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          {bookings.map((booking) => {
            const eventStarted = booking.event ? isEventStarted(booking.event.dateTime) : false;
            const canCancel = booking.status === 'CONFIRMED' && !eventStarted;

            return (
              <article
                key={booking.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide ${
                        booking.status === 'CONFIRMED'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {booking.status}
                    </span>
                    {booking.event ? (
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-600">
                        {booking.event.eventCode}
                      </span>
                    ) : null}
                  </div>

                  <h2 className="text-lg font-bold text-slate-900">
                    {booking.event?.name ?? 'Event Booking'}
                  </h2>

                  {booking.event ? (
                    <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-slate-600">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="h-4 w-4 text-slate-400" />
                        {formatEventDate(booking.event.dateTime)}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="h-4 w-4 text-slate-400" />
                        {booking.event.venue}
                      </span>
                    </div>
                  ) : null}

                  <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-500 pt-1">
                    <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                      <Ticket className="h-3.5 w-3.5 text-indigo-600" />
                      {booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'}
                    </span>
                    <span>
                      Total Paid:{' '}
                      <strong className="text-slate-900">
                        {formatCurrency(booking.totalPrice)}
                      </strong>
                    </span>
                    <span>Booked: {formatEventDate(booking.bookedAt)}</span>
                    {booking.cancelledAt ? (
                      <span>Cancelled: {formatEventDate(booking.cancelledAt)}</span>
                    ) : null}
                  </div>
                </div>

                <div className="flex items-center gap-2 sm:flex-col sm:items-end shrink-0">
                  {booking.status === 'CONFIRMED' ? (
                    <Link
                      to={`/tickets?bookingId=${booking.id}`}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2 text-sm font-semibold text-indigo-700 hover:bg-indigo-100 transition-colors"
                    >
                      <QrCode className="h-4 w-4" />
                      View QR Tickets
                    </Link>
                  ) : null}
                  {canCancel ? (
                    <button
                      type="button"
                      onClick={() => setCancelTarget(booking)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-100 transition-colors"
                    >
                      <XCircle className="h-4 w-4" />
                      Cancel Booking
                    </button>
                  ) : booking.status === 'CONFIRMED' && eventStarted ? (
                    <span className="text-xs font-medium text-slate-500">
                      Event already started
                    </span>
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <ConfirmModal
        open={Boolean(cancelTarget)}
        title="Cancel this booking?"
        description={
          cancelTarget
            ? `Cancelling will release ${cancelTarget.tickets} ticket${cancelTarget.tickets > 1 ? 's' : ''} back to "${cancelTarget.event?.name ?? 'this event'}". This action cannot be undone.`
            : ''
        }
        confirmLabel="Cancel Booking"
        loading={cancelling}
        onCancel={() => setCancelTarget(null)}
        onConfirm={handleConfirmCancel}
      />
    </div>
  );
}
