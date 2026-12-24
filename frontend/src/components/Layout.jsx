import { Link, NavLink } from 'react-router-dom';
import { LogOut, RefreshCw } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import NotificationBell from './NotificationBell.jsx';

export default function Layout({
  children,
  apiHealth,
  onRefreshHealth,
  alerts = [],
  unreadCount = 0,
  onMarkAllRead,
  onClearAlerts,
}) {
  const { user, isAuthenticated, logout } = useAuth();
  const isConnected = apiHealth?.connected;
  const isLoading = apiHealth?.loading;

  return (
    <div className="flex min-h-screen flex-col bg-navy-950 text-slate-100">
      {/* Clean sports-broadcast top navigation bar */}
      <header className="sticky top-0 z-40 border-b border-navy-750 bg-[#0e141d]">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-3 sm:px-5">
          {/* Wordmark */}
          <Link to="/" className="flex shrink-0 items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-live-500 text-xs font-black text-white">
              K
            </span>
            <span className="font-display text-base font-extrabold tracking-tight text-white sm:text-lg">
              krikbuzz<span className="font-semibold text-live-400">.live</span>
            </span>
          </Link>

          {/* Primary Nav */}
          <nav aria-label="Primary navigation" className="flex items-center gap-0.5 sm:gap-1">
            <NavLink
              to="/"
              end
              className={({ isActive }) =>
                `rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors sm:px-3 sm:text-sm ${
                  isActive
                    ? 'bg-navy-800 text-white'
                    : 'text-slate-400 hover:text-white'
                }`
              }
            >
              Live
            </NavLink>
            <NavLink
              to="/matches"
              className={({ isActive }) =>
                `rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors sm:px-3 sm:text-sm ${
                  isActive
                    ? 'bg-navy-800 text-white'
                    : 'text-slate-400 hover:text-white'
                }`
              }
            >
              Matches
            </NavLink>
            {!isAuthenticated && (
              <>
                <NavLink
                  to="/login"
                  className={({ isActive }) =>
                    `hidden rounded-md px-3 py-1.5 text-sm font-medium transition-colors md:inline-block ${
                      isActive
                        ? 'bg-navy-800 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`
                  }
                >
                  Log in
                </NavLink>
                <NavLink
                  to="/signup"
                  className={({ isActive }) =>
                    `hidden rounded-md px-3 py-1.5 text-sm font-medium transition-colors md:inline-block ${
                      isActive
                        ? 'bg-navy-800 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`
                  }
                >
                  Sign up
                </NavLink>
              </>
            )}
          </nav>

          {/* Right actions */}
          <div className="flex shrink-0 items-center gap-2">
            <NotificationBell
              alerts={alerts}
              unreadCount={unreadCount}
              onMarkAllRead={onMarkAllRead}
              onClear={onClearAlerts}
            />

            {isAuthenticated ? (
              <div className="flex items-center gap-2">
                <span className="hidden max-w-[120px] truncate text-xs font-medium text-slate-300 sm:inline">
                  {user.name}
                </span>
                <button
                  type="button"
                  onClick={logout}
                  title={`Signed in as ${user.name} — log out`}
                  className="inline-flex h-8 items-center gap-1.5 rounded-md border border-navy-700 bg-navy-850 px-2.5 text-xs font-medium text-slate-200 transition-colors hover:border-navy-600 hover:text-white"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Log out</span>
                </button>
              </div>
            ) : (
              <Link
                to="/login"
                className="inline-flex h-8 items-center rounded-md bg-live-500 px-3 text-xs font-semibold text-white transition-colors hover:bg-live-600 sm:px-3.5"
              >
                Log in
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-3 pb-24 pt-3 sm:px-5 sm:pt-5 lg:pb-10">
        {children}
      </main>

      {/* Quiet, realistic footer with discreet live API status */}
      <footer className="border-t border-navy-800 bg-[#0e141d] pb-20 lg:pb-0">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-4 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <span>&copy; {new Date().getFullYear()} Krikbuzz Live · Match Centre</span>

          <div className="flex items-center justify-center gap-2 sm:justify-end">
            <span
              className="inline-flex items-center gap-1.5"
              title={
                apiHealth?.error
                  ? apiHealth.error
                  : isConnected
                    ? `API healthy (${apiHealth.latencyMs ?? 0}ms)`
                    : 'Checking API'
              }
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  isLoading
                    ? 'bg-amber-glow'
                    : isConnected
                      ? 'bg-live-500'
                      : 'bg-wicket-500'
                }`}
              />
              <span>
                {isLoading
                  ? 'Connecting…'
                  : isConnected
                    ? `Server online${apiHealth.latencyMs !== null ? ` · ${apiHealth.latencyMs}ms` : ''}`
                    : 'Server offline'}
              </span>
            </span>
            {onRefreshHealth && (
              <button
                type="button"
                onClick={onRefreshHealth}
                disabled={isLoading}
                aria-label="Check server status"
                className="rounded p-1 text-slate-500 transition-colors hover:bg-navy-800 hover:text-slate-300 disabled:opacity-50"
              >
                <RefreshCw className={`h-3 w-3 ${isLoading ? 'animate-spin' : ''}`} />
              </button>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}
