import { Award, BarChart3, Gauge, PieChart } from 'lucide-react';
import { BookingAnalyticsSummary, EventAnalyticsItem } from '../../types/models';
import { formatCurrency } from '../../utils/format';

interface EventPerformanceChartsProps {
  events: EventAnalyticsItem[];
  popularEvents: EventAnalyticsItem[];
  bookings: BookingAnalyticsSummary;
}

export function EventPerformanceCharts({
  events,
  popularEvents,
  bookings,
}: EventPerformanceChartsProps) {
  const maxTicketsSold = Math.max(1, ...events.map((e) => e.confirmedTicketsSold));
  const confirmedRatio =
    bookings.totalBookings > 0 ? bookings.confirmedBookings / bookings.totalBookings : 0;
  const circumference = 2 * Math.PI * 36;
  const confirmedStroke = circumference * confirmedRatio;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      {/* Tickets Sold Per Event */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs space-y-4">
        <div>
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-indigo-600" />
            Tickets Sold Per Event
          </h2>
          <p className="text-xs text-slate-500">Confirmed ticket sales comparison across events</p>
        </div>

        {events.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 py-8 text-center text-sm text-slate-500">
            No events available yet.
          </p>
        ) : (
          <div className="space-y-3">
            {events.map((item) => {
              const widthPercent = Math.round((item.confirmedTicketsSold / maxTicketsSold) * 100);
              return (
                <div key={item.eventId} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800 truncate pr-2">
                      {item.name}
                    </span>
                    <span className="font-bold text-indigo-700 shrink-0">
                      {item.confirmedTicketsSold} tickets
                    </span>
                  </div>
                  <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-indigo-600 transition-all"
                      style={{ width: `${Math.max(item.confirmedTicketsSold > 0 ? 4 : 0, widthPercent)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Booking Statistics: Confirmed vs Cancelled */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs space-y-4">
        <div>
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <PieChart className="h-4 w-4 text-indigo-600" />
            Booking Statistics
          </h2>
          <p className="text-xs text-slate-500">Confirmed vs. cancelled booking volume</p>
        </div>

        {bookings.totalBookings === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 py-8 text-center text-sm text-slate-500">
            No bookings recorded yet.
          </p>
        ) : (
          <div className="flex flex-col sm:flex-row items-center gap-6">
            <svg
              role="img"
              aria-label="Confirmed versus cancelled bookings chart"
              viewBox="0 0 100 100"
              className="h-32 w-32 shrink-0"
            >
              <circle cx="50" cy="50" r="36" fill="none" stroke="#fecdd3" strokeWidth="14" />
              <circle
                cx="50"
                cy="50"
                r="36"
                fill="none"
                stroke="#10b981"
                strokeWidth="14"
                strokeDasharray={`${confirmedStroke} ${circumference}`}
                transform="rotate(-90 50 50)"
              />
              <text
                x="50"
                y="50"
                textAnchor="middle"
                dominantBaseline="central"
                fontSize="13"
                fontWeight="700"
                fill="#0f172a"
              >
                {bookings.confirmationRatePercent}%
              </text>
            </svg>

            <div className="w-full space-y-2.5 text-sm">
              <div className="flex items-center justify-between rounded-xl bg-emerald-50 px-3.5 py-2">
                <span className="font-medium text-emerald-900">Confirmed Bookings</span>
                <span className="font-bold text-emerald-700">
                  {bookings.confirmedBookings} ({bookings.confirmedTickets} tickets)
                </span>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-rose-50 px-3.5 py-2">
                <span className="font-medium text-rose-900">Cancelled Bookings</span>
                <span className="font-bold text-rose-700">
                  {bookings.cancelledBookings} ({bookings.cancelledTickets} tickets)
                </span>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2 text-xs text-slate-600">
                <span>Net Confirmed vs. Cancelled Value</span>
                <span className="font-semibold text-slate-900">
                  {formatCurrency(bookings.netConfirmedBookingValue)} /{' '}
                  {formatCurrency(bookings.cancelledBookingValue)}
                </span>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Most Popular Events */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs space-y-4">
        <div>
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Award className="h-4 w-4 text-amber-500" />
            Most Popular Events
          </h2>
          <p className="text-xs text-slate-500">Ranked by confirmed tickets sold</p>
        </div>

        {popularEvents.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 py-8 text-center text-sm text-slate-500">
            No event popularity data yet.
          </p>
        ) : (
          <ol className="space-y-2.5">
            {popularEvents.slice(0, 5).map((item, idx) => (
              <li
                key={item.eventId}
                className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-700">
                    #{idx + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">{item.name}</p>
                    <p className="text-xs text-slate-500">
                      {item.eventCode} · {item.confirmedTicketsSold} tickets sold
                    </p>
                  </div>
                </div>
                <span className="text-sm font-bold text-slate-900 shrink-0 pl-2">
                  {formatCurrency(item.confirmedBookingValue)}
                </span>
              </li>
            ))}
          </ol>
        )}
      </section>

      {/* Event Capacity Utilization */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs space-y-4">
        <div>
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Gauge className="h-4 w-4 text-emerald-600" />
            Event Capacity Utilization
          </h2>
          <p className="text-xs text-slate-500">Confirmed seats filled vs. total event capacity</p>
        </div>

        {events.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 py-8 text-center text-sm text-slate-500">
            No capacity metrics available yet.
          </p>
        ) : (
          <div className="space-y-3">
            {events.map((item) => (
              <div key={item.eventId} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-800 truncate pr-2">{item.name}</span>
                  <span className="inline-flex items-center gap-1.5 text-slate-600 shrink-0">
                    <span>
                      {item.confirmedTicketsSold} / {item.totalCapacity} seats
                    </span>
                    <span aria-hidden="true">·</span>
                    <strong className="text-slate-900">{item.capacityUtilizationPercent}%</strong>
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full transition-all ${
                      item.capacityUtilizationPercent >= 80
                        ? 'bg-emerald-600'
                        : item.capacityUtilizationPercent >= 40
                          ? 'bg-indigo-600'
                          : 'bg-amber-500'
                    }`}
                    style={{ width: `${Math.min(100, item.capacityUtilizationPercent)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
