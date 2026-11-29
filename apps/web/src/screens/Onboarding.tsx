import { useState, type FormEvent } from 'react';
import { useNavigate, useOutletContext } from 'react-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  normalizeWhatsapp,
  rupiah,
  SLUG_PATTERN,
  slugify,
  type Me,
  type Studio,
} from '@klise/shared';
import { api, isApiError, qk } from '@/lib/api';
import { digitsOnly, errorText, thousands } from '@/lib/format';
import { useTitle } from '@/lib/use-title';
import { SlugStatus, useSlugCheck } from '@/components/slug';
import { Button } from '@/components/ui/Button';
import { Field, Input, Textarea } from '@/components/ui/Field';
import { Notice } from '@/components/ui/Feedback';

export function Onboarding() {
  useTitle('Mulai');
  const me = useOutletContext<Me>();
  const [studio, setStudio] = useState<Studio | null>(null);
  return (
    <div className="onboarding">
      <p className="onboarding__step">Langkah {studio ? 2 : 1} dari 2</p>
      {studio ? <PackageStep me={me} studio={studio} /> : <StudioStep me={me} onDone={setStudio} />}
    </div>
  );
}

function StudioStep({ me, onDone }: { me: Me; onDone: (studio: Studio) => void }) {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugEdited, setSlugEdited] = useState(false);
  const [city, setCity] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const slugState = useSlugCheck(slug);
  const host = window.location.host;

  const create = useMutation({
    mutationFn: api.studio.create,
    // The layout leaves /mulai as soon as `me` has a studio, so the cache is
    // only updated once the package step is done.
    onSuccess: (studio) => onDone(studio),
    onError: (error) => {
      if (isApiError(error, 'studio_exists')) navigate('/studio', { replace: true });
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    const next: Record<string, string> = {};
    if (name.trim().length < 2) next.name = 'Isi nama studio, minimal 2 huruf.';
    if (!SLUG_PATTERN.test(slug))
      next.slug = 'Alamat berisi 3–40 huruf kecil, angka atau tanda hubung.';
    else if (slugState === 'taken') next.slug = 'Alamat ini sudah dipakai. Coba variasi lain.';
    else if (slugState === 'reserved')
      next.slug = 'Alamat ini tidak bisa dipakai. Coba variasi lain.';
    const wa = whatsapp.trim() ? normalizeWhatsapp(whatsapp) : null;
    if (whatsapp.trim() && !wa)
      next.whatsapp = 'Nomor WhatsApp belum benar. Contoh: 0812 3456 7890.';
    setErrors(next);
    if (Object.keys(next).length) return;
    create.mutate({
      name: name.trim(),
      slug,
      city: city.trim() || undefined,
      whatsapp: wa ?? undefined,
    });
  }

  const firstName = me.user.name.split(' ')[0];
  return (
    <section aria-labelledby="studio-step-title">
      <h1 id="studio-step-title" className="page-title">
        Halo {firstName}, kenalan dulu dengan studio kamu
      </h1>
      <p className="page-lede">
        Nama ini muncul di galeri pelanggan dan halaman booking. Bisa diubah kapan saja.
      </p>
      <form className="form-stack onboarding__form" onSubmit={submit} noValidate>
        <Field label="Nama studio" error={errors.name}>
          {(p) => (
            <Input
              {...p}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (!slugEdited) setSlug(slugify(e.target.value));
              }}
              placeholder="Contoh: Ruang Senyum Self Photo"
              maxLength={60}
              autoFocus
            />
          )}
        </Field>
        <Field
          label="Alamat halaman booking"
          aside={<SlugStatus state={slugState} />}
          hint={slug ? `${host}/b/${slug}` : 'Terisi otomatis dari nama studio.'}
          error={
            errors.slug ??
            (isApiError(create.error, 'slug_taken')
              ? 'Alamat ini baru saja dipakai. Coba variasi lain.'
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
                value={slug}
                onChange={(e) => {
                  setSlugEdited(true);
                  setSlug(
                    e.target.value
                      .toLowerCase()
                      .replace(/[^a-z0-9-]/g, '')
                      .slice(0, 40),
                  );
                }}
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
              />
            </span>
          )}
        </Field>
        <div className="form-row">
          <Field label="Kota" aside="Opsional">
            {(p) => (
              <Input
                {...p}
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Contoh: Depok"
              />
            )}
          </Field>
          <Field label="WhatsApp studio" aside="Opsional" error={errors.whatsapp}>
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
        </div>
        {create.error &&
        !isApiError(create.error, 'slug_taken') &&
        !isApiError(create.error, 'studio_exists') ? (
          <Notice
            tone="error"
            title={errorText(create.error, 'Studio belum bisa dibuat. Coba lagi ya.')}
          />
        ) : null}
        <div className="form-actions">
          <Button type="submit" variant="primary" size="lg" pending={create.isPending}>
            Lanjut
          </Button>
        </div>
      </form>
    </section>
  );
}

function PackageStep({ me, studio }: { me: Me; studio: Studio }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const finish = () => {
    queryClient.setQueryData<Me>(qk.me, { ...me, studio });
    void queryClient.invalidateQueries({ queryKey: qk.me });
    navigate('/studio', { replace: true });
  };
  const [name, setName] = useState('Self Photo 15 menit');
  const [price, setPrice] = useState(50_000);
  const [duration, setDuration] = useState(15);
  const [maxPeople, setMaxPeople] = useState(4);
  const [description, setDescription] = useState('1–4 orang, semua soft file dikirim lewat QR.');

  const create = useMutation({
    mutationFn: api.packages.create,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: qk.packages });
      finish();
    },
  });

  return (
    <section aria-labelledby="package-step-title">
      <h1 id="package-step-title" className="page-title">
        Paket pertama kamu
      </h1>
      <p className="page-lede">
        Kami isi dengan paket yang paling umum. Ubah sesuai harga studio kamu, atau lewati dan atur
        nanti.
      </p>
      <form
        className="form-stack onboarding__form"
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim().length < 2 || price < 0 || duration < 5 || maxPeople < 1) return;
          create.mutate({
            name: name.trim(),
            price,
            durationMinutes: duration,
            maxPeople,
            description: description.trim() || null,
            active: true,
          });
        }}
      >
        <Field label="Nama paket">
          {(p) => (
            <Input {...p} value={name} onChange={(e) => setName(e.target.value)} maxLength={60} />
          )}
        </Field>
        <div className="form-row form-row--3">
          <Field label="Harga" hint={rupiah(price)}>
            {(p) => (
              <span className="input-prefix">
                <span className="input-prefix__text" aria-hidden="true">
                  Rp
                </span>
                <Input
                  {...p}
                  inputMode="numeric"
                  value={thousands(price)}
                  onChange={(e) =>
                    setPrice(Math.min(50_000_000, Number(digitsOnly(e.target.value) || 0)))
                  }
                />
              </span>
            )}
          </Field>
          <Field label="Durasi (menit)">
            {(p) => (
              <Input
                {...p}
                type="number"
                min={5}
                max={240}
                step={5}
                value={duration}
                onChange={(e) => setDuration(Number(e.target.value))}
              />
            )}
          </Field>
          <Field label="Maks. orang">
            {(p) => (
              <Input
                {...p}
                type="number"
                min={1}
                max={30}
                value={maxPeople}
                onChange={(e) => setMaxPeople(Number(e.target.value))}
              />
            )}
          </Field>
        </div>
        <Field label="Keterangan" aside="Opsional">
          {(p) => (
            <Textarea
              {...p}
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={200}
            />
          )}
        </Field>
        {create.error ? (
          <Notice
            tone="error"
            title={errorText(create.error, 'Paket belum tersimpan. Coba lagi ya.')}
          />
        ) : null}
        <div className="form-actions">
          <Button type="submit" variant="primary" size="lg" pending={create.isPending}>
            Simpan paket
          </Button>
          <Button variant="ghost" size="lg" onClick={finish} disabled={create.isPending}>
            Lewati dulu
          </Button>
        </div>
      </form>
    </section>
  );
}
