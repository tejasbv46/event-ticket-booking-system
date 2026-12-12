import { Calendar, LogOut, Menu, QrCode, ShieldCheck, Ticket, UserCheck, X } from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { AnnouncementBar } from './AnnouncementBar';

export function Navbar() {
  const { isAuthenticated, isAdmin, user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = () => {
    setMobileOpen(false);
    navigate('/login', { replace: true });
    logout();
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
      isActive
        ? 'bg-[#121113] text-[#FAF8F5]'
        : 'text-[#57534E] hover:text-[#141416] hover:bg-[#EFECE6]'
    }`;

  const anchorLinkClass =
    'px-3 py-2 rounded-lg text-sm font-medium text-[#57534E] hover:text-[#141416] hover:bg-[#EFECE6] transition-colors';

  return (
    <div className="sticky top-0 z-40">
      <AnnouncementBar />
      <header className="border-b border-[#E7E2DA] bg-[#FAF8F5]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
          <Link
            to="/"
            className="flex items-center gap-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C83E2B] rounded-lg"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#121113] text-[#FAF8F5] shadow-xs">
              <Ticket className="h-5 w-5 text-[#E05A47]" />
            </div>
            <div>
              <span className="text-lg font-bold tracking-tight text-[#141416] leading-none block">
                StagePass
              </span>
              <span className="hidden sm:block text-[11px] font-medium text-[#57534E] mt-0.5">
                Curated Live Events
              </span>
            </div>
          </Link>

          {/* Desktop navigation */}
          <nav className="hidden md:flex items-center gap-1" aria-label="Primary navigation">
            <NavLink to="/events" className={navLinkClass}>
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-4 w-4" />
                Explore
              </span>
            </NavLink>
            <a href="/#categories" className={anchorLinkClass}>
              Categories
            </a>
            <NavLink to="/bookings" className={navLinkClass}>
              <span className="inline-flex items-center gap-1.5">
                <Ticket className="h-4 w-4" />
                My Bookings
              </span>
            </NavLink>
            {isAuthenticated ? (
              <>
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
            ) : null}
          </nav>

          {/* Right auth / profile actions */}
          <div className="hidden md:flex items-center gap-2.5">
            {isAuthenticated && user ? (
              <>
                <div className="flex items-center gap-2 rounded-full border border-[#E7E2DA] bg-white px-3 py-1.5">
                  <UserCheck className="h-3.5 w-3.5 text-[#0F766E]" />
                  <span className="text-xs font-semibold text-[#141416]">{user.name}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                      user.role === 'ADMIN'
                        ? 'bg-amber-100 text-amber-900'
                        : 'bg-[#F5EFE6] text-[#57534E]'
                    }`}
                  >
                    {user.role}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#D6CFC4] bg-white px-3 py-2 text-xs font-semibold text-[#141416] hover:border-[#141416] transition-colors"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign Out
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-lg border border-[#D6CFC4] bg-white px-3.5 py-2 text-xs font-semibold text-[#141416] hover:border-[#141416] transition-colors"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  className="rounded-lg bg-[#C83E2B] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#AE3221] transition-colors"
                >
                  Create Account
                </Link>
              </>
            )}
          </div>

          {/* Mobile menu button */}
          <button
            type="button"
            className="md:hidden rounded-lg p-2 text-[#141416] hover:bg-[#EFECE6]"
            aria-label="Toggle navigation menu"
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((prev) => !prev)}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {/* Mobile drawer */}
        {mobileOpen ? (
          <div className="md:hidden border-t border-[#E7E2DA] bg-white px-4 py-4 space-y-2">
            {isAuthenticated && user ? (
              <>
                <div className="pb-2.5 mb-2 border-b border-[#F0ECE4] flex items-center justify-between">
                  <span className="text-sm font-semibold text-[#141416]">{user.name}</span>
                  <span className="rounded-full bg-[#F5EFE6] px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#57534E]">
                    {user.role}
                  </span>
                </div>
                <NavLink to="/events" className={navLinkClass} onClick={() => setMobileOpen(false)}>
                  Explore Events
                </NavLink>
                <a
                  href="/#categories"
                  className={`block ${anchorLinkClass}`}
                  onClick={() => setMobileOpen(false)}
                >
                  Categories
                </a>
                <NavLink
                  to="/bookings"
                  className={navLinkClass}
                  onClick={() => setMobileOpen(false)}
                >
                  My Bookings
                </NavLink>
                <NavLink to="/tickets" className={navLinkClass} onClick={() => setMobileOpen(false)}>
                  My Tickets
                </NavLink>
                {isAdmin ? (
                  <>
                    <NavLink
                      to="/admin"
                      end
                      className={navLinkClass}
                      onClick={() => setMobileOpen(false)}
                    >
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
                  className="w-full text-left px-3 py-2 rounded-lg text-sm font-semibold text-[#BE123C] hover:bg-rose-50"
                >
                  Sign Out
                </button>
              </>
            ) : (
              <div className="flex flex-col gap-1.5">
                <Link
                  to="/"
                  className={anchorLinkClass}
                  onClick={() => setMobileOpen(false)}
                >
                  Explore Showcase
                </Link>
                <a
                  href="/#categories"
                  className={anchorLinkClass}
                  onClick={() => setMobileOpen(false)}
                >
                  Categories
                </a>
                <Link
                  to="/bookings"
                  className={anchorLinkClass}
                  onClick={() => setMobileOpen(false)}
                >
                  My Bookings
                </Link>
                <div className="pt-2 flex gap-2">
                  <Link
                    to="/login"
                    className="flex-1 text-center rounded-lg border border-[#D6CFC4] bg-white px-3 py-2 text-sm font-semibold text-[#141416]"
                    onClick={() => setMobileOpen(false)}
                  >
                    Login
                  </Link>
                  <Link
                    to="/register"
                    className="flex-1 text-center rounded-lg bg-[#C83E2B] px-3 py-2 text-sm font-semibold text-white"
                    onClick={() => setMobileOpen(false)}
                  >
                    Create Account
                  </Link>
                </div>
              </div>
            )}
          </div>
        ) : null}
      </header>
    </div>
  );
}
