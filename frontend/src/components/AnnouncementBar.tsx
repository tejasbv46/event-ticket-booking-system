import { TicketCheck } from 'lucide-react';

export function AnnouncementBar() {
  return (
    <div className="border-b border-white/10 bg-[#121113] px-4 py-2 text-center text-xs text-[#E7E2DA]">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-x-2.5 gap-y-1">
        <span className="inline-flex items-center gap-1.5 font-semibold text-white">
          <span className="h-1.5 w-1.5 rounded-full bg-[#E05A47]" aria-hidden="true" />
          <TicketCheck className="h-3.5 w-3.5 text-[#E05A47]" />
          Instant QR Passes
        </span>
        <span className="text-[#78716C]" aria-hidden="true">
          |
        </span>
        <span>
          Transparent INR (₹) pricing · Simulated UPI, Card &amp; Net Banking checkout{' '}
          <span className="text-[#A8A29E]">(Demo Platform)</span>
        </span>
      </div>
    </div>
  );
}
