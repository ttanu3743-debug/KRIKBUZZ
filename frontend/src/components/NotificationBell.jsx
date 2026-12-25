import { useEffect, useRef, useState } from 'react';
import { Bell, CheckCheck, Trash2, X } from 'lucide-react';

const badgeStyle = (kind) => {
  if (kind === 'wicket') return 'bg-wicket-500 text-white';
  if (kind === 'six') return 'bg-live-500 text-white';
  if (kind === 'four') return 'bg-pitch-500 text-white';
  return 'bg-navy-700 text-slate-200';
};

export default function NotificationBell({
  alerts = [],
  unreadCount = 0,
  onMarkAllRead,
  onClear,
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    if (!open) return;

    const handleClickOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const handleToggle = () => {
    const nextOpen = !open;
    setOpen(nextOpen);
    if (nextOpen && unreadCount > 0 && onMarkAllRead) {
      onMarkAllRead();
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={handleToggle}
        aria-label={`Match alerts${unreadCount > 0 ? `, ${unreadCount} unread` : ''}`}
        aria-expanded={open}
        aria-haspopup="true"
        className={`relative inline-flex h-9 w-9 items-center justify-center rounded-xl border transition-colors ${
          open
            ? 'border-navy-600 bg-navy-850 text-ink'
            : 'border-navy-750 bg-navy-900 text-[#3f5248] hover:border-navy-600 hover:text-live-500 dark:text-[#b7c9be]'
        }`}
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="tabular-nums absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-wicket-500 px-1 text-[9px] font-bold text-white ring-2 ring-[#0e141d]">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Live match notifications"
          className="fixed left-3 right-3 top-13 z-50 overflow-hidden rounded-md border border-navy-700 bg-navy-900 shadow-2xl shadow-black/70 sm:absolute sm:left-auto sm:right-0 sm:top-full sm:mt-2 sm:w-80"
        >
          <div className="flex items-center justify-between gap-2 border-b border-navy-800 px-4 py-2.5">
            <h3 className="text-sm font-bold text-white">Alerts</h3>
            <div className="flex items-center gap-1">
              {alerts.length > 0 && (
                <>
                  <button
                    type="button"
                    onClick={onMarkAllRead}
                    title="Mark all read"
                    aria-label="Mark all read"
                    className="rounded p-1.5 text-slate-400 transition-colors hover:bg-navy-800 hover:text-live-400"
                  >
                    <CheckCheck className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={onClear}
                    title="Clear alerts"
                    aria-label="Clear alerts"
                    className="rounded p-1.5 text-slate-400 transition-colors hover:bg-navy-800 hover:text-wicket-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close notifications"
                className="rounded p-1.5 text-slate-400 transition-colors hover:bg-navy-800 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="max-h-72 divide-y divide-navy-800 overflow-y-auto">
            {alerts.length === 0 ? (
              <div className="px-4 py-7 text-center">
                <p className="text-xs font-medium text-slate-300">No alerts yet</p>
                <p className="mt-1 text-[11px] text-slate-500">
                  4s, 6s, wickets, and prediction wins show up here.
                </p>
              </div>
            ) : (
              alerts.map((alert) => (
                <div
                  key={alert.id}
                  className={`flex items-start gap-3 px-4 py-2.5 ${
                    !alert.read ? 'bg-navy-850/70' : ''
                  }`}
                >
                  <span
                    className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${badgeStyle(
                      alert.kind
                    )}`}
                  >
                    {alert.badge}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-xs font-semibold text-white">
                        {alert.title}
                      </p>
                      <span className="tabular-nums shrink-0 text-[10px] text-slate-500">
                        {alert.time}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] leading-snug text-slate-400">
                      {alert.body}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
