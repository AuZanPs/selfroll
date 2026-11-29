import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { normalizeWhatsapp, rupiah } from '@klise/shared';
import { api, isApiError, qk } from '@/lib/api';
import { errorText } from '@/lib/format';
import { Button } from './ui/Button';
import { Dialog } from './ui/Dialog';
import { Field, Input, Select } from './ui/Field';
import { Notice } from './ui/Feedback';

const PIN_RE = /^\d{4,6}$/;

/** A walk-in session: who is shooting, which package, and an optional PIN. */
export function NewSessionDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Sesi baru"
      description="Buat sesi untuk pelanggan yang datang langsung. Galeri dan QR-nya siap setelah foto diunggah."
    >
      <NewSessionForm onDone={() => onOpenChange(false)} />
    </Dialog>
  );
}

function NewSessionForm({ onDone }: { onDone: () => void }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const packages = useQuery({ queryKey: qk.packages, queryFn: api.packages.list });
  const active = (packages.data?.packages ?? []).filter((p) => p.active);

  const [name, setName] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [packageId, setPackageId] = useState<string | null>(null);
  const [people, setPeople] = useState(1);
  const [pin, setPin] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Until the operator picks, the first active package is the choice.
  const chosenId = packageId ?? active[0]?.id ?? '';
  const chosen = active.find((p) => p.id === chosenId) ?? null;
  const maxPeople = chosen?.maxPeople ?? 20;

  const create = useMutation({
    mutationFn: api.sessions.create,
    onSuccess: (session) => {
      void queryClient.invalidateQueries({ queryKey: qk.sessionsAll });
      void queryClient.invalidateQueries({ queryKey: qk.stats });
      queryClient.setQueryData(qk.session(session.id), session);
      onDone();
      navigate(`/studio/sesi/${session.id}`);
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    const next: Record<string, string> = {};
    const trimmed = name.trim();
    if (!trimmed) next.name = 'Isi nama pelanggan dulu ya.';
    const wa = whatsapp.trim() ? normalizeWhatsapp(whatsapp) : null;
    if (whatsapp.trim() && !wa)
      next.whatsapp = 'Nomor WhatsApp belum benar. Contoh: 0812 3456 7890.';
    if (pin && !PIN_RE.test(pin)) next.pin = 'PIN berisi 4 sampai 6 angka.';
    setErrors(next);
    if (Object.keys(next).length) return;
    create.mutate({
      customerName: trimmed,
      customerWhatsapp: wa,
      packageId: chosenId || null,
      people: Math.min(people, maxPeople),
      pin: pin || null,
    });
  }

  const blocking =
    isApiError(create.error) &&
    ['session_limit', 'plan_expired', 'storage_full'].includes(create.error.code);

  return (
    <form className="form-stack" onSubmit={submit} noValidate>
      <Field label="Nama pelanggan" error={errors.name}>
        {(props) => (
          <Input
            {...props}
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoComplete="off"
            maxLength={80}
            placeholder="Contoh: Dinda & teman"
            autoFocus
          />
        )}
      </Field>
      <Field
        label="WhatsApp"
        aside="Opsional"
        hint="Untuk kirim link galeri langsung ke chat pelanggan."
        error={errors.whatsapp}
      >
        {(props) => (
          <Input
            {...props}
            value={whatsapp}
            onChange={(e) => setWhatsapp(e.target.value)}
            inputMode="tel"
            autoComplete="off"
            placeholder="0812 3456 7890"
          />
        )}
      </Field>
      <div className="form-row">
        <Field label="Paket">
          {(props) => (
            <Select
              {...props}
              value={chosenId}
              onChange={(e) => {
                setPackageId(e.target.value);
                const pkg = active.find((p) => p.id === e.target.value);
                if (pkg && people > pkg.maxPeople) setPeople(pkg.maxPeople);
              }}
              disabled={packages.isPending}
            >
              {active.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} · {rupiah(p.price)}
                </option>
              ))}
              <option value="">Tanpa paket</option>
            </Select>
          )}
        </Field>
        <Field label="Jumlah orang">
          {(props) => (
            <Select
              {...props}
              value={String(people)}
              onChange={(e) => setPeople(Number(e.target.value))}
            >
              {Array.from({ length: maxPeople }, (_, i) => i + 1).map((n) => (
                <option key={n} value={n}>
                  {n} orang
                </option>
              ))}
            </Select>
          )}
        </Field>
      </div>
      {chosen ? (
        <p className="form-note">
          {chosen.durationMinutes} menit · maksimal {chosen.maxPeople} orang
        </p>
      ) : null}
      <Field
        label="PIN galeri"
        aside="Opsional"
        hint="Kalau diisi, pelanggan perlu mengetik PIN ini untuk membuka galeri."
        error={errors.pin}
      >
        {(props) => (
          <Input
            {...props}
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
            inputMode="numeric"
            autoComplete="off"
            placeholder="4–6 angka"
            className="input--pin"
          />
        )}
      </Field>

      {create.error ? (
        <Notice
          tone="error"
          title={errorText(create.error, 'Sesi belum bisa dibuat. Coba lagi ya.')}
          action={
            blocking ? (
              <Link to="/studio/langganan" className="link-strong" onClick={onDone}>
                Lihat langganan
              </Link>
            ) : undefined
          }
        />
      ) : null}

      <div className="dialog__footer dialog__footer--inline">
        <Button variant="ghost" onClick={onDone} disabled={create.isPending}>
          Batal
        </Button>
        <Button type="submit" variant="primary" pending={create.isPending}>
          Buat sesi
        </Button>
      </div>
    </form>
  );
}
