import {
  Calendar,
  CalendarCheck2,
  CheckCircle2,
  IndianRupee,
  Info,
  Ticket,
  XCircle,
} from 'lucide-react';
import { AnalyticsOverview } from '../../types/models';
import { formatCurrency } from '../../utils/format';

interface AnalyticsOverviewCardsProps {
  overview: AnalyticsOverview;
}

export function AnalyticsOverviewCards({ overview }: AnalyticsOverviewCardsProps) {
  const cards = [
    {
      label: 'Total Events',
      value: String(overview.totalEvents),
      subtext: `${overview.upcomingEvents} upcoming`,
      icon: Calendar,
      accent: 'bg-slate-100 text-slate-700',
    },
    {
      label: 'Upcoming Events',
      value: String(overview.upcomingEvents),
      subtext: 'Scheduled ahead',
      icon: CalendarCheck2,
      accent: 'bg-indigo-50 text-indigo-700',
    },
    {
      label: 'Total Tickets Sold',
      value: String(overview.totalTicketsSold),
      subtext: 'Confirmed seats booked',
      icon: Ticket,
      accent: 'bg-violet-50 text-violet-700',
    },
    {
      label: 'Net Confirmed Booking Value',
      value: formatCurrency(overview.netConfirmedBookingValue),
      subtext: `Gross: ${formatCurrency(overview.grossBookingValue)}`,
      icon: IndianRupee,
      accent: 'bg-emerald-50 text-emerald-700',
    },
    {
      label: 'Confirmed Bookings',
      value: String(overview.totalConfirmedBookings),
      subtext: 'Active reservations',
      icon: CheckCircle2,
      accent: 'bg-emerald-50 text-emerald-700',
    },
    {
      label: 'Cancelled Bookings',
      value: String(overview.cancelledBookings),
      subtext: `Excluded: ${formatCurrency(overview.cancelledBookingValue)}`,
      icon: XCircle,
      accent: 'bg-rose-50 text-rose-700',
    },
  ];

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs flex items-start justify-between gap-3"
            >
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  {card.label}
                </p>
                <p className="mt-2 text-2xl font-bold text-slate-900">{card.value}</p>
                <p className="mt-1 text-xs text-slate-500">{card.subtext}</p>
              </div>
              <div className={`rounded-xl p-2.5 ${card.accent}`}>
                <Icon className="h-5 w-5" />
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex items-start gap-2 rounded-xl border border-indigo-100 bg-indigo-50/70 px-4 py-2.5 text-xs text-indigo-900">
        <Info className="h-4 w-4 shrink-0 text-indigo-600 mt-0.5" />
        <p>{overview.revenueBasisNote}</p>
      </div>
    </div>
  );
}
