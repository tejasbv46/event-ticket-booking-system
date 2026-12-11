import { PlusCircle, X } from 'lucide-react';
import { FormEvent, useState } from 'react';
import { getApiErrorMessage } from '../api/client';
import { addEventSeats } from '../api/events.api';
import { EventItem } from '../types/models';

interface AddSeatsModalProps {
  event: EventItem | null;
  onClose: () => void;
  onUpdated: (event: EventItem) => void;
}

export function AddSeatsModal({ event, onClose, onUpdated }: AddSeatsModalProps) {
  const [seatsInput, setSeatsInput] = useState('25');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!event) return null;

  const parsedSeats = Number(seatsInput);
  const validSeats = Number.isInteger(parsedSeats) && parsedSeats >= 1;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!validSeats) {
      setError('Please enter a whole number of at least 1 seat.');
      return;
    }

    setSubmitting(true);
    try {
      const updated = await addEventSeats(event.id, parsedSeats);
      onUpdated(updated);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to add seats.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-seats-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 id="add-seats-title" className="text-lg font-bold text-slate-900">
              Add Seats
            </h3>
            <p className="mt-0.5 text-sm text-slate-600">
              {event.name} ({event.eventCode})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close add seats dialog"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="seats-to-add" className="block text-sm font-medium text-slate-700">
              Seats to Add
            </label>
            <input
              id="seats-to-add"
              type="number"
              min={1}
              step={1}
              value={seatsInput}
              onChange={(e) => setSeatsInput(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-700 flex justify-between">
            <span>Current: {event.availableSeats}</span>
            <span className="font-semibold text-indigo-700">
              New Total: {validSeats ? event.availableSeats + parsedSeats : event.availableSeats}
            </span>
          </div>

          {error ? (
            <p role="alert" className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
              {error}
            </p>
          ) : null}

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              <PlusCircle className="h-4 w-4" />
              {submitting ? 'Adding...' : 'Add Seats'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
