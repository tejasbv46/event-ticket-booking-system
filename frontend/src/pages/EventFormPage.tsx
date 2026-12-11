import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, Save } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { z } from 'zod';
import { getApiErrorMessage } from '../api/client';
import { createEvent, listUpcomingEvents, searchEvents, updateEvent } from '../api/events.api';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { useToast } from '../context/ToastContext';
import { EventItem } from '../types/models';
import { POSTER_PRESETS } from '../utils/eventPosters';
import { toDateTimeLocalInput } from '../utils/format';

const eventFormSchema = z.object({
  eventCode: z.string().trim().min(1, 'Event code is required').max(50),
  name: z.string().trim().min(1, 'Event name is required').max(150),
  venue: z.string().trim().min(1, 'Venue is required').max(150),
  category: z.string().trim().min(1, 'Category is required').max(80),
  dateTime: z.string().min(1, 'Date and time are required'),
  ticketPrice: z.coerce.number().finite().min(0, 'Ticket price cannot be negative'),
  availableSeats: z.coerce
    .number()
    .int('Available seats must be a whole number')
    .min(0, 'Available seats cannot be negative'),
  imageUrl: z.string().trim().max(500).optional(),
});

type EventFormValues = z.infer<typeof eventFormSchema>;

export function EventFormPage() {
  const { id } = useParams<{ id: string }>();
  const isEditMode = Boolean(id);
  const location = useLocation();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const initialEvent = (location.state as { event?: EventItem } | null)?.event ?? null;
  const [loading, setLoading] = useState(isEditMode && !initialEvent);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<EventFormValues>({
    resolver: zodResolver(eventFormSchema),
    defaultValues: initialEvent
      ? {
          eventCode: initialEvent.eventCode,
          name: initialEvent.name,
          venue: initialEvent.venue,
          category: initialEvent.category,
          dateTime: toDateTimeLocalInput(initialEvent.dateTime),
          ticketPrice: initialEvent.ticketPrice,
          availableSeats: initialEvent.availableSeats,
          imageUrl: initialEvent.imageUrl ?? '',
        }
      : {
          category: 'concert',
          ticketPrice: 499,
          availableSeats: 100,
          imageUrl: '',
        },
  });

  const watchedImageUrl = watch('imageUrl') ?? '';

  useEffect(() => {
    if (!isEditMode || initialEvent || !id) return;

    let active = true;
    const fetchEvent = async () => {
      setLoading(true);
      setLoadError(null);
      try {
        const upcoming = await listUpcomingEvents();
        let found = upcoming.find((ev) => ev.id === id) ?? null;
        if (!found) {
          const allEvents = await searchEvents({ startDate: new Date(0).toISOString() });
          found = allEvents.find((ev) => ev.id === id) ?? null;
        }
        if (!active) return;

        if (!found) {
          setLoadError('Event not found.');
        } else {
          reset({
            eventCode: found.eventCode,
            name: found.name,
            venue: found.venue,
            category: found.category,
            dateTime: toDateTimeLocalInput(found.dateTime),
            ticketPrice: found.ticketPrice,
            availableSeats: found.availableSeats,
            imageUrl: found.imageUrl ?? '',
          });
        }
      } catch (err) {
        if (active) setLoadError(getApiErrorMessage(err, 'Failed to load event.'));
      } finally {
        if (active) setLoading(false);
      }
    };

    void fetchEvent();
    return () => {
      active = false;
    };
  }, [id, isEditMode, initialEvent, reset]);

  const onSubmit = async (values: EventFormValues) => {
    setServerError(null);
    const payload = {
      eventCode: values.eventCode.trim().toUpperCase(),
      name: values.name.trim(),
      venue: values.venue.trim(),
      category: values.category.trim(),
      dateTime: new Date(values.dateTime).toISOString(),
      ticketPrice: values.ticketPrice,
      availableSeats: values.availableSeats,
      ...(values.imageUrl && values.imageUrl.trim() !== ''
        ? { imageUrl: values.imageUrl.trim() }
        : {}),
    };

    try {
      if (isEditMode && id) {
        await updateEvent(id, payload);
        showToast('Event updated successfully.', 'success');
      } else {
        await createEvent(payload);
        showToast('Event created successfully.', 'success');
      }
      navigate('/admin');
    } catch (err) {
      setServerError(getApiErrorMessage(err, 'Could not save event.'));
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-8">
        <LoadingSpinner label="Loading event form..." />
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12">
        <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center">
          <p className="text-sm font-semibold text-rose-800">{loadError}</p>
          <Link
            to="/admin"
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white"
          >
            Back to Admin
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6 space-y-6">
      <Link
        to="/admin"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-indigo-700"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Admin Dashboard
      </Link>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xs">
        <h1 className="text-2xl font-bold text-slate-900">
          {isEditMode ? 'Edit Event' : 'Create New Event'}
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          {isEditMode
            ? 'Update schedule, venue, pricing, or capacity details.'
            : 'Publish a new event with a unique event code.'}
        </p>

        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-5" noValidate>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="event-code" className="block text-sm font-medium text-slate-700">
                Event Code
              </label>
              <input
                id="event-code"
                type="text"
                {...register('eventCode')}
                placeholder="ROCK-2026"
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm uppercase text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
              {errors.eventCode ? (
                <p className="mt-1 text-xs text-rose-600">{errors.eventCode.message}</p>
              ) : null}
            </div>

            <div>
              <label htmlFor="event-category" className="block text-sm font-medium text-slate-700">
                Category
              </label>
              <select
                id="event-category"
                {...register('category')}
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              >
                <option value="concert">Concert</option>
                <option value="comedy">Comedy</option>
                <option value="party">NYE &amp; Party</option>
                <option value="conference">Conference</option>
                <option value="sports">Sports</option>
                <option value="theatre">Theatre</option>
                <option value="workshop">Workshop</option>
              </select>
              {errors.category ? (
                <p className="mt-1 text-xs text-rose-600">{errors.category.message}</p>
              ) : null}
            </div>
          </div>

          <div>
            <label htmlFor="event-name" className="block text-sm font-medium text-slate-700">
              Event Name
            </label>
            <input
              id="event-name"
              type="text"
              {...register('name')}
              placeholder="Summer Rock Festival"
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
            {errors.name ? (
              <p className="mt-1 text-xs text-rose-600">{errors.name.message}</p>
            ) : null}
          </div>

          <div>
            <label htmlFor="event-venue" className="block text-sm font-medium text-slate-700">
              Venue
            </label>
            <input
              id="event-venue"
              type="text"
              {...register('venue')}
              placeholder="National Arena"
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
            {errors.venue ? (
              <p className="mt-1 text-xs text-rose-600">{errors.venue.message}</p>
            ) : null}
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
            <div>
              <label htmlFor="event-datetime" className="block text-sm font-medium text-slate-700">
                Date & Time
              </label>
              <input
                id="event-datetime"
                type="datetime-local"
                {...register('dateTime')}
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
              {errors.dateTime ? (
                <p className="mt-1 text-xs text-rose-600">{errors.dateTime.message}</p>
              ) : null}
            </div>

            <div>
              <label htmlFor="event-price" className="block text-sm font-medium text-slate-700">
                Ticket Price (₹)
              </label>
              <input
                id="event-price"
                type="number"
                step="0.01"
                min={0}
                {...register('ticketPrice')}
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
              {errors.ticketPrice ? (
                <p className="mt-1 text-xs text-rose-600">{errors.ticketPrice.message}</p>
              ) : null}
            </div>

            <div>
              <label htmlFor="event-seats" className="block text-sm font-medium text-slate-700">
                Available Seats
              </label>
              <input
                id="event-seats"
                type="number"
                step={1}
                min={0}
                {...register('availableSeats')}
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
              {errors.availableSeats ? (
                <p className="mt-1 text-xs text-rose-600">{errors.availableSeats.message}</p>
              ) : null}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="poster-preset" className="block text-sm font-medium text-slate-700">
                Poster Artwork Preset (Optional)
              </label>
              <select
                id="poster-preset"
                value={
                  POSTER_PRESETS.some((p) => p.url === watchedImageUrl) ? watchedImageUrl : ''
                }
                onChange={(e) => setValue('imageUrl', e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              >
                <option value="">Auto-select by category</option>
                {POSTER_PRESETS.map((preset) => (
                  <option key={preset.url} value={preset.url}>
                    {preset.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="event-image-url" className="block text-sm font-medium text-slate-700">
                Poster Image URL (Optional)
              </label>
              <input
                id="event-image-url"
                type="text"
                {...register('imageUrl')}
                placeholder="/posters/indie-acoustic.jpg or https://..."
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
          </div>

          {serverError ? (
            <div role="alert" className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
              {serverError}
            </div>
          ) : null}

          <div className="flex justify-end gap-3 pt-2">
            <Link
              to="/admin"
              className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              {isSubmitting ? 'Saving...' : isEditMode ? 'Update Event' : 'Create Event'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
