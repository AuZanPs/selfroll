import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  normalizeWhatsapp,
  rupiah,
  type SessionDetail,
  type UpdateSessionInput,
} from '@selfroll/shared';
import { api, qk } from '@/lib/api';
import { errorText } from '@/lib/format';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Notice } from '@/components/ui/Feedback';
import { Field, Input, Select, Textarea } from '@/components/ui/Field';
import { Switch } from '@/components/ui/Switch';

const PIN_RE = /^\d{4,6}$/;

export function EditSessionDialog({
  open,
  onOpenChange,
  session,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  session: SessionDetail;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="Edit session">
      <EditForm session={session} onDone={() => onOpenChange(false)} />
    </Dialog>
  );
}

function localWhatsapp(intl: string | null): string {
  if (!intl) return '';
  return intl.startsWith('62') ? `0${intl.slice(2)}` : intl;
}

function EditForm({ session, onDone }: { session: SessionDetail; onDone: () => void }) {
  const queryClient = useQueryClient();
  const packages = useQuery({ queryKey: qk.packages, queryFn: api.packages.list });
  const options = (packages.data?.packages ?? []).filter(
    (p) => p.active || p.id === session.packageId,
  );

  const [name, setName] = useState(session.customerName);
  const [whatsapp, setWhatsapp] = useState(localWhatsapp(session.customerWhatsapp));
  const [packageId, setPackageId] = useState(session.packageId ?? '');
  const [people, setPeople] = useState(session.people);
  const [notes, setNotes] = useState(session.notes ?? '');
  const [pinOn, setPinOn] = useState(session.hasPin);
  const [pin, setPin] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const max = options.find((p) => p.id === packageId)?.maxPeople ?? Math.max(20, session.people);

  const save = useMutation({
    mutationFn: (input: UpdateSessionInput) => api.sessions.update(session.id, input),
    onSuccess: (updated) => {
      queryClient.setQueryData(qk.session(session.id), updated);
      void queryClient.invalidateQueries({ queryKey: qk.sessionsAll });
      onDone();
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    const next: Record<string, string> = {};
    if (!name.trim()) next.name = 'Enter the customer’s name.';
    const wa = whatsapp.trim() ? normalizeWhatsapp(whatsapp) : null;
    if (whatsapp.trim() && !wa)
      next.whatsapp = 'That WhatsApp number does not look right. Example: 0812 3456 7890.';
    if (pinOn && !session.hasPin && !PIN_RE.test(pin)) next.pin = 'Enter a 4 to 6 digit PIN.';
    if (pinOn && pin && !PIN_RE.test(pin)) next.pin = 'PIN berisi 4 sampai 6 angka.';
    setErrors(next);
    if (Object.keys(next).length) return;

    // Send only what changed.
    const input: UpdateSessionInput = {};
    if (name.trim() !== session.customerName) input.customerName = name.trim();
    if (wa !== session.customerWhatsapp) input.customerWhatsapp = wa;
    if ((packageId || null) !== session.packageId) input.packageId = packageId || null;
    if (people !== session.people) input.people = people;
    if ((notes.trim() || null) !== session.notes) input.notes = notes.trim() || null;
    if (!pinOn && session.hasPin) input.pin = null;
    if (pinOn && pin) input.pin = pin;
    if (Object.keys(input).length === 0) {
      onDone();
      return;
    }
    save.mutate(input);
  }

  return (
    <form className="form-stack" onSubmit={submit} noValidate>
      <Field label="Customer name" error={errors.name}>
        {(p) => (
          <Input {...p} value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
        )}
      </Field>
      <Field label="WhatsApp" aside="Optional" error={errors.whatsapp}>
        {(p) => (
          <Input
            {...p}
            value={whatsapp}
            onChange={(e) => setWhatsapp(e.target.value)}
            inputMode="tel"
            placeholder="0812 3456 7890"
          />
        )}
      </Field>
      <div className="form-row">
        <Field label="Package">
          {(p) => (
            <Select {...p} value={packageId} onChange={(e) => setPackageId(e.target.value)}>
              {options.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name} · {rupiah(o.price)}
                </option>
              ))}
              <option value="">No package</option>
            </Select>
          )}
        </Field>
        <Field label="People">
          {(p) => (
            <Select
              {...p}
              value={String(Math.min(people, max))}
              onChange={(e) => setPeople(Number(e.target.value))}
            >
              {Array.from({ length: max }, (_, i) => i + 1).map((n) => (
                <option key={n} value={n}>
                  {n} {n === 1 ? 'person' : 'people'}
                </option>
              ))}
            </Select>
          )}
        </Field>
      </div>
      <Field label="Notes" aside="Only visible to the studio">
        {(p) => (
          <Textarea
            {...p}
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            maxLength={300}
          />
        )}
      </Field>
      <Switch
        checked={pinOn}
        onCheckedChange={setPinOn}
        label="Lock the gallery with a PIN"
        description="The customer types the PIN to open the gallery."
      />
      {pinOn ? (
        <Field
          label={session.hasPin ? 'New PIN' : 'PIN'}
          hint={session.hasPin ? 'Leave empty to keep the current PIN.' : undefined}
          error={errors.pin}
        >
          {(p) => (
            <Input
              {...p}
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
              inputMode="numeric"
              autoComplete="off"
              placeholder="4–6 digits"
              className="input--pin"
            />
          )}
        </Field>
      ) : null}
      {save.error ? (
        <Notice
          tone="error"
          title={errorText(save.error, 'Your changes were not saved. Please try again.')}
        />
      ) : null}
      <div className="dialog__footer dialog__footer--inline">
        <Button variant="ghost" onClick={onDone} disabled={save.isPending}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" pending={save.isPending}>
          Save changes
        </Button>
      </div>
    </form>
  );
}
