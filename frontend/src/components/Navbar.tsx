import { Calendar, LogOut, Menu, QrCode, ShieldCheck, Ticket, X } from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export function Navbar() {
  const { isAuthenticated, isAdmin, user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = () => {
    logout();
    setMobileOpen(false);
    navigate('/login');
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
      isActive
        ? 'bg-indigo-50 text-indigo-700'
        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
        <Link to={isAuthenticated ? '/events' : '/login'} className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
            <Ticket className="h-5 w-5" />
          </div>
          <div>
            <span className="text-lg font-bold tracking-tight text-slate-900">StagePass</span>
            <span className="hidden sm:block text-[11px] font-medium text-slate-500 -mt-1">
              Event Ticket Booking
            </span>
          </div>
        </Link>

        {/* Desktop navigation */}
        <nav className="hidden md:flex items-center gap-2" aria-label="Primary navigation">
          {isAuthenticated ? (
            <>
              <NavLink to="/events" className={navLinkClass}>
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-4 w-4" />
                  Events
                </span>
              </NavLink>
              <NavLink to="/bookings" className={navLinkClass}>
                <span className="inline-flex items-center gap-1.5">
                  <Ticket className="h-4 w-4" />
                  My Bookings
                </span>
              </NavLink>
              <NavLink to="/tickets" className={navLinkClass}>
                <span className="inline-flex items-center gap-1.5">
                  <QrCode className="h-4 w-4" />
                  My Tickets
                </span>
              </NavLink>
              {isAdmin ? (
                <>
                  <NavLink to="/admin" end className={navLinkClass}>
                    <span className="inline-flex items-center gap-1.5">
                      <ShieldCheck className="h-4 w-4" />
                      Admin
                    </span>
                  </NavLink>
                  <NavLink to="/admin/scanner" className={navLinkClass}>
                    <span className="inline-flex items-center gap-1.5">
                      <QrCode className="h-4 w-4" />
                      Scanner
                    </span>
                  </NavLink>
                </>
              ) : null}
            </>
          ) : (
            <>
              <NavLink to="/login" className={navLinkClass}>
                Login
              </NavLink>
              <NavLink to="/register" className={navLinkClass}>
                Register
              </NavLink>
            </>
          )}
        </nav>

        <div className="hidden md:flex items-center gap-3">
          {isAuthenticated && user ? (
            <>
              <div className="flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5">
                <span className="text-xs font-semibold text-slate-800">{user.name}</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                    user.role === 'ADMIN'
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-indigo-100 text-indigo-700'
                  }`}
                >
                  {user.role}
                </span>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 transition-colors"
              >
                <LogOut className="h-4 w-4" />
                Sign Out
              </button>
            </>
          ) : null}
        </div>

        {/* Mobile menu button */}
        <button
          type="button"
          className="md:hidden rounded-lg p-2 text-slate-600 hover:bg-slate-100"
          aria-label="Toggle navigation menu"
          onClick={() => setMobileOpen((prev) => !prev)}
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile drawer */}
      {mobileOpen ? (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-2">
          {isAuthenticated ? (
            <>
              <div className="pb-2 mb-2 border-b border-slate-100 flex items-center justify-between">
                <span className="text-sm font-semibold text-slate-900">{user?.name}</span>
                <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-bold text-indigo-700">
                  {user?.role}
                </span>
              </div>
              <NavLink to="/events" className={navLinkClass} onClick={() => setMobileOpen(false)}>
                Events
              </NavLink>
              <NavLink to="/bookings" className={navLinkClass} onClick={() => setMobileOpen(false)}>
                My Bookings
              </NavLink>
              <NavLink to="/tickets" className={navLinkClass} onClick={() => setMobileOpen(false)}>
                My Tickets
              </NavLink>
              {isAdmin ? (
                <>
                  <NavLink to="/admin" end className={navLinkClass} onClick={() => setMobileOpen(false)}>
                    Admin Dashboard
                  </NavLink>
                  <NavLink
                    to="/admin/scanner"
                    className={navLinkClass}
                    onClick={() => setMobileOpen(false)}
                  >
                    QR Scanner
                  </NavLink>
                </>
              ) : null}
              <button
                type="button"
                onClick={handleLogout}
                className="w-full text-left px-3 py-2 rounded-lg text-sm font-medium text-rose-600 hover:bg-rose-50"
              >
                Sign Out
              </button>
            </>
          ) : (
            <div className="flex flex-col gap-1">
              <NavLink to="/login" className={navLinkClass} onClick={() => setMobileOpen(false)}>
                Login
              </NavLink>
              <NavLink to="/register" className={navLinkClass} onClick={() => setMobileOpen(false)}>
                Register
              </NavLink>
            </div>
          )}
        </div>
      ) : null}
    </header>
  );
}
