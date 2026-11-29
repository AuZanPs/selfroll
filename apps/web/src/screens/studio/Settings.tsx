import { useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  minuteLabel,
  normalizeWhatsapp,
  PLANS,
  SLUG_PATTERN,
  type Me,
  type Studio,
  type UpdateStudioInput,
} from '@selfroll/shared';
import { api, isApiError, qk } from '@/lib/api';
import { copyText, errorText } from '@/lib/format';
import { useTitle } from '@/lib/use-title';
import { useStudio } from '@/components/Layouts';
import { PageHead } from '@/components/PageHead';
import { SlugStatus, useSlugCheck } from '@/components/slug';
import { CopyIcon, ExternalIcon, TrashIcon } from '@/components/icons';
import { ConfirmDialog } from '@/components/ui/Confirm';
import { signOut } from '@/lib/auth-client';
import { Button } from '@/components/ui/Button';
import { Notice } from '@/components/ui/Feedback';
import { Field, FormSection, Input, Select, Textarea } from '@/components/ui/Field';
import { Switch } from '@/components/ui/Switch';
import { toast } from '@/components/ui/Toast';

const RETENTION_STEPS = [7, 14, 30, 60, 90, 180];
const SLOT_STEPS = [10, 15, 20, 30, 45, 60, 90, 120];
const HALF_HOURS = Array.from({ length: 49 }, (_, i) => i * 30);

type Form = {
  name: string;
  slug: string;
  city: string;
  address: string;
  whatsapp: string;
  instagram: string;
  retentionDays: number;
  galleryNote: string;
  bookingEnabled: boolean;
  openMinute: number;
  closeMinute: number;
  slotMinutes: number;
  capacity: string;
};

function toForm(s: Studio): Form {
  return {
    name: s.name,
    slug: s.slug,
    city: s.city ?? '',
    address: s.address ?? '',
    whatsapp: s.whatsapp
      ? s.whatsapp.startsWith('62')
        ? `0${s.whatsapp.slice(2)}`
        : s.whatsapp
      : '',
    instagram: s.instagram ?? '',
    retentionDays: s.retentionDays,
    galleryNote: s.galleryNote ?? '',
    bookingEnabled: s.bookingEnabled,
    openMinute: s.openMinute,
    closeMinute: s.closeMinute,
    slotMinutes: s.slotMinutes,
    capacity: String(s.capacity),
  };
}

export function Settings() {
  useTitle('Settings');
  const { me, studio } = useStudio();
  // Re-key the form on every saved version, so it always starts from the server's values.
  return <SettingsForm key={`${studio.id}-${JSON.stringify(studio)}`} me={me} studio={studio} />;
}

function SettingsForm({ me, studio }: { me: Me; studio: Studio }) {
  const queryClient = useQueryClient();
  const initial = useMemo(() => toForm(studio), [studio]);
  const [form, setForm] = useState<Form>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const slugState = useSlugCheck(form.slug, studio.slug);
  const plan = PLANS[studio.plan];
  const bookingUrl = `${window.location.origin}/b/${studio.slug}`;
  const retention = RETENTION_STEPS.filter((d) => d <= plan.maxRetentionDays);
  if (!retention.includes(plan.maxRetentionDays)) retention.push(plan.maxRetentionDays);
  if (!retention.includes(form.retentionDays)) retention.push(form.retentionDays);
  retention.sort((a, b) => a - b);

  const set = <K extends keyof Form>(key: K, value: Form[K]) =>
    setForm((f) => ({ ...f, [key]: value }));
  const dirty = JSON.stringify(form) !== JSON.stringify(initial);

  const save = useMutation({
    mutationFn: (input: UpdateStudioInput) => api.studio.update(input),
    onSuccess: (updated) => {
      queryClient.setQueryData<Me>(qk.me, { ...me, studio: updated });
      void queryClient.invalidateQueries({ queryKey: qk.stats });
      toast('Settings saved.');
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    const next: Record<string, string> = {};
    if (form.name.trim().length < 2) next.name = 'Use at least 2 letters for the studio name.';
    if (!SLUG_PATTERN.test(form.slug)) next.slug = '3–40 lowercase letters, numbers or hyphens.';
    else if (slugState === 'taken') next.slug = 'Another studio already uses this address.';
    else if (slugState === 'reserved') next.slug = 'This address is reserved. Try a variation.';
    const wa = form.whatsapp.trim() ? normalizeWhatsapp(form.whatsapp) : null;
    if (form.whatsapp.trim() && !wa)
      next.whatsapp = 'That WhatsApp number does not look right. Example: 0812 3456 7890.';
    if (form.closeMinute <= form.openMinute)
      next.hours = 'Closing time must be after opening time.';
    const capacity = Number(form.capacity);
    if (!Number.isInteger(capacity) || capacity < 1 || capacity > 20)
      next.capacity = 'Between 1 and 20.';
    setErrors(next);
    if (Object.keys(next).length) return;

    const values: UpdateStudioInput = {
      name: form.name.trim(),
      slug: form.slug,
      city: form.city.trim() || null,
      address: form.address.trim() || null,
      whatsapp: wa,
      instagram: form.instagram.trim().replace(/^@/, '') || null,
      retentionDays: Math.min(form.retentionDays, plan.maxRetentionDays),
      galleryNote: form.galleryNote.trim() || null,
      bookingEnabled: form.bookingEnabled,
      openMinute: form.openMinute,
      closeMinute: form.closeMinute,
      slotMinutes: form.slotMinutes,
      capacity,
    };
    // Only what differs from the saved studio goes over the wire.
    const input: UpdateStudioInput = {};
    for (const [key, value] of Object.entries(values) as [keyof UpdateStudioInput, unknown][]) {
      if (studio[key] !== value) (input as Record<string, unknown>)[key] = value;
    }
    if (Object.keys(input).length === 0) return;
    save.mutate(input);
  }

  return (
    <div className="studio-page studio-page--narrow">
      <PageHead
        title="Settings"
        description="Your studio profile, customer galleries and booking page."
      />

      <form className="settings" onSubmit={submit} noValidate>
        <FormSection
          id="profile"
          title="Studio profile"
          description="Shown on customer galleries and your booking page."
        >
          <Field label="Studio name" error={errors.name}>
            {(p) => (
              <Input
                {...p}
                value={form.name}
                onChange={(e) => set('name', e.target.value)}
                maxLength={60}
              />
            )}
          </Field>
          <Field
            label="Booking page address"
            aside={<SlugStatus state={slugState} />}
            hint="Changing the address stops the old booking link from working."
            error={
              errors.slug ??
              (isApiError(save.error, 'slug_taken')
                ? 'Another studio already uses this address.'
                : null)
            }
          >
            {(p) => (
              <span className="input-prefix">
                <span className="input-prefix__text" aria-hidden="true">
                  /b/
                </span>
                <Input
                  {...p}
                  value={form.slug}
                  onChange={(e) =>
                    set(
                      'slug',
                      e.target.value
                        .toLowerCase()
                        .replace(/[^a-z0-9-]/g, '')
                        .slice(0, 40),
                    )
                  }
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                />
              </span>
            )}
          </Field>
          <div className="link-box">
            <span className="link-box__url">{bookingUrl.replace(/^https?:\/\//, '')}</span>
            <Button
              variant="secondary"
              size="sm"
              onClick={async () =>
                toast(
                  (await copyText(bookingUrl))
                    ? 'Booking link copied.'
                    : 'Could not copy the link.',
                )
              }
            >
              <CopyIcon size={16} />
              Copy link
            </Button>
            <Link to={`/b/${studio.slug}`} target="_blank" rel="noopener" className="link-quiet">
              Open
              <ExternalIcon size={16} />
            </Link>
          </div>
          <div className="form-row">
            <Field label="City">
              {(p) => (
                <Input {...p} value={form.city} onChange={(e) => set('city', e.target.value)} />
              )}
            </Field>
            <Field label="Studio WhatsApp" error={errors.whatsapp}>
              {(p) => (
                <Input
                  {...p}
                  value={form.whatsapp}
                  onChange={(e) => set('whatsapp', e.target.value)}
                  inputMode="tel"
                  placeholder="0812 3456 7890"
                />
              )}
            </Field>
          </div>
          <Field label="Studio address">
            {(p) => (
              <Textarea
                {...p}
                rows={2}
                value={form.address}
                onChange={(e) => set('address', e.target.value)}
                maxLength={200}
              />
            )}
          </Field>
          <Field label="Instagram">
            {(p) => (
              <span className="input-prefix">
                <span className="input-prefix__text" aria-hidden="true">
                  @
                </span>
                <Input
                  {...p}
                  value={form.instagram.replace(/^@/, '')}
                  onChange={(e) => set('instagram', e.target.value)}
                  autoCapitalize="none"
                />
              </span>
            )}
          </Field>
        </FormSection>

        <FormSection
          id="gallery"
          title="Customer galleries"
          description="How long galleries stay online and what they say."
        >
          <Field
            label="Storage period"
            hint={`Photos are deleted automatically after this. The ${plan.name} plan allows up to ${plan.maxRetentionDays} days.`}
          >
            {(p) => (
              <Select
                {...p}
                value={String(form.retentionDays)}
                onChange={(e) => set('retentionDays', Number(e.target.value))}
              >
                {retention.map((d) => (
                  <option key={d} value={d} disabled={d > plan.maxRetentionDays}>
                    {d} days
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field
            label="Gallery note"
            aside={`${form.galleryNote.length}/200`}
            hint="Shown under the greeting on every gallery."
          >
            {(p) => (
              <Textarea
                {...p}
                rows={3}
                value={form.galleryNote}
                onChange={(e) => set('galleryNote', e.target.value.slice(0, 200))}
                placeholder="Thanks for shooting with us! Tag us on Instagram."
              />
            )}
          </Field>
        </FormSection>

        <FormSection
          id="booking"
          title="Booking page"
          description="Opening hours and slots customers can book."
        >
          <Switch
            checked={form.bookingEnabled}
            onCheckedChange={(v) => set('bookingEnabled', v)}
            disabled={!plan.bookingPage}
            label="Take online bookings"
            description={
              plan.bookingPage
                ? 'Customers can pick a package and a time on your booking page.'
                : `The booking page is not included in the ${plan.name} plan.`
            }
          />
          {!plan.bookingPage ? (
            <p className="form-note">
              <Link to="/studio/billing">Upgrade to the Studio plan</Link> to take online bookings.
            </p>
          ) : null}
          <div className="form-row">
            <Field label="Opens at" error={errors.hours}>
              {(p) => (
                <Select
                  {...p}
                  value={String(form.openMinute)}
                  onChange={(e) => set('openMinute', Number(e.target.value))}
                >
                  {HALF_HOURS.slice(0, -1).map((m) => (
                    <option key={m} value={m}>
                      {minuteLabel(m)}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <Field label="Closes at">
              {(p) => (
                <Select
                  {...p}
                  value={String(form.closeMinute)}
                  onChange={(e) => set('closeMinute', Number(e.target.value))}
                >
                  {HALF_HOURS.slice(1).map((m) => (
                    <option key={m} value={m}>
                      {m === 1440 ? '24:00' : minuteLabel(m)}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          </div>
          <div className="form-row">
            <Field label="Time between slots">
              {(p) => (
                <Select
                  {...p}
                  value={String(form.slotMinutes)}
                  onChange={(e) => set('slotMinutes', Number(e.target.value))}
                >
                  {[...new Set([...SLOT_STEPS, form.slotMinutes])]
                    .sort((a, b) => a - b)
                    .map((m) => (
                      <option key={m} value={m}>
                        {m} minutes
                      </option>
                    ))}
                </Select>
              )}
            </Field>
            <Field
              label="Capacity per slot"
              hint="How many rooms or cameras can run at the same time."
              error={errors.capacity}
            >
              {(p) => (
                <Input
                  {...p}
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={20}
                  value={form.capacity}
                  onChange={(e) => set('capacity', e.target.value)}
                />
              )}
            </Field>
          </div>
        </FormSection>

        {save.error && !isApiError(save.error, 'slug_taken') ? (
          <Notice
            tone="error"
            title={errorText(save.error, 'Your settings were not saved. Please try again.')}
          />
        ) : null}

        <div className="save-bar" data-dirty={dirty || undefined}>
          <p className="save-bar__text">
            {dirty ? 'You have unsaved changes.' : 'All changes saved.'}
          </p>
          <div className="save-bar__actions">
            {dirty ? (
              <Button variant="ghost" onClick={() => setForm(initial)} disabled={save.isPending}>
                Discard
              </Button>
            ) : null}
            <Button type="submit" variant="primary" disabled={!dirty} pending={save.isPending}>
              Save changes
            </Button>
          </div>
        </div>
      </form>

      <DangerZone studio={studio} />
    </div>
  );
}

function DangerZone({ studio }: { studio: Studio }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const matches = typed.trim() === studio.slug;
  const remove = useMutation({
    mutationFn: () => api.account.remove(typed.trim()),
    onSuccess: async () => {
      try {
        await signOut();
      } finally {
        queryClient.clear();
        toast('Your account and every photo have been deleted.', 4000);
        navigate('/', { replace: true });
      }
    },
  });

  return (
    <section className="danger-zone" aria-labelledby="danger-title">
      <div className="danger-zone__text">
        <h2 id="danger-title" className="danger-zone__title">
          Danger zone
        </h2>
        <p>
          Delete your account, the studio, every session and every photo. Customer gallery links
          stop working at once. This cannot be undone.
        </p>
      </div>
      <Button variant="danger-ghost" className="danger-zone__button" onClick={() => setOpen(true)}>
        <TrashIcon size={18} />
        Delete account
      </Button>

      <ConfirmDialog
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) {
            setTyped('');
            remove.reset();
          }
        }}
        title="Delete your account?"
        description="Every photo is removed from storage, and the studio, its sessions, packages and bookings are deleted with your account."
        confirmLabel="Delete everything"
        danger
        confirmDisabled={!matches}
        pending={remove.isPending}
        error={
          remove.error
            ? isApiError(remove.error, 'confirm_mismatch')
              ? 'That does not match your studio address.'
              : errorText(remove.error)
            : null
        }
        onConfirm={() => {
          if (matches) remove.mutate();
        }}
      >
        <Field
          label={
            <>
              Type <span className="mono">{studio.slug}</span> to confirm
            </>
          }
        >
          {(p) => (
            <Input
              {...p}
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              autoComplete="off"
            />
          )}
        </Field>
      </ConfirmDialog>
    </section>
  );
}
