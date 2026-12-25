import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="mx-auto grid max-w-4xl overflow-hidden rounded-2xl border border-navy-750 bg-navy-900 shadow-sm md:grid-cols-12">
      {/* Left Stadium Editorial Panel */}
      <div className="kb-keep-white relative hidden flex-col justify-between overflow-hidden bg-[#0b2217] p-8 md:col-span-5 md:flex">
        <img
          src="/hero-stadium.jpg"
          alt="Floodlit cricket stadium"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-right opacity-45"
        />
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(11,34,23,0.92) 0%, rgba(11,34,23,0.78) 55%, rgba(11,34,23,0.95) 100%)',
          }}
        />

        <div className="relative z-10">
          <p className="font-stat text-[10px] font-semibold uppercase tracking-[0.18em] text-[#7ae5a8]">
            Krikbuzz Pavilion
          </p>
          <h2 className="mt-3 font-display text-3xl font-extrabold leading-tight tracking-tight text-white">
            Your seat in the front row.
          </h2>
          <p className="mt-3 text-xs leading-relaxed text-[#c6dbd0]">
            Follow international, India, and domestic matches live, back your match winner, challenge friends in cricket trivia, and ask our AI anything about the game.
          </p>
        </div>

        <div className="relative z-10 space-y-3 border-t border-white/15 pt-5">
          <blockquote className="text-xs italic leading-relaxed text-[#dcebe2]">
            &ldquo;One good over can change a match; one bold call can top the standings.&rdquo;
          </blockquote>
          <div className="grid grid-cols-2 gap-3 pt-1 text-[11px]">
            <div>
              <p className="font-bold text-[#7ae5a8]">Fan Standings</p>
              <p className="text-[#b5cbbc]">+25 pts per winning pick</p>
            </div>
            <div>
              <p className="font-bold text-[#7ae5a8]">Match Companion</p>
              <p className="text-[#b5cbbc]">Trivia, chat &amp; live Q&amp;A</p>
            </div>
          </div>
        </div>
      </div>

      {/* Right Form Column */}
      <div className="p-6 sm:p-8 md:col-span-7">
        <div className="mb-6">
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink">
            {title}
          </h1>
          <p className="mt-1 text-xs text-[#61746a] dark:text-[#8ba094]">{subtitle}</p>
        </div>

        {children}

        <div className="mt-6 border-t border-navy-800 pt-4 text-xs text-[#61746a] dark:text-[#8ba094]">
          {footer}
        </div>
      </div>
    </div>
  );
}

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const cleanEmail = email.trim().toLowerCase();
    if (!EMAIL_RE.test(cleanEmail)) {
      setError('Enter a valid email address.');
      return;
    }
    if (!password) {
      setError('Enter your password.');
      return;
    }

    setSubmitting(true);
    try {
      await login({ email: cleanEmail, password });
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message || 'Invalid email or password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Sign in"
      subtitle="Continue to match winner picks, fan threads, and standings."
      footer={
        <>
          New to Krikbuzz Live?{' '}
          <Link to="/signup" className="font-semibold text-live-400 hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div>
          <label
            htmlFor="login-email"
            className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-[#9ca3a3]"
          >
            Email
          </label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="w-full border border-navy-700 bg-navy-950 px-3 py-2.5 text-sm text-[#edece6] placeholder-[#555f61] outline-none focus:border-live-500"
          />
        </div>

        <div>
          <label
            htmlFor="login-password"
            className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-[#9ca3a3]"
          >
            Password
          </label>
          <div className="relative">
            <input
              id="login-password"
              type={showPw ? 'text' : 'password'}
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              className="w-full border border-navy-700 bg-navy-950 px-3 py-2.5 pr-10 text-sm text-[#edece6] placeholder-[#555f61] outline-none focus:border-live-500"
            />
            <button
              type="button"
              onClick={() => setShowPw((v) => !v)}
              aria-label={showPw ? 'Hide password' : 'Show password'}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6b7475] hover:text-[#edece6]"
            >
              {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="border-l-2 border-wicket-500 bg-navy-950 px-3 py-2 text-xs text-wicket-400"
          >
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex w-full items-center justify-center gap-2 bg-live-500 py-2.5 text-xs font-bold uppercase tracking-[0.1em] text-[#f4f3ee] transition-colors hover:bg-live-600 disabled:opacity-60"
        >
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
          Sign in
        </button>
      </form>
    </AuthShell>
  );
}

export function SignupPage() {
  const { signup } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    if (cleanName.length < 2 || cleanName.length > 60) {
      setError('Name must be between 2 and 60 characters.');
      return;
    }
    if (!EMAIL_RE.test(cleanEmail)) {
      setError('Enter a valid email address.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }

    setSubmitting(true);
    try {
      await signup({ name: cleanName, email: cleanEmail, password });
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message || 'Could not create account.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Create account"
      subtitle="Join readers predicting live matches and discussing cricket."
      footer={
        <>
          Already registered?{' '}
          <Link to="/login" className="font-semibold text-live-400 hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div>
          <label
            htmlFor="signup-name"
            className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-[#9ca3a3]"
          >
            Display name
          </label>
          <input
            id="signup-name"
            type="text"
            autoComplete="name"
            required
            minLength={2}
            maxLength={60}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your name"
            className="w-full border border-navy-700 bg-navy-950 px-3 py-2.5 text-sm text-[#edece6] placeholder-[#555f61] outline-none focus:border-live-500"
          />
        </div>

        <div>
          <label
            htmlFor="signup-email"
            className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-[#9ca3a3]"
          >
            Email
          </label>
          <input
            id="signup-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="w-full border border-navy-700 bg-navy-950 px-3 py-2.5 text-sm text-[#edece6] placeholder-[#555f61] outline-none focus:border-live-500"
          />
        </div>

        <div>
          <label
            htmlFor="signup-password"
            className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-[#9ca3a3]"
          >
            Password
          </label>
          <div className="relative">
            <input
              id="signup-password"
              type={showPw ? 'text' : 'password'}
              autoComplete="new-password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 8 characters"
              className="w-full border border-navy-700 bg-navy-950 px-3 py-2.5 pr-10 text-sm text-[#edece6] placeholder-[#555f61] outline-none focus:border-live-500"
            />
            <button
              type="button"
              onClick={() => setShowPw((v) => !v)}
              aria-label={showPw ? 'Hide password' : 'Show password'}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6b7475] hover:text-[#edece6]"
            >
              {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="border-l-2 border-wicket-500 bg-navy-950 px-3 py-2 text-xs text-wicket-400"
          >
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex w-full items-center justify-center gap-2 bg-live-500 py-2.5 text-xs font-bold uppercase tracking-[0.1em] text-[#f4f3ee] transition-colors hover:bg-live-600 disabled:opacity-60"
        >
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
          Create account
        </button>
      </form>
    </AuthShell>
  );
}
