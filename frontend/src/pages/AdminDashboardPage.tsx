import { Edit3, Plus, PlusCircle, QrCode, ShieldCheck, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getApiErrorMessage } from '../api/client';
import { deleteEvent, listUpcomingEvents } from '../api/events.api';
import { AddSeatsModal } from '../components/AddSeatsModal';
import { OrganizerAnalyticsSection } from '../components/analytics/OrganizerAnalyticsSection';
import { ConfirmModal } from '../components/ConfirmModal';
import { EmptyState } from '../components/EmptyState';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { useToast } from '../context/ToastContext';
import { EventItem } from '../types/models';
import { formatCurrency, formatEventDate } from '../utils/format';

export function AdminDashboardPage() {
  const { showToast } = useToast();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [seatTarget, setSeatTarget] = useState<EventItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<EventItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [analyticsRefreshKey, setAnalyticsRefreshKey] = useState(0);

  const loadEvents = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await listUpcomingEvents();
      setEvents(data);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load events.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadEvents();
  }, [loadEvents]);

  const handleSeatsUpdated = (updated: EventItem) => {
    setEvents((prev) => prev.map((ev) => (ev.id === updated.id ? updated : ev)));
    setSeatTarget(null);
    setAnalyticsRefreshKey((prev) => prev + 1);
    showToast(`Added seats to "${updated.name}".`, 'success');
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteEvent(deleteTarget.id);
      setEvents((prev) => prev.filter((ev) => ev.id !== deleteTarget.id));
      setAnalyticsRefreshKey((prev) => prev + 1);
      showToast(`Deleted "${deleteTarget.name}".`, 'success');
      setDeleteTarget(null);
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Could not delete event.'), 'error');
    } finally {
      setDeleting(false);
    }
  };

  const totalSeats = events.reduce((acc, ev) => acc + ev.availableSeats, 0);
  const soldOutCount = events.filter((ev) => ev.availableSeats <= 0).length;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">
            <ShieldCheck className="h-3.5 w-3.5" />
            Admin Control Center
          </div>
          <h1 className="mt-2 text-2xl font-bold text-slate-900">Manage Events & Capacity</h1>
          <p className="text-sm text-slate-600">
            Create events, update pricing or schedules, replenish seats, and remove unused events.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/admin/scanner"
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#D6CFC4] bg-white px-4 py-2.5 text-sm font-semibold text-[#141416] hover:border-[#141416] transition-colors"
          >
            <QrCode className="h-4 w-4 text-[#C83E2B]" />
            Open QR Scanner
          </Link>
          <Link
            to="/admin/events/new"
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#C83E2B] px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-[#AE3221] transition-colors"
          >
            <Plus className="h-4 w-4" />
            Create Event
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
            Upcoming Events
          </p>
          <p className="mt-2 text-2xl font-bold text-slate-900">{events.length}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
            Available Seats
          </p>
          <p className="mt-2 text-2xl font-bold text-indigo-700">{totalSeats}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
            Sold Out Events
          </p>
          <p className="mt-2 text-2xl font-bold text-rose-600">{soldOutCount}</p>
        </div>
      </div>

      <OrganizerAnalyticsSection refreshTrigger={analyticsRefreshKey} />

      {loading ? (
        <LoadingSpinner label="Loading admin events..." />
      ) : error ? (
        <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center">
          <p className="text-sm font-medium text-rose-800">{error}</p>
          <button
            type="button"
            onClick={loadEvents}
            className="mt-3 rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700"
          >
            Retry
          </button>
        </div>
      ) : events.length === 0 ? (
        <EmptyState
          title="No upcoming events"
          description="Create your first event to start selling tickets."
          action={
            <Link
              to="/admin/events/new"
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              <Plus className="h-4 w-4" />
              Create Event
            </Link>
          }
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3.5">Event</th>
                  <th className="px-5 py-3.5">Category</th>
                  <th className="px-5 py-3.5">Date & Venue</th>
                  <th className="px-5 py-3.5">Price</th>
                  <th className="px-5 py-3.5">Seats</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {events.map((event) => (
                  <tr key={event.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-4">
                      <p className="font-semibold text-slate-900">{event.name}</p>
                      <p className="font-mono text-xs text-slate-500">{event.eventCode}</p>
                    </td>
                    <td className="px-5 py-4 capitalize text-slate-700">{event.category}</td>
                    <td className="px-5 py-4 text-slate-600">
                      <p>{formatEventDate(event.dateTime)}</p>
                      <p className="text-xs text-slate-500">{event.venue}</p>
                    </td>
                    <td className="px-5 py-4 font-semibold text-slate-900">
                      {formatCurrency(event.ticketPrice)}
                    </td>
                    <td className="px-5 py-4">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          event.availableSeats === 0
                            ? 'bg-rose-100 text-rose-700'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {event.availableSeats}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setSeatTarget(event)}
                          className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                        >
                          <PlusCircle className="h-3.5 w-3.5" />
                          Add Seats
                        </button>
                        <Link
                          to={`/admin/events/${event.id}/edit`}
                          state={{ event }}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Edit
                        </Link>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(event)}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <AddSeatsModal
        event={seatTarget}
        onClose={() => setSeatTarget(null)}
        onUpdated={handleSeatsUpdated}
      />

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete event?"
        description={
          deleteTarget
            ? `Are you sure you want to delete "${deleteTarget.name}" (${deleteTarget.eventCode})? Events with existing bookings cannot be deleted.`
            : ''
        }
        confirmLabel="Delete Event"
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
