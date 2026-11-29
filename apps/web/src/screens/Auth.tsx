import { useState, type ComponentProps, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import { qk } from '@/lib/api';
import { authErrorMessage, safeNext, signIn, signUp } from '@/lib/auth-client';
import { useTitle } from '@/lib/use-title';
import { CheckIcon, EyeIcon, LockIcon } from '@/components/icons';
import { Button } from '@/components/ui/Button';
import { Field, Input } from '@/components/ui/Field';
import { Notice } from '@/components/ui/Feedback';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function AuthAside() {
  return (
    <aside className="auth__aside" aria-label="Tentang Klise">
      <p className="auth__aside-title">Soft file sampai, pelanggan pulang senang.</p>
      <ul className="auth__points">
        <li>
          <CheckIcon size={18} />
          Satu QR per sesi, galeri terbuka di HP tanpa aplikasi.
        </li>
        <li>
          <CheckIcon size={18} />
          Kirim link via WhatsApp sekali ketuk.
        </li>
        <li>
          <CheckIcon size={18} />
          File terhapus otomatis sesuai masa simpan, penyimpanan tetap lega.
        </li>
      </ul>
      <p className="auth__aside-note">Coba gratis 14 hari. Tidak perlu kartu kredit.</p>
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
        aria-label={shown ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
        aria-pressed={shown}
        onClick={() => setShown((v) => !v)}
      >
        {shown ? <LockIcon size={18} /> : <EyeIcon size={18} />}
      </button>
    </span>
  );
}

export function SignIn() {
  useTitle('Masuk');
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
      setError('Isi email dan kata sandi kamu dulu ya.');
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
          Masuk ke Klise
        </h1>
        <p className="page-lede">Lanjutkan kirim soft file ke pelanggan kamu.</p>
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
          <Field label="Kata sandi">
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
            Masuk
          </Button>
        </form>
        <p className="auth__switch">
          Belum punya akun? <Link to="/daftar">Coba gratis 14 hari</Link>
        </p>
      </section>
      <AuthAside />
    </div>
  );
}

export function SignUp() {
  useTitle('Daftar');
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const next: Record<string, string> = {};
    if (!name.trim()) next.name = 'Isi nama kamu dulu ya.';
    if (!EMAIL_RE.test(email.trim())) next.email = 'Format email belum benar.';
    if (password.length < 8) next.password = 'Kata sandi minimal 8 karakter.';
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
      setError(authErrorMessage(authError));
      return;
    }
    await queryClient.invalidateQueries({ queryKey: qk.me });
    navigate('/studio', { replace: true });
  }

  return (
    <div className="auth">
      <section className="auth__main" aria-labelledby="signup-title">
        <h1 id="signup-title" className="page-title">
          Coba Klise gratis
        </h1>
        <p className="page-lede">
          14 hari, semua fitur paket Studio. Setelah itu pilih paket kalau cocok.
        </p>
        <form className="form-stack auth__form" onSubmit={submit} noValidate>
          <Field label="Nama kamu" error={errors.name}>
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
            label="Kata sandi"
            aside={password ? `${password.length}/8+` : undefined}
            hint="Minimal 8 karakter."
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
              title={error}
              action={
                error.includes('sudah terdaftar') ? (
                  <Link to="/masuk" className="link-strong">
                    Masuk
                  </Link>
                ) : undefined
              }
            />
          ) : null}
          <Button type="submit" variant="primary" size="lg" block pending={pending}>
            Buat akun
          </Button>
        </form>
        <p className="auth__switch">
          Sudah punya akun? <Link to="/masuk">Masuk</Link>
        </p>
      </section>
      <AuthAside />
    </div>
  );
}
