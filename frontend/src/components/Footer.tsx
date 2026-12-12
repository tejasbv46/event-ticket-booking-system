import { ShieldCheck, Ticket } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export function Footer() {
  const { isAuthenticated, isAdmin } = useAuth();

  return (
    <footer className="mt-16 border-t border-[#292524] bg-[#121113] text-[#D6CFC4]">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
          <div className="md:col-span-5 space-y-4">
            <Link to="/" className="inline-flex items-center gap-3 group">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#C83E2B] text-white font-bold tracking-tight">
                <Ticket className="h-5 w-5" />
              </div>
              <div>
                <span className="block text-base font-bold tracking-tight text-white">
                  StagePass
                </span>
                <span className="block text-[11px] font-medium text-[#A8A29E]">
                  Curated Live Events · India
                </span>
              </div>
            </Link>

            <p className="max-w-sm text-sm leading-relaxed text-[#A8A29E]">
              An editorial event discovery and ticketing platform featuring real-time PostgreSQL seat
              inventory locking, cryptographic SHA-256 QR passes, and simulated Indian checkout.
            </p>

            <div className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs text-[#E7E2DA]">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#E05A47]" />
              <span>Portfolio demo only — no real money or live payment gateways.</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 md:col-span-7 text-sm">
            <div className="space-y-3">
              <h3 className="text-[11px] font-bold uppercase tracking-[0.14em] text-white">
                Discover
              </h3>
              <ul className="space-y-2.5 text-xs text-[#A8A29E]">
                <li>
                  <Link to="/" className="hover:text-white transition-colors">
                    Homepage
                  </Link>
                </li>
                <li>
                  <Link to="/events" className="hover:text-white transition-colors">
                    Explore Events
                  </Link>
                </li>
                <li>
                  <a href="/#categories" className="hover:text-white transition-colors">
                    Categories
                  </a>
                </li>
                <li>
                  <a href="/#trending" className="hover:text-white transition-colors">
                    Trending Shows
                  </a>
                </li>
              </ul>
            </div>

            <div className="space-y-3">
              <h3 className="text-[11px] font-bold uppercase tracking-[0.14em] text-white">
                Tickets &amp; Account
              </h3>
              <ul className="space-y-2.5 text-xs text-[#A8A29E]">
                <li>
                  <Link to="/bookings" className="hover:text-white transition-colors">
                    My Bookings
                  </Link>
                </li>
                <li>
                  <Link to="/tickets" className="hover:text-white transition-colors">
                    Digital QR Passes
                  </Link>
                </li>
                {!isAuthenticated ? (
                  <>
                    <li>
                      <Link to="/login" className="hover:text-white transition-colors">
                        Sign In
                      </Link>
                    </li>
                    <li>
                      <Link to="/register" className="hover:text-white transition-colors">
                        Create Account
                      </Link>
                    </li>
                  </>
                ) : null}
              </ul>
            </div>

            <div className="space-y-3">
              <h3 className="text-[11px] font-bold uppercase tracking-[0.14em] text-white">
                Organizers
              </h3>
              <ul className="space-y-2.5 text-xs text-[#A8A29E]">
                {isAdmin ? (
                  <>
                    <li>
                      <Link to="/admin" className="hover:text-white transition-colors">
                        Organizer Console
                      </Link>
                    </li>
                    <li>
                      <Link to="/admin/scanner" className="hover:text-white transition-colors">
                        Gate QR Scanner
                      </Link>
                    </li>
                  </>
                ) : (
                  <li>
                    <a href="/#how-it-works" className="hover:text-white transition-colors">
                      How Booking Works
                    </a>
                  </li>
                )}
                <li>
                  <a href="/#faq" className="hover:text-white transition-colors">
                    Ticketing FAQ
                  </a>
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-3 border-t border-white/10 pt-6 text-xs text-[#78716C] sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} StagePass Event Ticketing. All INR amounts formatted with en-IN.</p>
          <p>Sample showcase visuals &amp; simulated payment telemetry clearly labeled.</p>
        </div>
      </div>
    </footer>
  );
}
