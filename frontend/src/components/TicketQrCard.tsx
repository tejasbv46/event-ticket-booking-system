import { Calendar, CheckCircle2, MapPin, QrCode, RefreshCw, ShieldAlert } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { DigitalTicketItem } from '../types/models';
import { formatEventDate } from '../utils/format';

interface TicketQrCardProps {
  ticket: DigitalTicketItem;
  qrToken: string | null;
  reissuing: boolean;
  onReissue: (ticketId: string) => void;
}

export function TicketQrCard({ ticket, qrToken, reissuing, onReissue }: TicketQrCardProps) {
  const statusStyles = {
    ACTIVE: 'bg-emerald-100 text-emerald-800',
    USED: 'bg-indigo-100 text-indigo-800',
    INVALIDATED: 'bg-rose-100 text-rose-700',
  }[ticket.status];

  return (
    <article className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide ${statusStyles}`}>
            {ticket.status}
          </span>
          <span className="rounded-md bg-slate-100 px-2.5 py-1 font-mono text-xs font-semibold text-slate-800">
            {ticket.ticketCode}
          </span>
        </div>

        <div>
          <h2 className="text-lg font-bold text-slate-900">
            {ticket.event?.name ?? 'Event Digital Pass'}
          </h2>
          {ticket.event ? (
            <div className="mt-2 space-y-1 text-sm text-slate-600">
              <p className="flex items-center gap-1.5">
                <Calendar className="h-4 w-4 shrink-0 text-slate-400" />
                <span>{formatEventDate(ticket.event.dateTime)}</span>
              </p>
              <p className="flex items-center gap-1.5">
                <MapPin className="h-4 w-4 shrink-0 text-slate-400" />
                <span>{ticket.event.venue}</span>
              </p>
            </div>
          ) : null}
        </div>

        <div className="rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600 space-y-1">
          <p className="truncate">
            <span className="font-semibold text-slate-800">Booking Ref:</span>{' '}
            <span className="font-mono">{ticket.bookingId}</span>
          </p>
          <p>
            <span className="font-semibold text-slate-800">Issued:</span>{' '}
            {formatEventDate(ticket.issuedAt)}
          </p>
          {ticket.usedAt ? (
            <p>
              <span className="font-semibold text-slate-800">Checked In:</span>{' '}
              {formatEventDate(ticket.usedAt)}
            </p>
          ) : null}
        </div>
      </div>

      <div className="border-t border-slate-100 pt-4">
        {ticket.status === 'ACTIVE' ? (
          qrToken ? (
            <div className="flex flex-col items-center gap-3">
              <div
                role="img"
                aria-label={`QR code for ${ticket.ticketCode}`}
                className="rounded-2xl border border-slate-200 bg-white p-3 shadow-xs"
              >
                <QRCodeSVG value={qrToken} size={148} level="M" />
              </div>
              <button
                type="button"
                disabled={reissuing}
                onClick={() => onReissue(ticket.id)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${reissuing ? 'animate-spin' : ''}`} />
                {reissuing ? 'Reissuing...' : 'Reissue QR Pass'}
              </button>
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-indigo-200 bg-indigo-50/50 p-4 text-center space-y-3">
              <QrCode className="mx-auto h-7 w-7 text-indigo-600" />
              <p className="text-xs text-slate-600">
                For your security, only a cryptographic hash is stored on the server. Generate a
                fresh QR pass to display this ticket on this device (invalidates any previous QR).
              </p>
              <button
                type="button"
                disabled={reissuing}
                onClick={() => onReissue(ticket.id)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${reissuing ? 'animate-spin' : ''}`} />
                {reissuing ? 'Reissuing...' : 'Reissue QR Pass'}
              </button>
            </div>
          )
        ) : ticket.status === 'USED' ? (
          <div className="flex items-center justify-center gap-2 rounded-xl bg-indigo-50 px-3 py-3 text-xs font-semibold text-indigo-800">
            <CheckCircle2 className="h-4 w-4" />
            Ticket checked in &amp; used
          </div>
        ) : (
          <div className="flex items-center justify-center gap-2 rounded-xl bg-rose-50 px-3 py-3 text-xs font-semibold text-rose-700">
            <ShieldAlert className="h-4 w-4" />
            Ticket invalidated (booking cancelled)
          </div>
        )}
      </div>
    </article>
  );
}
