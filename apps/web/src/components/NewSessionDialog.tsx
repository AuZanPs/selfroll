import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { normalizeWhatsapp, rupiah } from '@selfroll/shared';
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
      title="New session"
      description="Start a session for a walk-in customer. The gallery and QR code are ready once the photos are uploaded."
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
      navigate(`/studio/sessions/${session.id}`);
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    const next: Record<string, string> = {};
    const trimmed = name.trim();
    if (!trimmed) next.name = 'Enter the customer’s name.';
    const wa = whatsapp.trim() ? normalizeWhatsapp(whatsapp) : null;
    if (whatsapp.trim() && !wa)
      next.whatsapp = 'That WhatsApp number does not look right. Example: 0812 3456 7890.';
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
      <Field label="Customer name" error={errors.name}>
        {(props) => (
          <Input
            {...props}
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoComplete="off"
            maxLength={80}
            placeholder="e.g. Dinda & friends"
            autoFocus
          />
        )}
      </Field>
      <Field
        label="WhatsApp"
        aside="Optional"
        hint="To send the gallery link straight to the customer’s chat."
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
        <Field label="Package">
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
              <option value="">No package</option>
            </Select>
          )}
        </Field>
        <Field label="People">
          {(props) => (
            <Select
              {...props}
              value={String(people)}
              onChange={(e) => setPeople(Number(e.target.value))}
            >
              {Array.from({ length: maxPeople }, (_, i) => i + 1).map((n) => (
                <option key={n} value={n}>
                  {n} {n === 1 ? 'person' : 'people'}
                </option>
              ))}
            </Select>
          )}
        </Field>
      </div>
      {chosen ? (
        <p className="form-note">
          {chosen.durationMinutes} min · up to {chosen.maxPeople} people
        </p>
      ) : null}
      <Field
        label="Gallery PIN"
        aside="Optional"
        hint="If set, the customer types this PIN to open the gallery."
        error={errors.pin}
      >
        {(props) => (
          <Input
            {...props}
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
            inputMode="numeric"
            autoComplete="off"
            placeholder="4–6 digits"
            className="input--pin"
          />
        )}
      </Field>

      {create.error ? (
        <Notice
          tone="error"
          title={errorText(create.error, 'The session could not be created. Please try again.')}
          action={
            blocking ? (
              <Link to="/studio/billing" className="link-strong" onClick={onDone}>
                View billing
              </Link>
            ) : undefined
          }
        />
      ) : null}

      <div className="dialog__footer dialog__footer--inline">
        <Button variant="ghost" onClick={onDone} disabled={create.isPending}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" pending={create.isPending}>
          Create session
        </Button>
      </div>
    </form>
  );
}
