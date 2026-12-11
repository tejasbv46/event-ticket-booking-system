import { TrendingUp } from 'lucide-react';
import { RevenueAnalyticsResponse } from '../../types/models';
import { formatCurrency } from '../../utils/format';

interface RevenueOverTimeChartProps {
  data: RevenueAnalyticsResponse;
}

export function RevenueOverTimeChart({ data }: RevenueOverTimeChartProps) {
  const maxVal = Math.max(
    1,
    ...data.series.map((point) => Math.max(point.grossBookingValue, point.confirmedBookingValue))
  );

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-indigo-600" />
            Revenue Over Time
          </h2>
          <p className="text-xs text-slate-500">
            Net confirmed vs. gross booking value ({data.granularity === 'month' ? 'monthly' : 'daily'}{' '}
            snapshots in INR)
          </p>
        </div>

        <div className="flex items-center gap-4 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-indigo-600" />
            Net Confirmed
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-slate-300" />
            Gross Value
          </span>
        </div>
      </div>

      {data.series.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 py-10 text-center text-sm text-slate-500">
          No revenue data yet for the selected range.
        </div>
      ) : (
        <div className="space-y-4">
          <div className="overflow-x-auto">
            <svg
              role="img"
              aria-label="Revenue over time chart"
              viewBox={`0 0 ${Math.max(420, data.series.length * 88)} 210`}
              className="w-full h-52 min-w-[380px]"
            >
              <line x1="20" y1="170" x2={Math.max(400, data.series.length * 88 - 20)} y2="170" stroke="#e2e8f0" strokeWidth="1" />
              {data.series.map((point, idx) => {
                const xBase = 32 + idx * 84;
                const grossHeight = Math.round((point.grossBookingValue / maxVal) * 135);
                const netHeight = Math.round((point.confirmedBookingValue / maxVal) * 135);

                return (
                  <g key={point.period}>
                    <title>
                      {`${point.period}: Net ${formatCurrency(point.confirmedBookingValue)} | Gross ${formatCurrency(point.grossBookingValue)} (${point.ticketsSold} tickets)`}
                    </title>
                    <rect
                      x={xBase}
                      y={170 - grossHeight}
                      width="24"
                      height={Math.max(2, grossHeight)}
                      rx="4"
                      fill="#cbd5e1"
                    />
                    <rect
                      x={xBase + 28}
                      y={170 - netHeight}
                      width="24"
                      height={Math.max(2, netHeight)}
                      rx="4"
                      fill="#4f46e5"
                    />
                    <text
                      x={xBase + 26}
                      y="190"
                      textAnchor="middle"
                      fontSize="11"
                      fill="#475569"
                    >
                      {point.period}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {data.series.map((point) => (
              <div
                key={point.period}
                className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2 text-xs"
              >
                <div>
                  <p className="font-semibold text-slate-800">{point.period}</p>
                  <p className="text-slate-500">{point.ticketsSold} tickets</p>
                </div>
                <div className="text-right">
                  <p className="font-bold text-indigo-700">
                    {formatCurrency(point.confirmedBookingValue)}
                  </p>
                  <p className="text-slate-500">
                    Gross: {formatCurrency(point.grossBookingValue)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
