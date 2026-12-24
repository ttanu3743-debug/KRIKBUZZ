import { RefreshCw, Server } from 'lucide-react';

export default function ApiHealthCard({ healthState, onRefresh }) {
  return (
    <section
      aria-label="Backend API health status"
      className="rounded-2xl border border-navy-700/80 bg-navy-900 p-4"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Server className="h-4 w-4 text-live-400" />
          <h2 className="font-display text-sm font-bold text-white">Live API Status</h2>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={healthState.loading}
          className="inline-flex items-center gap-1 rounded-lg border border-navy-700 bg-navy-950 px-2.5 py-1 text-[11px] font-semibold text-slate-300 transition-colors hover:border-live-500/50 hover:text-live-400 disabled:opacity-60"
        >
          <RefreshCw className={`h-3 w-3 ${healthState.loading ? 'animate-spin' : ''}`} />
          Check
        </button>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-xl border border-navy-800 bg-navy-950/70 py-2">
          <p className="text-[10px] uppercase tracking-wider text-slate-500">Status</p>
          <p
            className={`mt-0.5 font-display text-xs font-extrabold ${
              healthState.loading
                ? 'text-amber-300'
                : healthState.connected
                  ? 'text-live-400'
                  : 'text-wicket-400'
            }`}
          >
            {healthState.loading ? '…' : healthState.connected ? 'OK (200)' : 'OFFLINE'}
          </p>
        </div>
        <div className="rounded-xl border border-navy-800 bg-navy-950/70 py-2">
          <p className="text-[10px] uppercase tracking-wider text-slate-500">Latency</p>
          <p className="mt-0.5 font-display text-xs font-extrabold text-white">
            {healthState.latencyMs !== null ? `${healthState.latencyMs} ms` : '—'}
          </p>
        </div>
        <div className="rounded-xl border border-navy-800 bg-navy-950/70 py-2">
          <p className="text-[10px] uppercase tracking-wider text-slate-500">Checked</p>
          <p className="mt-0.5 font-display text-[11px] font-bold text-slate-200">
            {healthState.checkedAt || '—'}
          </p>
        </div>
      </div>

      <div className="mt-2.5 rounded-xl border border-navy-800 bg-navy-950/80 px-3 py-2 font-mono text-[11px]">
        <span className="text-slate-500">GET /api/health → </span>
        <span className={healthState.error ? 'text-wicket-400' : 'text-live-400'}>
          {healthState.error
            ? healthState.error
            : healthState.data
              ? JSON.stringify(healthState.data)
              : 'connecting…'}
        </span>
      </div>
    </section>
  );
}
