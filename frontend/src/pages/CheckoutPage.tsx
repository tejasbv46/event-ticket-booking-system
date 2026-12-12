import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  Calendar,
  CheckCircle2,
  CreditCard,
  Info,
  Lock,
  MapPin,
  QrCode,
  ShieldCheck,
  Smartphone,
  Ticket,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { FormEvent, useEffect, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { getApiErrorMessage } from '../api/client';
import { listUpcomingEvents, searchEvents } from '../api/events.api';
import { confirmMockPayment, createPaymentAttempt } from '../api/payments.api';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { TicketQuantityStepper } from '../components/TicketQuantityStepper';
import { useToast } from '../context/ToastContext';
import {
  BookingItem,
  CreatePaymentAttemptPayload,
  EventItem,
  PaymentAttemptItem,
  PaymentMethod,
} from '../types/models';
import { formatCurrency, formatEventDate } from '../utils/format';
import { saveIssuedTicketTokens } from '../utils/ticketTokenCache';

const UPI_APPS = ['GPay', 'PhonePe', 'Paytm', 'BHIM'] as const;

const INDIAN_BANKS = [
  { code: 'HDFC', name: 'HDFC Bank (Demo)' },
  { code: 'ICICI', name: 'ICICI Bank (Demo)' },
  { code: 'SBI', name: 'State Bank of India (Demo)' },
  { code: 'AXIS', name: 'Axis Bank (Demo)' },
  { code: 'KOTAK', name: 'Kotak Mahindra Bank (Demo)' },
  { code: 'DEMO_DECLINE', name: 'Demo Decline Bank (Test Failure)' },
] as const;

function detectDemoCardBrand(digits: string): string {
  if (digits.startsWith('4')) return 'Demo Visa';
  if (digits.startsWith('5')) return 'Demo Mastercard';
  if (digits.startsWith('6')) return 'Demo RuPay';
  return 'Demo Card';
}

function generateIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `idem-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function CheckoutPage() {
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { showToast } = useToast();

  const statePayload = location.state as { event?: EventItem; tickets?: number } | null;
  const eventId = statePayload?.event?.id ?? searchParams.get('eventId') ?? '';
  const initialTickets = Math.max(
    1,
    Number(statePayload?.tickets ?? searchParams.get('tickets') ?? 1) || 1
  );

  const [event, setEvent] = useState<EventItem | null>(statePayload?.event ?? null);
  const [loadingEvent, setLoadingEvent] = useState(!statePayload?.event && Boolean(eventId));
  const [loadError, setLoadError] = useState<string | null>(null);

  const [ticketsInput, setTicketsInput] = useState(String(initialTickets));
  const [method, setMethod] = useState<PaymentMethod>('UPI');

  // UPI state
  const [upiApp, setUpiApp] = useState<string>('GPay');
  const [upiHandle, setUpiHandle] = useState('stagepass.user@okicici');

  // Card state (kept strictly client-side; raw card number & CVV are never sent to the backend)
  const [cardholderName, setCardholderName] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');

  // Net Banking state
  const [bankCode, setBankCode] = useState<string>('HDFC');
  const [pendingBankAttempt, setPendingBankAttempt] = useState<PaymentAttemptItem | null>(null);

  // Submission state
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() => generateIdempotencyKey());
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmedResult, setConfirmedResult] = useState<{
    payment: PaymentAttemptItem;
    booking: BookingItem;
  } | null>(null);

  useEffect(() => {
    if (statePayload?.event || !eventId) {
      if (!eventId) setLoadError('No event selected for checkout.');
      return;
    }

    let active = true;
    const fetchEvent = async () => {
      setLoadingEvent(true);
      setLoadError(null);
      try {
        const upcoming = await listUpcomingEvents();
        let found = upcoming.find((ev) => ev.id === eventId) ?? null;
        if (!found) {
          const all = await searchEvents({ startDate: new Date(0).toISOString() });
          found = all.find((ev) => ev.id === eventId) ?? null;
        }
        if (!active) return;
        if (!found) {
          setLoadError('Event not found.');
        } else {
          setEvent(found);
        }
      } catch (err) {
        if (active) setLoadError(getApiErrorMessage(err, 'Unable to load checkout event.'));
      } finally {
        if (active) setLoadingEvent(false);
      }
    };

    void fetchEvent();
    return () => {
      active = false;
    };
  }, [eventId, statePayload?.event]);

  if (loadingEvent) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12">
        <LoadingSpinner label="Preparing demo checkout..." />
      </div>
    );
  }

  if (loadError || !event) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-8 text-center">
          <p className="text-base font-semibold text-rose-800">
            {loadError ?? 'Event not found for checkout.'}
          </p>
          <Link
            to="/events"
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            <ArrowLeft className="h-4 w-4" />
            Browse Events
          </Link>
        </div>
      </div>
    );
  }

  const parsedTickets = Number(ticketsInput);
  const validQuantity =
    Number.isInteger(parsedTickets) && parsedTickets >= 1 && parsedTickets <= event.availableSeats;
  const totalAmount = validQuantity ? event.ticketPrice * parsedTickets : 0;

  const validateClientMethodInputs = (): CreatePaymentAttemptPayload | null => {
    if (!validQuantity) {
      setError(`Please select between 1 and ${event.availableSeats} tickets.`);
      return null;
    }

    if (method === 'UPI') {
      const trimmedHandle = upiHandle.trim();
      if (!/^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+$/.test(trimmedHandle)) {
        setError('Please enter a valid demo UPI ID (e.g., name@okicici).');
        return null;
      }
      return {
        eventId: event.id,
        tickets: parsedTickets,
        method: 'UPI',
        idempotencyKey,
        demoInput: {
          upiApp,
          upiHandle: trimmedHandle,
        },
      };
    }

    if (method === 'CARD') {
      const name = cardholderName.trim();
      const digits = cardNumber.replace(/\D/g, '');
      const expiryOk = /^(0[1-9]|1[0-2])\/\d{2}$/.test(cardExpiry.trim());
      const cvvOk = /^\d{3,4}$/.test(cardCvv.trim());

      if (name.length < 2) {
        setError('Please enter the cardholder name (demo validation).');
        return null;
      }
      if (digits.length < 12 || digits.length > 19) {
        setError('Please enter a 12-19 digit demo card number (not charged or stored).');
        return null;
      }
      if (!expiryOk) {
        setError('Please enter a valid demo expiry date in MM/YY format.');
        return null;
      }
      if (!cvvOk) {
        setError('Please enter a 3 or 4 digit demo CVV (never transmitted or stored).');
        return null;
      }

      // Security: Only send non-sensitive cardholder name, detected brand, and last 4 digits.
      return {
        eventId: event.id,
        tickets: parsedTickets,
        method: 'CARD',
        idempotencyKey,
        demoInput: {
          cardholderName: name,
          cardBrand: detectDemoCardBrand(digits),
          last4: digits.slice(-4),
        },
      };
    }

    const bank = INDIAN_BANKS.find((b) => b.code === bankCode) ?? INDIAN_BANKS[0];
    return {
      eventId: event.id,
      tickets: parsedTickets,
      method: 'NET_BANKING',
      idempotencyKey,
      demoInput: {
        bankCode: bank.code,
        bankName: bank.name,
      },
    };
  };

  const finalizePaymentAttempt = async (
    attemptId: string,
    scenario: 'AUTO' | 'DECLINE' = 'AUTO'
  ) => {
    setProcessing(true);
    setError(null);
    try {
      const result = await confirmMockPayment(attemptId, scenario);
      if (result.payment.status === 'SUCCESS' && result.booking) {
        saveIssuedTicketTokens(result.booking.issuedTickets);
        setPendingBankAttempt(null);
        setConfirmedResult({ payment: result.payment, booking: result.booking });
        showToast('Simulated payment succeeded and booking confirmed!', 'success');
      } else {
        setPendingBankAttempt(null);
        setIdempotencyKey(generateIdempotencyKey());
        setError(
          result.payment.failureReason ?? 'Simulated payment failed. No booking was created.'
        );
      }
    } catch (err) {
      setPendingBankAttempt(null);
      setIdempotencyKey(generateIdempotencyKey());
      setError(getApiErrorMessage(err, 'Payment processing failed.'));
    } finally {
      setProcessing(false);
    }
  };

  const handleCheckoutSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const payload = validateClientMethodInputs();
    if (!payload) return;

    setProcessing(true);
    try {
      const attempt = await createPaymentAttempt(payload);
      if (method === 'NET_BANKING') {
        setPendingBankAttempt(attempt);
        setProcessing(false);
        return;
      }
      await finalizePaymentAttempt(attempt.id, 'AUTO');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to initiate simulated payment.'));
      setProcessing(false);
    }
  };

  if (confirmedResult) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-10 space-y-6">
        <div className="rounded-2xl border border-emerald-200 bg-white p-6 sm:p-8 shadow-sm space-y-6">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <div>
              <span className="inline-flex rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold uppercase text-amber-800">
                Simulated / Demo Payment
              </span>
              <h1 className="mt-1.5 text-2xl font-bold text-slate-900">Booking Confirmed!</h1>
              <p className="text-sm text-slate-600">
                Your simulated payment succeeded and individual QR digital passes are ready.
              </p>
            </div>
          </div>

          <dl className="grid grid-cols-1 gap-3 rounded-xl bg-slate-50 p-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs text-slate-500">Event</dt>
              <dd className="font-semibold text-slate-900">{event.name}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Transaction Reference</dt>
              <dd className="font-mono font-semibold text-slate-900">
                {confirmedResult.payment.transactionRef}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Payment Method</dt>
              <dd className="font-semibold text-slate-900">
                {confirmedResult.payment.method.replace('_', ' ')} (Demo)
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Amount Paid (Simulated)</dt>
              <dd className="font-bold text-emerald-700">
                {formatCurrency(confirmedResult.payment.amount)}
              </dd>
            </div>
          </dl>

          <div className="flex flex-col gap-3 sm:flex-row">
            <Link
              to={`/tickets?bookingId=${confirmedResult.booking.id}`}
              className="flex-1 inline-flex items-center justify-center gap-2 rounded-lg bg-[#C83E2B] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#AE3221]"
            >
              <QrCode className="h-4 w-4" />
              View Digital QR Tickets
            </Link>
            <Link
              to="/bookings"
              className="flex-1 inline-flex items-center justify-center gap-2 rounded-lg border border-[#D6CFC4] bg-white px-4 py-2.5 text-sm font-semibold text-[#141416] hover:border-[#141416]"
            >
              View Payment &amp; Booking History
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div className="space-y-2">
        <Link
          to={`/events/${event.id}`}
          state={{ event }}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-indigo-700"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Event Details
        </Link>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Simulated Indian Checkout</h1>
      </div>

      <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
        <Info className="h-5 w-5 shrink-0 text-amber-600 mt-0.5" />
        <p>
          <strong>Simulated / Demo Payment Only:</strong> No real money is transferred, and actual
          card numbers, CVV, UPI PINs, or banking passwords are never collected or stored.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left: Payment Method Selector & Forms */}
        <section className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs space-y-6">
          {pendingBankAttempt ? (
            <div className="space-y-5 rounded-2xl border border-indigo-200 bg-indigo-50/50 p-5 sm:p-6">
              <div className="flex items-center gap-2.5 text-indigo-900">
                <Building2 className="h-6 w-6 text-indigo-600" />
                <div>
                  <h2 className="text-lg font-bold">Demo Bank Authorization Screen</h2>
                  <p className="text-xs text-slate-600">
                    Simulated Net Banking redirect for{' '}
                    <strong>
                      {String(pendingBankAttempt.displayMeta?.bankName ?? 'Selected Demo Bank')}
                    </strong>
                  </p>
                </div>
              </div>

              <div className="rounded-xl bg-white p-4 text-sm space-y-1.5 border border-indigo-100">
                <p>
                  <span className="text-slate-500">Transaction Ref:</span>{' '}
                  <strong className="font-mono">{pendingBankAttempt.transactionRef}</strong>
                </p>
                <p>
                  <span className="text-slate-500">Demo Amount:</span>{' '}
                  <strong className="text-indigo-700">
                    {formatCurrency(pendingBankAttempt.amount)}
                  </strong>
                </p>
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  disabled={processing}
                  onClick={() => void finalizePaymentAttempt(pendingBankAttempt.id, 'AUTO')}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  <ShieldCheck className="h-4 w-4" />
                  {processing ? 'Authorizing...' : 'Complete Demo Bank Payment'}
                </button>
                <button
                  type="button"
                  disabled={processing}
                  onClick={() => void finalizePaymentAttempt(pendingBankAttempt.id, 'DECLINE')}
                  className="inline-flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                >
                  Simulate Bank Decline
                </button>
                <button
                  type="button"
                  disabled={processing}
                  onClick={() => {
                    setPendingBankAttempt(null);
                    setIdempotencyKey(generateIdempotencyKey());
                  }}
                  className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleCheckoutSubmit} className="space-y-6" noValidate>
              <div>
                <h2 className="text-base font-bold text-slate-900">Choose Payment Method</h2>
                <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  <button
                    type="button"
                    onClick={() => {
                      setMethod('UPI');
                      setError(null);
                    }}
                    className={`flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold transition-colors ${
                      method === 'UPI'
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <Smartphone className="h-4 w-4" />
                    UPI
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMethod('CARD');
                      setError(null);
                    }}
                    className={`flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold transition-colors ${
                      method === 'CARD'
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <CreditCard className="h-4 w-4" />
                    Credit/Debit Card
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMethod('NET_BANKING');
                      setError(null);
                    }}
                    className={`flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold transition-colors ${
                      method === 'NET_BANKING'
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <Building2 className="h-4 w-4" />
                    Net Banking
                  </button>
                </div>
              </div>

              {method === 'UPI' ? (
                <div className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5">
                  <div className="flex flex-col sm:flex-row items-center gap-5">
                    <div className="rounded-2xl border border-slate-200 bg-white p-3 text-center shrink-0">
                      <QRCodeSVG
                        value={`upi://demo-only?pa=stagepass.demo@okaxis&pn=StagePassDemo&am=${totalAmount}&cu=INR`}
                        size={132}
                        level="M"
                      />
                    </div>
                    <div className="space-y-2 text-sm">
                      <p className="font-bold text-slate-900">Demo UPI QR Code</p>
                      <p className="text-xs text-amber-800 bg-amber-100/80 rounded-lg px-2.5 py-1.5 font-medium inline-flex items-center gap-1.5">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                        Demo QR only — not a real payment QR.
                      </p>
                      <p className="text-xs text-slate-600">
                        Demo UPI ID:{' '}
                        <strong className="font-mono text-slate-900">stagepass.demo@okaxis</strong>
                      </p>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {UPI_APPS.map((app) => (
                          <button
                            key={app}
                            type="button"
                            onClick={() => setUpiApp(app)}
                            className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                              upiApp === app
                                ? 'bg-indigo-600 text-white'
                                : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            {app}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="demo-upi-id"
                      className="block text-sm font-medium text-slate-700"
                    >
                      Your Demo UPI ID ({upiApp})
                    </label>
                    <input
                      id="demo-upi-id"
                      type="text"
                      value={upiHandle}
                      onChange={(e) => setUpiHandle(e.target.value)}
                      placeholder="yourname@okicici"
                      className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                    />
                    <p className="mt-1 text-xs text-slate-500">
                      Tip: Enter <code className="font-mono">decline@demoupi</code> to test a
                      simulated payment failure.
                    </p>
                  </div>
                </div>
              ) : null}

              {method === 'CARD' ? (
                <div className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5">
                  <div className="flex items-center gap-2 text-xs text-slate-600">
                    <Lock className="h-3.5 w-3.5 text-emerald-600" />
                    Demo validation only — card numbers and CVVs are never sent or saved to the
                    server.
                  </div>

                  <div>
                    <label
                      htmlFor="cardholder-name"
                      className="block text-sm font-medium text-slate-700"
                    >
                      Cardholder Name
                    </label>
                    <input
                      id="cardholder-name"
                      type="text"
                      value={cardholderName}
                      onChange={(e) => setCardholderName(e.target.value)}
                      placeholder="Aarav Mehta"
                      className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="demo-card-number"
                      className="block text-sm font-medium text-slate-700"
                    >
                      Card Number (Demo)
                    </label>
                    <input
                      id="demo-card-number"
                      type="text"
                      inputMode="numeric"
                      maxLength={19}
                      value={cardNumber}
                      onChange={(e) => setCardNumber(e.target.value.replace(/[^\d\s]/g, ''))}
                      placeholder="4242 4242 4242 4242 (end with 0002 to simulate decline)"
                      className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="demo-card-expiry"
                        className="block text-sm font-medium text-slate-700"
                      >
                        Expiry Date
                      </label>
                      <input
                        id="demo-card-expiry"
                        type="text"
                        maxLength={5}
                        value={cardExpiry}
                        onChange={(e) => setCardExpiry(e.target.value)}
                        placeholder="MM/YY"
                        className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="demo-card-cvv"
                        className="block text-sm font-medium text-slate-700"
                      >
                        CVV
                      </label>
                      <input
                        id="demo-card-cvv"
                        type="password"
                        inputMode="numeric"
                        maxLength={4}
                        value={cardCvv}
                        onChange={(e) => setCardCvv(e.target.value.replace(/\D/g, ''))}
                        placeholder="123"
                        className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              ) : null}

              {method === 'NET_BANKING' ? (
                <div className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5">
                  <div>
                    <label
                      htmlFor="indian-bank-select"
                      className="block text-sm font-medium text-slate-700"
                    >
                      Select Indian Bank (Demo)
                    </label>
                    <select
                      id="indian-bank-select"
                      value={bankCode}
                      onChange={(e) => setBankCode(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                    >
                      {INDIAN_BANKS.map((bank) => (
                        <option key={bank.code} value={bank.code}>
                          {bank.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <p className="text-xs text-slate-600">
                    Proceeding opens a simulated bank confirmation screen—no external bank
                    redirect or credential entry occurs.
                  </p>
                </div>
              ) : null}

              {error ? (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
                >
                  {error}
                </div>
              ) : null}

              <button
                type="submit"
                disabled={processing || !validQuantity}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#C83E2B] px-5 py-3 text-sm font-semibold text-white shadow-xs hover:bg-[#AE3221] disabled:cursor-not-allowed disabled:bg-[#E7E2DA] disabled:text-[#78716C] transition-colors"
              >
                <Ticket className="h-4 w-4" />
                {processing
                  ? 'Processing Simulated Payment...'
                  : `Pay ${formatCurrency(totalAmount)} (Demo)`}
              </button>
            </form>
          )}
        </section>

        {/* Right: Order Summary */}
        <aside className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs h-fit space-y-4">
          <h2 className="text-lg font-bold text-slate-900">Order Summary</h2>

          <div className="space-y-2 border-b border-slate-100 pb-4 text-sm">
            <p className="font-bold text-slate-900">{event.name}</p>
            <p className="flex items-center gap-2 text-xs text-slate-600">
              <Calendar className="h-3.5 w-3.5 text-slate-400 shrink-0" />
              <span>{formatEventDate(event.dateTime)}</span>
            </p>
            <p className="flex items-center gap-2 text-xs text-slate-600">
              <MapPin className="h-3.5 w-3.5 text-slate-400 shrink-0" />
              <span>{event.venue}</span>
            </p>
          </div>

          <TicketQuantityStepper
            id="checkout-tickets"
            label="Ticket Quantity"
            value={ticketsInput}
            max={event.availableSeats}
            disabled={processing || Boolean(pendingBankAttempt)}
            onChange={(next) => {
              setTicketsInput(next);
              setIdempotencyKey(generateIdempotencyKey());
            }}
          />

          <dl className="space-y-2 border-t border-slate-100 pt-4 text-sm">
            <div className="flex items-center justify-between text-slate-600">
              <dt>Price per ticket</dt>
              <dd className="font-medium text-slate-900">{formatCurrency(event.ticketPrice)}</dd>
            </div>
            <div className="flex items-center justify-between text-slate-600">
              <dt>Selected method</dt>
              <dd className="font-medium text-slate-900">{method.replace('_', ' ')}</dd>
            </div>
            <div className="flex items-center justify-between border-t border-[#F0ECE4] pt-3 text-base font-bold text-[#141416]">
              <dt>Booking Total</dt>
              <dd className="tabular-nums text-[#C83E2B]">{formatCurrency(totalAmount)}</dd>
            </div>
          </dl>
        </aside>
      </div>
    </div>
  );
}
