import { Calendar, Sparkles } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { getApiErrorMessage } from '../api/client';
import { listUpcomingEvents, searchEvents } from '../api/events.api';
import { BookingModal } from '../components/BookingModal';
import { EmptyState } from '../components/EmptyState';
import { EventCard } from '../components/EventCard';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { SearchFilterBar } from '../components/SearchFilterBar';
import { useToast } from '../context/ToastContext';
import { BookingItem, EventItem, SearchEventsParams } from '../types/models';

const QUICK_CATEGORIES = [
  { label: 'All Events', value: '' },
  { label: 'Concerts', value: 'concert' },
  { label: 'Comedy Shows', value: 'comedy' },
  { label: 'NYE & Parties', value: 'party' },
  { label: 'Conferences', value: 'conference' },
  { label: 'Sports', value: 'sports' },
  { label: 'Theatre', value: 'theatre' },
  { label: 'Workshops', value: 'workshop' },
];

export function EventsDashboardPage() {
  const { showToast } = useToast();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);
  const [isFiltered, setIsFiltered] = useState(false);
  const [activeCategory, setActiveCategory] = useState('');

  const loadUpcoming = useCallback(async () => {
    setLoading(true);
    setError(null);
    setIsFiltered(false);
    setActiveCategory('');
    try {
      const data = await listUpcomingEvents();
      setEvents(data);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load upcoming events.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadUpcoming();
  }, [loadUpcoming]);

  const handleSearch = async (params: SearchEventsParams) => {
    if (Object.keys(params).length === 0) {
      await loadUpcoming();
      return;
    }

    setLoading(true);
    setError(null);
    setIsFiltered(true);
    setActiveCategory(params.category ?? '');
    try {
      const data = await searchEvents(params);
      setEvents(data);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to search events.'));
    } finally {
      setLoading(false);
    }
  };

  const handleQuickCategory = (category: string) => {
    if (!category) {
      void loadUpcoming();
      return;
    }
    void handleSearch({ category });
  };

  const handleBooked = (booking: BookingItem) => {
    setEvents((prev) =>
      prev.map((ev) =>
        ev.id === booking.eventId
          ? { ...ev, availableSeats: Math.max(0, ev.availableSeats - booking.tickets) }
          : ev
      )
    );
    setSelectedEvent(null);
    showToast(
      `Booked ${booking.tickets} ticket${booking.tickets > 1 ? 's' : ''} successfully!`,
      'success'
    );
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <section className="rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 p-6 sm:p-8 text-white shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur-xs">
              <Sparkles className="h-3.5 w-3.5" />
              Live Upcoming Events
            </div>
            <h1 className="mt-3 text-2xl sm:text-3xl font-bold tracking-tight">
              Discover & Book Your Next Experience
            </h1>
            <p className="mt-1.5 text-sm text-indigo-100 max-w-2xl">
              Browse upcoming concerts, conferences, sports, and theatre shows with real-time seat
              availability.
            </p>
          </div>
          <div className="flex items-center gap-3 rounded-xl bg-white/10 px-4 py-3 backdrop-blur-xs self-start sm:self-center">
            <Calendar className="h-5 w-5 text-indigo-100" />
            <div>
              <p className="text-xs text-indigo-100">Showing</p>
              <p className="text-lg font-bold">{events.length} Events</p>
            </div>
          </div>
        </div>
      </section>

      <SearchFilterBar onSearch={handleSearch} onReset={loadUpcoming} loading={loading} />

      <div className="flex flex-wrap items-center gap-2" aria-label="Quick category filters">
        {QUICK_CATEGORIES.map((cat) => (
          <button
            key={cat.label}
            type="button"
            onClick={() => handleQuickCategory(cat.value)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              activeCategory === cat.value
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'border border-slate-200 bg-white text-slate-700 hover:border-indigo-300 hover:text-indigo-700'
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingSpinner label="Loading upcoming events..." />
      ) : error ? (
        <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center">
          <p className="text-sm font-medium text-rose-800">{error}</p>
          <button
            type="button"
            onClick={loadUpcoming}
            className="mt-3 rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700"
          >
            Try Again
          </button>
        </div>
      ) : events.length === 0 ? (
        <EmptyState
          title={isFiltered ? 'No events match your filters' : 'No upcoming events yet'}
          description={
            isFiltered
              ? 'Try widening your search terms, date range, or price limits.'
              : 'Check back soon for newly scheduled events.'
          }
          action={
            isFiltered ? (
              <button
                type="button"
                onClick={loadUpcoming}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                Show All Upcoming Events
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {events.map((event) => (
            <EventCard key={event.id} event={event} onBookClick={setSelectedEvent} />
          ))}
        </div>
      )}

      <BookingModal
        event={selectedEvent}
        onClose={() => setSelectedEvent(null)}
        onBooked={handleBooked}
      />
    </div>
  );
}
