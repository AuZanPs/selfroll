import { useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  minuteLabel,
  normalizeWhatsapp,
  PLANS,
  SLUG_PATTERN,
  type Me,
  type Studio,
  type UpdateStudioInput,
} from '@klise/shared';
import { api, isApiError, qk } from '@/lib/api';
import { copyText, errorText } from '@/lib/format';
import { useTitle } from '@/lib/use-title';
import { useStudio } from '@/components/Layouts';
import { PageHead } from '@/components/PageHead';
import { SlugStatus, useSlugCheck } from '@/components/slug';
import { CopyIcon, ExternalIcon } from '@/components/icons';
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
  useTitle('Pengaturan');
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
      toast('Pengaturan tersimpan.');
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    const next: Record<string, string> = {};
    if (form.name.trim().length < 2) next.name = 'Nama studio minimal 2 huruf.';
    if (!SLUG_PATTERN.test(form.slug)) next.slug = '3–40 huruf kecil, angka atau tanda hubung.';
    else if (slugState === 'taken') next.slug = 'Alamat ini sudah dipakai studio lain.';
    else if (slugState === 'reserved')
      next.slug = 'Alamat ini tidak bisa dipakai. Coba variasi lain.';
    const wa = form.whatsapp.trim() ? normalizeWhatsapp(form.whatsapp) : null;
    if (form.whatsapp.trim() && !wa)
      next.whatsapp = 'Nomor WhatsApp belum benar. Contoh: 0812 3456 7890.';
    if (form.closeMinute <= form.openMinute) next.hours = 'Jam tutup harus setelah jam buka.';
    const capacity = Number(form.capacity);
    if (!Number.isInteger(capacity) || capacity < 1 || capacity > 20)
      next.capacity = 'Antara 1 sampai 20.';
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
        title="Pengaturan"
        description="Profil studio, galeri pelanggan dan halaman booking."
      />

      <form className="settings" onSubmit={submit} noValidate>
        <FormSection
          id="profil"
          title="Profil studio"
          description="Tampil di galeri pelanggan dan halaman booking."
        >
          <Field label="Nama studio" error={errors.name}>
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
            label="Alamat halaman booking"
            aside={<SlugStatus state={slugState} />}
            hint="Mengubah alamat membuat link booking yang lama berhenti bekerja."
            error={
              errors.slug ??
              (isApiError(save.error, 'slug_taken')
                ? 'Alamat ini sudah dipakai studio lain.'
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
                  (await copyText(bookingUrl)) ? 'Link booking disalin.' : 'Belum bisa menyalin.',
                )
              }
            >
              <CopyIcon size={16} />
              Salin link
            </Button>
            <Link to={`/b/${studio.slug}`} target="_blank" className="link-quiet">
              Buka
              <ExternalIcon size={16} />
            </Link>
          </div>
          <div className="form-row">
            <Field label="Kota">
              {(p) => (
                <Input {...p} value={form.city} onChange={(e) => set('city', e.target.value)} />
              )}
            </Field>
            <Field label="WhatsApp studio" error={errors.whatsapp}>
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
          <Field label="Alamat studio">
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

        <FormSection id="galeri" title="Galeri pelanggan">
          <Field
            label="Masa simpan galeri"
            hint={`Setelah itu foto dihapus otomatis. Paket ${plan.name} bisa sampai ${plan.maxRetentionDays} hari.`}
          >
            {(p) => (
              <Select
                {...p}
                value={String(form.retentionDays)}
                onChange={(e) => set('retentionDays', Number(e.target.value))}
              >
                {retention.map((d) => (
                  <option key={d} value={d} disabled={d > plan.maxRetentionDays}>
                    {d} hari
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field
            label="Catatan di galeri"
            aside={`${form.galleryNote.length}/200`}
            hint="Muncul di bawah sapaan untuk pelanggan."
          >
            {(p) => (
              <Textarea
                {...p}
                rows={3}
                value={form.galleryNote}
                onChange={(e) => set('galleryNote', e.target.value.slice(0, 200))}
                placeholder="Makasih sudah foto di sini! Tag kami di Instagram ya."
              />
            )}
          </Field>
        </FormSection>

        <FormSection id="booking" title="Halaman booking">
          <Switch
            checked={form.bookingEnabled}
            onCheckedChange={(v) => set('bookingEnabled', v)}
            disabled={!plan.bookingPage}
            label="Terima booking online"
            description={
              plan.bookingPage
                ? 'Pelanggan bisa memilih paket dan jam lewat halaman booking.'
                : `Halaman booking tidak termasuk di paket ${plan.name}.`
            }
          />
          {!plan.bookingPage ? (
            <p className="form-note">
              <Link to="/studio/langganan">Naikkan ke paket Studio</Link> untuk membuka booking
              online.
            </p>
          ) : null}
          <div className="form-row">
            <Field label="Jam buka" error={errors.hours}>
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
            <Field label="Jam tutup">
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
            <Field label="Jarak antar slot">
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
                        {m} menit
                      </option>
                    ))}
                </Select>
              )}
            </Field>
            <Field
              label="Kapasitas per slot"
              hint="Jumlah ruang atau kamera yang bisa dipakai bersamaan."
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
            title={errorText(save.error, 'Pengaturan belum tersimpan. Coba lagi ya.')}
          />
        ) : null}

        <div className="save-bar" data-dirty={dirty || undefined}>
          <p className="save-bar__text">
            {dirty ? 'Ada perubahan yang belum disimpan.' : 'Semua perubahan sudah tersimpan.'}
          </p>
          <div className="save-bar__actions">
            {dirty ? (
              <Button variant="ghost" onClick={() => setForm(initial)} disabled={save.isPending}>
                Batalkan
              </Button>
            ) : null}
            <Button type="submit" variant="primary" disabled={!dirty} pending={save.isPending}>
              Simpan
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}
