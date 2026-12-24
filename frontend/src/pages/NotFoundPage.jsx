import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center text-center">
      <p className="tabular-nums text-xs font-semibold uppercase tracking-wider text-slate-500">
        Error 404
      </p>
      <h1 className="font-display mt-2 text-2xl font-bold text-white">
        Page not found
      </h1>
      <p className="mt-1.5 max-w-sm text-sm text-slate-400">
        The link you followed isn&apos;t available in Krikbuzz Live.
      </p>
      <Link
        to="/"
        className="mt-5 rounded-md bg-live-500 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-live-600"
      >
        Back to Match Centre
      </Link>
    </div>
  );
}
