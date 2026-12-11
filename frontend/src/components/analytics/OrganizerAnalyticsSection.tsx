import { BarChart2, RotateCcw } from 'lucide-react';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import {
  getAnalyticsOverview,
  getBookingAnalytics,
  getEventAnalytics,
  getRevenueAnalytics,
} from '../../api/analytics.api';
import { getApiErrorMessage } from '../../api/client';
import {
  AnalyticsFilterParams,
  AnalyticsOverview,
  BookingAnalyticsSummary,
  EventAnalyticsResponse,
  RevenueAnalyticsResponse,
  RevenueGranularity,
} from '../../types/models';
import { LoadingSpinner } from '../LoadingSpinner';
import { AnalyticsOverviewCards } from './AnalyticsOverviewCards';
import { EventPerformanceCharts } from './EventPerformanceCharts';
import { RevenueOverTimeChart } from './RevenueOverTimeChart';

interface AnalyticsState {
  overview: AnalyticsOverview;
  revenue: RevenueAnalyticsResponse;
  events: EventAnalyticsResponse;
  bookings: BookingAnalyticsSummary;
}

interface OrganizerAnalyticsSectionProps {
  refreshTrigger?: number;
}

export function OrganizerAnalyticsSection({ refreshTrigger = 0 }: OrganizerAnalyticsSectionProps) {
  const [startDateInput, setStartDateInput] = useState('');
  const [endDateInput, setEndDateInput] = useState('');
  const [granularity, setGranularity] = useState<RevenueGranularity>('day');
  const [appliedFilters, setAppliedFilters] = useState<AnalyticsFilterParams>({
    granularity: 'day',
  });

  const [data, setData] = useState<AnalyticsState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterError, setFilterError] = useState<string | null>(null);

  const loadAnalytics = useCallback(async (filters: AnalyticsFilterParams) => {
    setLoading(true);
    setError(null);
    const { granularity: revGranularity, ...dateParams } = filters;

    try {
      const [overview, revenue, events, bookings] = await Promise.all([
        getAnalyticsOverview(dateParams),
        getRevenueAnalytics({ ...dateParams, granularity: revGranularity ?? 'day' }),
        getEventAnalytics(dateParams),
        getBookingAnalytics(dateParams),
      ]);
      setData({ overview, revenue, events, bookings });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load organizer analytics.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAnalytics(appliedFilters);
  }, [loadAnalytics, appliedFilters, refreshTrigger]);

  const handleApplyFilters = (e: FormEvent) => {
    e.preventDefault();
    setFilterError(null);

    if (startDateInput && endDateInput && startDateInput > endDateInput) {
      setFilterError('Start date cannot be after end date.');
      return;
    }

    setAppliedFilters({
      startDate: startDateInput ? new Date(`${startDateInput}T00:00:00.000Z`).toISOString() : undefined,
      endDate: endDateInput ? new Date(`${endDateInput}T23:59:59.999Z`).toISOString() : undefined,
      granularity,
    });
  };

  const handleResetFilters = () => {
    setStartDateInput('');
    setEndDateInput('');
    setGranularity('day');
    setFilterError(null);
    setAppliedFilters({ granularity: 'day' });
  };

  return (
    <section aria-labelledby="organizer-analytics-heading" className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div>
          <h2 id="organizer-analytics-heading" className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <BarChart2 className="h-5 w-5 text-indigo-600" />
            Organizer Analytics
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Track booking value snapshots, ticket volume, popularity, and venue capacity.
          </p>
        </div>

        <form onSubmit={handleApplyFilters} className="flex flex-wrap items-end gap-3">
          <div>
            <label
              htmlFor="analytics-start-date"
              className="block text-xs font-medium text-slate-600 mb-1"
            >
              Analytics Start Date
            </label>
            <input
              id="analytics-start-date"
              type="date"
              value={startDateInput}
              onChange={(e) => setStartDateInput(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="analytics-end-date"
              className="block text-xs font-medium text-slate-600 mb-1"
            >
              Analytics End Date
            </label>
            <input
              id="analytics-end-date"
              type="date"
              value={endDateInput}
              onChange={(e) => setEndDateInput(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="analytics-granularity"
              className="block text-xs font-medium text-slate-600 mb-1"
            >
              Revenue Granularity
            </label>
            <select
              id="analytics-granularity"
              value={granularity}
              onChange={(e) => setGranularity(e.target.value as RevenueGranularity)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            >
              <option value="day">Daily</option>
              <option value="month">Monthly</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="submit"
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors"
            >
              Apply Analytics Filters
            </button>
            <button
              type="button"
              onClick={handleResetFilters}
              title="Reset analytics filters"
              aria-label="Reset analytics filters"
              className="rounded-xl border border-slate-300 p-2 text-slate-600 hover:bg-slate-50"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>
        </form>
      </div>

      {filterError ? (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {filterError}
        </div>
      ) : null}

      {loading ? (
        <LoadingSpinner label="Loading organizer analytics..." />
      ) : error ? (
        <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center">
          <p className="text-sm font-medium text-rose-800">{error}</p>
          <button
            type="button"
            onClick={() => void loadAnalytics(appliedFilters)}
            className="mt-3 rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700"
          >
            Retry Analytics
          </button>
        </div>
      ) : data ? (
        <div className="space-y-6">
          <AnalyticsOverviewCards overview={data.overview} />
          <RevenueOverTimeChart data={data.revenue} />
          <EventPerformanceCharts
            events={data.events.events}
            popularEvents={data.events.popularEvents}
            bookings={data.bookings}
          />
        </div>
      ) : null}
    </section>
  );
}
