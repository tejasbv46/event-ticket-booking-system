import { Minus, Plus } from 'lucide-react';

interface TicketQuantityStepperProps {
  id: string;
  label: string;
  value: string;
  min?: number;
  max: number;
  disabled?: boolean;
  onChange: (nextValue: string) => void;
}

/**
 * Stepper control ([ -  qty  + ]) allowing both +/- button taps and direct keyboard entry.
 */
export function TicketQuantityStepper({
  id,
  label,
  value,
  min = 1,
  max,
  disabled = false,
  onChange,
}: TicketQuantityStepperProps) {
  const parsed = Number(value);
  const current = Number.isInteger(parsed) && parsed >= min ? parsed : min;
  const effectiveMax = Math.max(min, max);

  const handleDecrement = () => {
    if (disabled) return;
    const next = Math.max(min, current - 1);
    onChange(String(next));
  };

  const handleIncrement = () => {
    if (disabled) return;
    const next = Math.min(effectiveMax, current + 1);
    onChange(String(next));
  };

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="block text-sm font-medium text-slate-700">
          {label}
        </label>
        {!disabled && max > 0 ? (
          <span className="text-xs text-slate-500">Max {max}</span>
        ) : null}
      </div>

      <div
        className={`inline-flex w-full items-center justify-between rounded-xl border px-1.5 py-1 transition-colors ${
          disabled
            ? 'border-slate-200 bg-slate-100'
            : 'border-indigo-300 bg-white focus-within:border-indigo-500 focus-within:ring-2 focus-within:ring-indigo-500/20'
        }`}
      >
        <button
          type="button"
          onClick={handleDecrement}
          disabled={disabled || current <= min}
          aria-label="Decrease seats"
          className="flex h-9 w-10 items-center justify-center rounded-lg text-indigo-600 hover:bg-indigo-50 disabled:cursor-not-allowed disabled:text-slate-300 disabled:hover:bg-transparent transition-colors"
        >
          <Minus className="h-4 w-4 stroke-[2.5]" />
        </button>

        <input
          id={id}
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          disabled={disabled}
          value={value}
          onChange={(e) => {
            const cleaned = e.target.value.replace(/[^0-9]/g, '');
            onChange(cleaned);
          }}
          className="w-full bg-transparent text-center text-base font-bold tabular-nums text-slate-900 focus:outline-none disabled:text-slate-400"
        />

        <button
          type="button"
          onClick={handleIncrement}
          disabled={disabled || current >= effectiveMax}
          aria-label="Increase seats"
          className="flex h-9 w-10 items-center justify-center rounded-lg text-indigo-600 hover:bg-indigo-50 disabled:cursor-not-allowed disabled:text-slate-300 disabled:hover:bg-transparent transition-colors"
        >
          <Plus className="h-4 w-4 stroke-[2.5]" />
        </button>
      </div>
    </div>
  );
}
