import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Eye, EyeOff, KeyRound, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { confirmPasswordReset, requestPasswordReset } from '../services/api.js';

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
            className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-[#61746a] dark:text-[#9ca3a3]"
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
            className="w-full rounded-xl border border-navy-700 bg-navy-950 px-3 py-2.5 text-sm text-ink placeholder-[#61746a] outline-none focus:border-live-500 dark:placeholder-[#555f61]"
          />
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label
              htmlFor="login-password"
              className="block text-[11px] font-semibold uppercase tracking-wider text-[#61746a] dark:text-[#9ca3a3]"
            >
              Password
            </label>
            <Link
              to="/forgot-password"
              className="text-[11px] font-semibold text-live-500 hover:underline dark:text-live-400"
            >
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <input
              id="login-password"
              type={showPw ? 'text' : 'password'}
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              className="w-full rounded-xl border border-navy-700 bg-navy-950 px-3 py-2.5 pr-10 text-sm text-ink placeholder-[#61746a] outline-none focus:border-live-500 dark:placeholder-[#555f61]"
            />
            <button
              type="button"
              onClick={() => setShowPw((v) => !v)}
              aria-label={showPw ? 'Hide password' : 'Show password'}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6b7475] hover:text-ink"
            >
              {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-wicket-500/40 bg-wicket-500/10 px-3 py-2 text-xs text-wicket-400"
          >
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="kb-keep-white inline-flex w-full items-center justify-center gap-2 rounded-xl bg-live-500 py-2.5 text-xs font-bold uppercase tracking-[0.1em] text-white transition-colors hover:bg-live-600 disabled:opacity-60"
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
            className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-[#61746a] dark:text-[#9ca3a3]"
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
            className="w-full rounded-xl border border-navy-700 bg-navy-950 px-3 py-2.5 text-sm text-ink placeholder-[#61746a] outline-none focus:border-live-500 dark:placeholder-[#555f61]"
          />
        </div>

        <div>
          <label
            htmlFor="signup-email"
            className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-[#61746a] dark:text-[#9ca3a3]"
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
            className="w-full rounded-xl border border-navy-700 bg-navy-950 px-3 py-2.5 text-sm text-ink placeholder-[#61746a] outline-none focus:border-live-500 dark:placeholder-[#555f61]"
          />
        </div>

        <div>
          <label
            htmlFor="signup-password"
            className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-[#61746a] dark:text-[#9ca3a3]"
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
              className="w-full rounded-xl border border-navy-700 bg-navy-950 px-3 py-2.5 pr-10 text-sm text-ink placeholder-[#61746a] outline-none focus:border-live-500 dark:placeholder-[#555f61]"
            />
            <button
              type="button"
              onClick={() => setShowPw((v) => !v)}
              aria-label={showPw ? 'Hide password' : 'Show password'}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6b7475] hover:text-ink"
            >
              {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-wicket-500/40 bg-wicket-500/10 px-3 py-2 text-xs text-wicket-400"
          >
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="kb-keep-white inline-flex w-full items-center justify-center gap-2 rounded-xl bg-live-500 py-2.5 text-xs font-bold uppercase tracking-[0.1em] text-white transition-colors hover:bg-live-600 disabled:opacity-60"
        >
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
          Create account
        </button>
      </form>
    </AuthShell>
  );
}

export function ForgotPasswordPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setResult(null);

    const cleanEmail = email.trim().toLowerCase();
    if (!EMAIL_RE.test(cleanEmail)) {
      setError('Enter a valid email address.');
      return;
    }

    setSubmitting(true);
    try {
      const { data } = await requestPasswordReset(cleanEmail);
      // In local development (no SMTP configured), jump directly to the reset form
      // using the freshly issued single-use 15-minute SHA-256-hashed token.
      if (data?.devResetUrl) {
        navigate(data.devResetUrl, { replace: true });
        return;
      }
      setResult(data);
    } catch (err) {
      setError(err.message || 'Could not start password reset.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Forgot password"
      subtitle="Enter your registered email to receive a password reset link."
      footer={
        <>
          Remembered your password?{' '}
          <Link to="/login" className="font-semibold text-live-500 hover:underline dark:text-live-400">
            Back to sign in
          </Link>
        </>
      }
    >
      {result ? (
        <div className="space-y-4">
          <div className="rounded-xl border border-live-500/35 bg-live-500/10 p-4 text-xs text-ink">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-live-500" />
              <div className="space-y-1">
                <p className="font-semibold">{result.message}</p>
                {!result.emailConfigured && (
                  <p className="text-[11px] text-[#61746a] dark:text-[#9cb2a4]">
                    Reset links expire in {result.expiresInMinutes || 15} minutes and can only be used once.
                  </p>
                )}
              </div>
            </div>
          </div>

          {result.devResetUrl && (
            <div className="rounded-xl border border-amber-glow/40 bg-amber-glow/10 p-4 text-xs">
              <p className="font-semibold text-amber-glow">
                Local Development Reset Link
              </p>
              <p className="mt-1 text-[11px] text-[#61746a] dark:text-[#b7c9be]">
                Email delivery is not configured on this dev server. Use the secure link below to test resetting your password:
              </p>
              <Link
                to={result.devResetUrl}
                className="kb-keep-white mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-live-500 py-2.5 text-xs font-bold uppercase tracking-[0.08em] text-white transition-colors hover:bg-live-600"
              >
                <KeyRound className="h-3.5 w-3.5" />
                Reset Password Now
              </Link>
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              setResult(null);
              setEmail('');
            }}
            className="text-xs font-semibold text-[#61746a] underline underline-offset-4 hover:text-ink dark:text-[#9cb2a4]"
          >
            Try another email
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div>
            <label
              htmlFor="forgot-email"
              className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-[#61746a] dark:text-[#9ca3a3]"
            >
              Email
            </label>
            <input
              id="forgot-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-xl border border-navy-700 bg-navy-950 px-3 py-2.5 text-sm text-ink placeholder-[#61746a] outline-none focus:border-live-500 dark:placeholder-[#555f61]"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-wicket-500/40 bg-wicket-500/10 px-3 py-2 text-xs text-wicket-400"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="kb-keep-white inline-flex w-full items-center justify-center gap-2 rounded-xl bg-live-500 py-2.5 text-xs font-bold uppercase tracking-[0.1em] text-white transition-colors hover:bg-live-600 disabled:opacity-60"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            Continue to reset password
          </button>
        </form>
      )}
    </AuthShell>
  );
}

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const [token, setToken] = useState(() => searchParams.get('token') || '');
  const [password, setPassword] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!token.trim()) {
      setError('Reset token is missing. Request a new reset link.');
      return;
    }
    if (password.length < 8) {
      setError('New password must be at least 8 characters.');
      return;
    }
    if (password !== confirmPw) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const { data } = await confirmPasswordReset({ token: token.trim(), password });
      setSuccess(data?.message || 'Password updated successfully.');
    } catch (err) {
      setError(err.message || 'Could not reset password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Set new password"
      subtitle="Choose a strong password (minimum 8 characters) for your account."
      footer={
        <>
          Need a new link?{' '}
          <Link to="/forgot-password" className="font-semibold text-live-500 hover:underline dark:text-live-400">
            Forgot password
          </Link>
        </>
      }
    >
      {success ? (
        <div className="space-y-4">
          <div className="rounded-xl border border-live-500/35 bg-live-500/10 p-4 text-xs text-ink">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-live-500" />
              <p className="font-semibold">{success}</p>
            </div>
          </div>
          <Link
            to="/login"
            className="kb-keep-white inline-flex w-full items-center justify-center rounded-xl bg-live-500 py-2.5 text-xs font-bold uppercase tracking-[0.1em] text-white transition-colors hover:bg-live-600"
          >
            Sign in now
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {!searchParams.get('token') && (
            <div>
              <label
                htmlFor="reset-token"
                className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-[#61746a] dark:text-[#9ca3a3]"
              >
                Reset token
              </label>
              <input
                id="reset-token"
                type="text"
                required
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="Paste reset token"
                className="w-full rounded-xl border border-navy-700 bg-navy-950 px-3 py-2.5 text-sm text-ink placeholder-[#61746a] outline-none focus:border-live-500 dark:placeholder-[#555f61]"
              />
            </div>
          )}

          <div>
            <label
              htmlFor="reset-password"
              className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-[#61746a] dark:text-[#9ca3a3]"
            >
              New password
            </label>
            <div className="relative">
              <input
                id="reset-password"
                type={showPw ? 'text' : 'password'}
                autoComplete="new-password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="w-full rounded-xl border border-navy-700 bg-navy-950 px-3 py-2.5 pr-10 text-sm text-ink placeholder-[#61746a] outline-none focus:border-live-500 dark:placeholder-[#555f61]"
              />
              <button
                type="button"
                onClick={() => setShowPw((v) => !v)}
                aria-label={showPw ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6b7475] hover:text-ink"
              >
                {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="reset-confirm"
              className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-[#61746a] dark:text-[#9ca3a3]"
            >
              Confirm new password
            </label>
            <input
              id="reset-confirm"
              type={showPw ? 'text' : 'password'}
              autoComplete="new-password"
              required
              minLength={8}
              value={confirmPw}
              onChange={(e) => setConfirmPw(e.target.value)}
              placeholder="Re-enter new password"
              className="w-full rounded-xl border border-navy-700 bg-navy-950 px-3 py-2.5 text-sm text-ink placeholder-[#61746a] outline-none focus:border-live-500 dark:placeholder-[#555f61]"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-wicket-500/40 bg-wicket-500/10 px-3 py-2 text-xs text-wicket-400"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="kb-keep-white inline-flex w-full items-center justify-center gap-2 rounded-xl bg-live-500 py-2.5 text-xs font-bold uppercase tracking-[0.1em] text-white transition-colors hover:bg-live-600 disabled:opacity-60"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            Update password
          </button>
        </form>
      )}
    </AuthShell>
  );
}
