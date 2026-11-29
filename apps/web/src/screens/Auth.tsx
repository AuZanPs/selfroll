import { useState, type ComponentProps, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import { TRIAL_DAYS } from '@selfroll/shared';
import { qk } from '@/lib/api';
import {
  authErrorMessage,
  requestPasswordReset,
  resetPassword,
  safeNext,
  signIn,
  signUp,
} from '@/lib/auth-client';
import { useTitle } from '@/lib/use-title';
import {
  ArrowLeftIcon,
  CheckIcon,
  ClockIcon,
  EyeIcon,
  LockIcon,
  PaperPlaneIcon,
} from '@/components/icons';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Field, Input } from '@/components/ui/Field';
import { Notice } from '@/components/ui/Feedback';
import { toast } from '@/components/ui/Toast';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function AuthAside() {
  return (
    <aside className="auth__aside" aria-label="About Selfroll">
      <div className="auth__sheet" aria-hidden="true">
        {[1, 4, 2, 5, 3, 6, 2, 1, 4].map((t, i) => (
          <span key={i} className={`frame frame--${t}`} />
        ))}
      </div>
      <p className="auth__aside-title">Soft files delivered. Customers leave happy.</p>
      <ul className="auth__points">
        <li>
          <CheckIcon size={18} />
          One QR code per session. The gallery opens on their phone, no app needed.
        </li>
        <li>
          <CheckIcon size={18} />
          Send the link on WhatsApp in one tap.
        </li>
        <li>
          <CheckIcon size={18} />
          Files delete themselves when their storage period ends, so space stays free.
        </li>
      </ul>
      <p className="auth__aside-note">{TRIAL_DAYS}-day free trial. No credit card needed.</p>
    </aside>
  );
}

function PasswordInput(props: ComponentProps<typeof Input>) {
  const [shown, setShown] = useState(false);
  return (
    <span className="password-wrap">
      <Input {...props} type={shown ? 'text' : 'password'} />
      <button
        type="button"
        className="password-wrap__toggle"
        aria-label={shown ? 'Hide password' : 'Show password'}
        aria-pressed={shown}
        onClick={() => setShown((v) => !v)}
      >
        {shown ? <LockIcon size={18} /> : <EyeIcon size={18} />}
      </button>
    </span>
  );
}

/** A single centred card, for the short password flows. */
function AuthCard({
  icon,
  title,
  lede,
  children,
}: {
  icon: ReactNode;
  title: string;
  lede: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="auth auth--single">
      <section className="auth__card" aria-labelledby="auth-card-title">
        <span className="auth__card-icon" aria-hidden="true">
          {icon}
        </span>
        <h1 id="auth-card-title" className="page-title">
          {title}
        </h1>
        <p className="page-lede">{lede}</p>
        {children}
      </section>
    </div>
  );
}

export function SignIn() {
  useTitle('Log in');
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [params] = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!EMAIL_RE.test(email.trim()) || !password) {
      setError('Enter your email and password first.');
      return;
    }
    setPending(true);
    setError(null);
    const { error: authError } = await signIn.email({ email: email.trim(), password });
    setPending(false);
    if (authError) {
      setError(authErrorMessage(authError));
      return;
    }
    await queryClient.invalidateQueries({ queryKey: qk.me });
    navigate(safeNext(params.get('next')), { replace: true });
  }

  return (
    <div className="auth">
      <section className="auth__main" aria-labelledby="signin-title">
        <h1 id="signin-title" className="page-title">
          Welcome back
        </h1>
        <p className="page-lede">Log in to keep sending soft files to your customers.</p>
        <form className="form-stack auth__form" onSubmit={submit} noValidate>
          <Field label="Email">
            {(p) => (
              <Input
                {...p}
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                inputMode="email"
                autoFocus
              />
            )}
          </Field>
          <Field
            label="Password"
            aside={
              <Link to="/forgot-password" className="auth__forgot">
                Forgot password?
              </Link>
            }
          >
            {(p) => (
              <PasswordInput
                {...p}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
              />
            )}
          </Field>
          {error ? <Notice tone="error" title={error} /> : null}
          <Button type="submit" variant="primary" size="lg" block pending={pending}>
            Log in
          </Button>
        </form>
        <p className="auth__switch">
          New to Selfroll? <Link to="/signup">Start a {TRIAL_DAYS}-day free trial</Link>
        </p>
      </section>
      <AuthAside />
    </div>
  );
}

export function SignUp() {
  useTitle('Sign up');
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<{ text: string; exists: boolean } | null>(null);
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const next: Record<string, string> = {};
    if (!name.trim()) next.name = 'Enter your name.';
    if (!EMAIL_RE.test(email.trim())) next.email = 'That email address does not look right.';
    if (password.length < 8) next.password = 'Use at least 8 characters.';
    setErrors(next);
    if (Object.keys(next).length) return;
    setPending(true);
    setError(null);
    const { error: authError } = await signUp.email({
      name: name.trim(),
      email: email.trim(),
      password,
    });
    setPending(false);
    if (authError) {
      const code = authError.code ?? '';
      setError({
        text: authErrorMessage(authError),
        exists: code.startsWith('USER_ALREADY_EXISTS'),
      });
      return;
    }
    await queryClient.invalidateQueries({ queryKey: qk.me });
    navigate('/studio', { replace: true });
  }

  return (
    <div className="auth">
      <section className="auth__main" aria-labelledby="signup-title">
        <h1 id="signup-title" className="page-title">
          Start your free trial
        </h1>
        <p className="page-lede">
          {TRIAL_DAYS} days with every Studio feature. Pick a plan afterwards if it fits.
        </p>
        <form className="form-stack auth__form" onSubmit={submit} noValidate>
          <Field label="Your name" error={errors.name}>
            {(p) => (
              <Input
                {...p}
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoComplete="name"
                autoFocus
              />
            )}
          </Field>
          <Field label="Email" error={errors.email}>
            {(p) => (
              <Input
                {...p}
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                inputMode="email"
              />
            )}
          </Field>
          <Field
            label="Password"
            aside={password ? `${password.length}/8+` : undefined}
            hint="At least 8 characters."
            error={errors.password}
          >
            {(p) => (
              <PasswordInput
                {...p}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="new-password"
              />
            )}
          </Field>
          {error ? (
            <Notice
              tone="error"
              title={error.text}
              action={
                error.exists ? (
                  <Link to="/login" className="link-strong">
                    Log in
                  </Link>
                ) : undefined
              }
            />
          ) : null}
          <Button type="submit" variant="primary" size="lg" block pending={pending}>
            Create account
          </Button>
          <p className="auth__legal">
            By creating an account you agree to the <Link to="/terms">Terms of Service</Link> and{' '}
            <Link to="/privacy">Privacy Policy</Link>.
          </p>
        </form>
        <p className="auth__switch">
          Already have an account? <Link to="/login">Log in</Link>
        </p>
      </section>
      <AuthAside />
    </div>
  );
}

export function ForgotPassword() {
  useTitle('Reset your password');
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!EMAIL_RE.test(email.trim())) {
      setError('That email address does not look right.');
      return;
    }
    setPending(true);
    setError(null);
    const { error: authError } = await requestPasswordReset({
      email: email.trim(),
      redirectTo: '/reset-password',
    });
    setPending(false);
    // Only a failure to reach the server is shown; anything else gets the
    // same answer, so the form never reveals whether an account exists.
    if (authError && (!authError.status || authError.status === 429 || authError.status >= 500)) {
      setError(authErrorMessage(authError));
      return;
    }
    setSent(true);
  }

  if (sent) {
    return (
      <AuthCard
        icon={<PaperPlaneIcon size={24} />}
        title="Check your email"
        lede={
          <>
            If an account exists for <strong>{email.trim()}</strong>, we&rsquo;ve sent a reset link.
            It works for one hour.
          </>
        }
      >
        <div className="auth__card-actions">
          <ButtonLink to="/login" variant="primary" size="lg" block>
            Back to log in
          </ButtonLink>
          <Button variant="ghost" size="lg" block onClick={() => setSent(false)}>
            Use a different email
          </Button>
        </div>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      icon={<LockIcon size={24} />}
      title="Forgot your password?"
      lede="Enter the email you signed up with and we’ll send you a link to choose a new one."
    >
      <form className="form-stack auth__form" onSubmit={submit} noValidate>
        <Field label="Email">
          {(p) => (
            <Input
              {...p}
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              inputMode="email"
              autoFocus
            />
          )}
        </Field>
        {error ? <Notice tone="error" title={error} /> : null}
        <Button type="submit" variant="primary" size="lg" block pending={pending}>
          Send reset link
        </Button>
      </form>
      <Link to="/login" className="auth__back">
        <ArrowLeftIcon size={16} /> Back to log in
      </Link>
    </AuthCard>
  );
}

export function ResetPassword() {
  useTitle('Choose a new password');
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const token = params.get('token');
  const expired = params.get('error') === 'INVALID_TOKEN' || !token;
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [dead, setDead] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const next: Record<string, string> = {};
    if (password.length < 8) next.password = 'Use at least 8 characters.';
    else if (confirm !== password) next.confirm = 'The two passwords do not match.';
    setErrors(next);
    if (Object.keys(next).length || !token) return;
    setPending(true);
    setError(null);
    const { error: authError } = await resetPassword({ newPassword: password, token });
    setPending(false);
    if (authError) {
      if (authError.code === 'INVALID_TOKEN') setDead(true);
      else setError(authErrorMessage(authError));
      return;
    }
    toast('Password updated. Log in with your new password.', 4000);
    navigate('/login', { replace: true });
  }

  if (expired || dead) {
    return (
      <AuthCard
        icon={<ClockIcon size={24} />}
        title="This link has expired"
        lede="Reset links work once, for one hour. Ask for a new one and use the newest email."
      >
        <div className="auth__card-actions">
          <ButtonLink to="/forgot-password" variant="primary" size="lg" block>
            Send a new link
          </ButtonLink>
          <ButtonLink to="/login" variant="ghost" size="lg" block>
            Back to log in
          </ButtonLink>
        </div>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      icon={<LockIcon size={24} />}
      title="Choose a new password"
      lede="Use at least 8 characters. You will log in with it from now on."
    >
      <form className="form-stack auth__form" onSubmit={submit} noValidate>
        <Field label="New password" error={errors.password}>
          {(p) => (
            <PasswordInput
              {...p}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
              autoFocus
            />
          )}
        </Field>
        <Field label="Confirm new password" error={errors.confirm}>
          {(p) => (
            <PasswordInput
              {...p}
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              autoComplete="new-password"
            />
          )}
        </Field>
        {error ? <Notice tone="error" title={error} /> : null}
        <Button type="submit" variant="primary" size="lg" block pending={pending}>
          Update password
        </Button>
      </form>
    </AuthCard>
  );
}
