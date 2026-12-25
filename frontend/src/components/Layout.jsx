import { Link, NavLink } from 'react-router-dom';
import {
  Activity,
  Calendar,
  LogOut,
  MessageSquare,
  Moon,
  Sparkles,
  Sun,
  Trophy,
  Zap,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';
import NotificationBell from './NotificationBell.jsx';

const HEADER_NAV = [
  { to: '/', label: 'Live Scores', end: true },
  { to: '/matches', label: 'Schedule' },
  { to: '/predictions', label: 'Predict' },
  { to: '/leaderboard', label: 'Ranks' },
  { to: '/chat', label: 'Fan Chat' },
];

const MOBILE_NAV = [
  { to: '/', label: 'Live', icon: Activity, end: true },
  { to: '/matches', label: 'Schedule', icon: Calendar },
  { to: '/predictions', label: 'Predict', icon: Zap },
  { to: '/leaderboard', label: 'Ranks', icon: Trophy },
  { to: '/chat', label: 'Chat', icon: MessageSquare },
  { to: '/ask', label: 'Ask AI', icon: Sparkles },
];

function KrikbuzzLogoMark() {
  return (
    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0f5c36] text-white shadow-sm transition-transform duration-300 group-hover:rotate-[-8deg] group-hover:scale-105">
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M14.5 4.5 19.5 9.5 9.5 19.5 4.5 14.5Z" />
        <path d="M17 7 20.5 3.5" />
        <circle cx="5.5" cy="18.5" r="1.2" fill="currentColor" />
      </svg>
    </span>
  );
}

export default function Layout({
  children,
  alerts = [],
  unreadCount = 0,
  onMarkAllRead,
  onClearAlerts,
}) {
  const { user, isAuthenticated, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();

  return (
    <div className="flex min-h-screen flex-col bg-navy-950 text-ink transition-colors duration-200">
      {/* Clean 3-Zone Krikbuzz Header matching the Figma reference */}
      <header className="kb-header sticky top-0 z-40 border-b border-navy-750 transition-colors duration-200">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-3 sm:px-6">
          {/* Left: Brand Logo */}
          <Link to="/" className="group flex shrink-0 items-center gap-2.5">
            <KrikbuzzLogoMark />
            <span className="font-display text-xl font-extrabold tracking-tight text-live-500 dark:text-[#6ee7a8] sm:text-[22px]">
              krikbuzz
            </span>
          </Link>

          {/* Center: Clean Text Navigation Links (Desktop) */}
          <nav aria-label="Primary navigation" className="hidden items-center gap-7 lg:flex">
            {HEADER_NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `relative py-1 text-sm font-semibold transition-colors ${
                    isActive
                      ? 'text-live-500 dark:text-[#6ee7a8]'
                      : 'text-[#3f5248] hover:text-live-500 dark:text-[#9cb2a4] dark:hover:text-[#e8efe9]'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <span>{item.label}</span>
                    {isActive && (
                      <span className="absolute -bottom-[21px] left-0 right-0 h-0.5 bg-live-500 dark:bg-[#4ade80]" />
                    )}
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          {/* Right: Ask Krikbuzz Pill + Dark/Light Toggle + Alerts + Auth */}
          <div className="flex shrink-0 items-center gap-2">
            <Link
              to="/ask"
              className="kb-ask-pill inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-all sm:px-3.5 sm:text-sm"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Ask Krikbuzz</span>
              <span className="sm:hidden">Ask AI</span>
            </Link>

            <button
              type="button"
              onClick={toggleTheme}
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="kb-btn-press inline-flex h-9 items-center gap-1.5 rounded-xl border border-navy-750 bg-navy-900 px-2.5 text-xs font-semibold text-[#3f5248] hover:border-live-500 hover:text-live-500 dark:text-[#c7d6cc] dark:hover:text-[#6ee7a8] sm:px-3"
            >
              <span
                className={`inline-flex transition-transform duration-500 ${
                  theme === 'dark' ? 'rotate-180' : 'rotate-0'
                }`}
              >
                {theme === 'dark' ? (
                  <Sun className="h-4 w-4 text-amber-glow" />
                ) : (
                  <Moon className="h-4 w-4" />
                )}
              </span>
              <span className="hidden sm:inline">
                {theme === 'dark' ? 'Light' : 'Dark'}
              </span>
            </button>

            <NotificationBell
              alerts={alerts}
              unreadCount={unreadCount}
              onMarkAllRead={onMarkAllRead}
              onClear={onClearAlerts}
            />

            {isAuthenticated ? (
              <button
                type="button"
                onClick={logout}
                title={`Signed in as ${user.name} — sign out`}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-navy-750 bg-navy-900 px-3 text-xs font-semibold text-ink transition-colors hover:border-navy-600"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden md:inline">{user.name.split(' ')[0]}</span>
              </button>
            ) : (
              <Link
                to="/login"
                className="hidden h-9 items-center rounded-xl bg-live-500 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-live-600 sm:inline-flex"
              >
                Sign in
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-3 pb-24 pt-4 sm:px-6 sm:pt-6 lg:pb-12">
        {children}
      </main>

      {/* Fixed Mobile Bottom Navigation — every icon opens ONLY its dedicated page */}
      <nav
        aria-label="Mobile navigation"
        className="kb-header fixed bottom-0 left-0 right-0 z-40 border-t border-navy-750 px-1 pb-[env(safe-area-inset-bottom)] pt-1 lg:hidden"
      >
        <div className="mx-auto grid max-w-md grid-cols-6 gap-0.5">
          {MOBILE_NAV.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex flex-col items-center gap-0.5 py-1.5 text-[9px] font-semibold transition-colors ${
                    isActive
                      ? 'text-live-500 dark:text-[#4ade80]'
                      : 'text-[#61746a] dark:text-[#84998d]'
                  }`
                }
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </div>
      </nav>

      {/* Clean Footer */}
      <footer className="border-t border-navy-750 bg-navy-900 pb-20 lg:pb-0">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-x-2.5 gap-y-1 px-4 py-4 text-xs text-[#61746a] dark:text-[#768a7e] sm:justify-start sm:px-6">
          <span className="font-display font-bold text-live-500 dark:text-[#6ee7a8]">
            krikbuzz
          </span>
          <span>&middot;</span>
          <span>Real-time Cricket Scores, Schedules &amp; Match Centre</span>
          <span>&middot;</span>
          <span>&copy; {new Date().getFullYear()}</span>
        </div>
      </footer>
    </div>
  );
}
