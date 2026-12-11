import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  History,
  KeyRound,
  QrCode,
  RefreshCw,
  XCircle,
} from 'lucide-react';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getApiErrorMessage } from '../api/client';
import { getTicketVerificationHistory, verifyTicketToken } from '../api/tickets.api';
import { EmptyState } from '../components/EmptyState';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { QrCameraScanner } from '../components/QrCameraScanner';
import { useToast } from '../context/ToastContext';
import { TicketHistoryItem, TicketStatus, TicketVerificationResponse } from '../types/models';
import { formatEventDate } from '../utils/format';

export function AdminScannerPage() {
  const { showToast } = useToast();
  const [manualToken, setManualToken] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [scanResult, setScanResult] = useState<TicketVerificationResponse | null>(null);

  const [history, setHistory] = useState<TicketHistoryItem[]>([]);
  const [historyStatus, setHistoryStatus] = useState<TicketStatus>('USED');
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState<string | null>(null);

  const loadHistory = useCallback(async (status: TicketStatus) => {
    setHistoryLoading(true);
    setHistoryError(null);
    try {
      const items = await getTicketVerificationHistory({ status });
      setHistory(items);
    } catch (err) {
      setHistoryError(getApiErrorMessage(err, 'Failed to load check-in history.'));
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadHistory(historyStatus);
  }, [loadHistory, historyStatus]);

  const handleVerifyToken = async (rawToken: string) => {
    const trimmed = rawToken.trim();
    if (!trimmed) {
      setScanResult({ status: 'INVALID', message: 'Please enter or scan a ticket token.' });
      return;
    }

    setVerifying(true);
    setCameraError(null);
    try {
      const result = await verifyTicketToken(trimmed);
      setScanResult(result);

      if (result.status === 'SUCCESS') {
        showToast(result.message, 'success');
        setManualToken('');
        await loadHistory(historyStatus);
      } else {
        showToast(result.message, 'error');
      }
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Ticket verification failed.');
      setScanResult({ status: 'INVALID', message: msg });
      showToast(msg, 'error');
    } finally {
      setVerifying(false);
    }
  };

  const handleManualSubmit = (e: FormEvent) => {
    e.preventDefault();
    void handleVerifyToken(manualToken);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            to="/admin"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-indigo-700"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Admin Dashboard
          </Link>
          <h1 className="mt-2 text-2xl font-bold text-slate-900 flex items-center gap-2">
            <QrCode className="h-6 w-6 text-indigo-600" />
            Ticket Verification Scanner
          </h1>
          <p className="text-sm text-slate-600">
            Scan attendee QR passes via camera or enter a ticket token manually for venue check-in.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Camera Scanner */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs space-y-4">
          <h2 className="text-base font-bold text-slate-900">Camera QR Scanner</h2>

          {cameraError ? (
            <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {cameraError}
            </div>
          ) : null}

          <QrCameraScanner
            disabled={verifying}
            onError={(msg) => setCameraError(msg)}
            onScanSuccess={(token) => void handleVerifyToken(token)}
          />
        </section>

        {/* Manual Fallback + Result */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs space-y-5">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-indigo-600" />
              Manual Token Verification
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Fallback when camera access is unavailable or a token is pasted manually.
            </p>
          </div>

          <form onSubmit={handleManualSubmit} className="space-y-3">
            <div>
              <label
                htmlFor="manual-ticket-token"
                className="block text-sm font-medium text-slate-700"
              >
                Manual Ticket Token
              </label>
              <input
                id="manual-ticket-token"
                type="text"
                value={manualToken}
                onChange={(e) => setManualToken(e.target.value)}
                placeholder="Paste or type ticket QR token..."
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <button
              type="submit"
              disabled={verifying}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              <CheckCircle2 className="h-4 w-4" />
              {verifying ? 'Verifying...' : 'Verify Ticket'}
            </button>
          </form>

          {scanResult ? (
            <div
              role="status"
              className={`rounded-2xl border p-4 space-y-2 ${
                scanResult.status === 'SUCCESS'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : scanResult.status === 'ALREADY_USED'
                    ? 'border-amber-200 bg-amber-50 text-amber-900'
                    : 'border-rose-200 bg-rose-50 text-rose-900'
              }`}
            >
              <div className="flex items-start gap-2.5">
                {scanResult.status === 'SUCCESS' ? (
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 mt-0.5" />
                ) : scanResult.status === 'ALREADY_USED' ? (
                  <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600 mt-0.5" />
                ) : (
                  <XCircle className="h-5 w-5 shrink-0 text-rose-600 mt-0.5" />
                )}
                <div className="space-y-1 text-sm">
                  <p className="font-bold">{scanResult.status}</p>
                  <p>{scanResult.message}</p>
                  {scanResult.ticket ? (
                    <div className="pt-1 text-xs space-y-0.5 opacity-90">
                      <p>
                        Ticket: <strong className="font-mono">{scanResult.ticket.ticketCode}</strong>
                      </p>
                      {scanResult.ticket.event ? (
                        <p>
                          Event: <strong>{scanResult.ticket.event.name}</strong> (
                          {scanResult.ticket.event.eventCode})
                        </p>
                      ) : null}
                      {scanResult.ticket.usedAt ? (
                        <p>Checked in at: {formatEventDate(scanResult.ticket.usedAt)}</p>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              </div>
            </div>
          ) : null}
        </section>
      </div>

      {/* Verification History */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <History className="h-5 w-5 text-indigo-600" />
              Ticket Verification History
            </h2>
            <p className="text-xs text-slate-500">
              Audit trail of checked-in and issued digital tickets.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(['USED', 'ACTIVE', 'INVALIDATED'] as TicketStatus[]).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setHistoryStatus(status)}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                  historyStatus === status
                    ? 'bg-indigo-600 text-white'
                    : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {status}
              </button>
            ))}
            <button
              type="button"
              onClick={() => void loadHistory(historyStatus)}
              aria-label="Refresh verification history"
              className="rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
          </div>
        </div>

        {historyLoading ? (
          <LoadingSpinner label="Loading verification history..." />
        ) : historyError ? (
          <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
            {historyError}
          </div>
        ) : history.length === 0 ? (
          <EmptyState
            title={`No ${historyStatus.toLowerCase()} tickets yet`}
            description="Verified check-ins will appear here with timestamps and verifying administrator details."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Ticket</th>
                  <th className="px-4 py-3">Event</th>
                  <th className="px-4 py-3">Attendee</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Checked-In At</th>
                  <th className="px-4 py-3">Verified By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {history.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-900">
                      {item.ticketCode}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{item.event.name}</p>
                      <p className="text-xs text-slate-500">{item.event.eventCode}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      <p className="font-medium text-slate-800">{item.holder.name}</p>
                      <p>{item.holder.email}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                          item.status === 'USED'
                            ? 'bg-indigo-100 text-indigo-800'
                            : item.status === 'ACTIVE'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-rose-100 text-rose-700'
                        }`}
                      >
                        {item.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {item.usedAt ? formatEventDate(item.usedAt) : '—'}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {item.checkedInBy ? (
                        <div>
                          <p className="font-semibold text-slate-800">{item.checkedInBy.name}</p>
                          <p>{item.checkedInBy.email}</p>
                        </div>
                      ) : (
                        '—'
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
