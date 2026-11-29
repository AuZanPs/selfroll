import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { rupiah, type Package, type PackageInput } from '@klise/shared';
import { api, qk } from '@/lib/api';
import { digitsOnly, errorText, thousands } from '@/lib/format';
import { useTitle } from '@/lib/use-title';
import { PageHead } from '@/components/PageHead';
import {
  ClockIcon,
  EditIcon,
  PackageIcon,
  PeopleIcon,
  PlusIcon,
  TrashIcon,
} from '@/components/icons';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/Confirm';
import { Dialog } from '@/components/ui/Dialog';
import { EmptyState, Notice, Skeleton } from '@/components/ui/Feedback';
import { Field, Input, Textarea } from '@/components/ui/Field';
import { Switch } from '@/components/ui/Switch';
import { toast } from '@/components/ui/Toast';

export function Packages() {
  useTitle('Paket');
  const queryClient = useQueryClient();
  const list = useQuery({ queryKey: qk.packages, queryFn: api.packages.list });
  const [editing, setEditing] = useState<Package | 'new' | null>(null);
  const [deleting, setDeleting] = useState<Package | null>(null);

  const toggle = useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) =>
      api.packages.update(id, { active }),
    onMutate: async ({ id, active }) => {
      await queryClient.cancelQueries({ queryKey: qk.packages });
      const before = queryClient.getQueryData<{ packages: Package[] }>(qk.packages);
      queryClient.setQueryData<{ packages: Package[] }>(qk.packages, (old) =>
        old ? { packages: old.packages.map((p) => (p.id === id ? { ...p, active } : p)) } : old,
      );
      return { before };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.before) queryClient.setQueryData(qk.packages, ctx.before);
      toast('Status paket belum tersimpan. Coba lagi ya.');
    },
    onSettled: () => void queryClient.invalidateQueries({ queryKey: qk.packages }),
  });

  const remove = useMutation({
    mutationFn: (id: string) => api.packages.remove(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: qk.packages });
      setDeleting(null);
      toast('Paket dihapus.');
    },
  });

  const packages = list.data ? [...list.data.packages].sort((a, b) => a.sort - b.sort) : [];

  return (
    <div className="studio-page studio-page--narrow">
      <PageHead
        title="Paket"
        description="Paket yang dipilih pelanggan di halaman booking dan waktu kamu membuat sesi."
        actions={
          <Button variant="primary" size="lg" onClick={() => setEditing('new')}>
            <PlusIcon size={18} />
            Paket baru
          </Button>
        }
      />

      {list.isPending ? (
        <div className="row-list">
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} style={{ height: 96 }} />
          ))}
        </div>
      ) : list.error ? (
        <Notice
          tone="error"
          title="Paket belum bisa dimuat."
          action={
            <button type="button" className="link-strong" onClick={() => void list.refetch()}>
              Coba lagi
            </button>
          }
        />
      ) : packages.length === 0 ? (
        <EmptyState
          icon={<PackageIcon size={28} />}
          title="Belum ada paket."
          action={
            <Button variant="primary" onClick={() => setEditing('new')}>
              <PlusIcon size={18} />
              Buat paket
            </Button>
          }
        >
          Mulai dari paket yang paling sering dipilih, misalnya self photo 15 menit untuk 1–4 orang.
        </EmptyState>
      ) : (
        <ul className="package-list">
          {packages.map((p) => (
            <li key={p.id} className="package-row" data-inactive={!p.active || undefined}>
              <div className="package-row__main">
                <p className="package-row__name">
                  {p.name}
                  {!p.active ? <span className="plain-chip">Disembunyikan</span> : null}
                </p>
                <p className="package-row__meta">
                  <span className="package-row__price">{rupiah(p.price)}</span>
                  <span>
                    <ClockIcon size={15} /> {p.durationMinutes} menit
                  </span>
                  <span>
                    <PeopleIcon size={15} /> maks. {p.maxPeople} orang
                  </span>
                </p>
                {p.description ? <p className="package-row__desc">{p.description}</p> : null}
              </div>
              <div className="package-row__actions">
                <Switch
                  checked={p.active}
                  onCheckedChange={(active) => toggle.mutate({ id: p.id, active })}
                  ariaLabel={`Tampilkan ${p.name} di halaman booking`}
                />
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Ubah ${p.name}`}
                  onClick={() => setEditing(p)}
                >
                  <EditIcon size={20} />
                </Button>
                <Button
                  variant="danger-ghost"
                  size="icon"
                  aria-label={`Hapus ${p.name}`}
                  onClick={() => setDeleting(p)}
                >
                  <TrashIcon size={20} />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Dialog
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
        title={editing === 'new' ? 'Paket baru' : 'Ubah paket'}
      >
        {editing !== null ? (
          <PackageForm pkg={editing === 'new' ? null : editing} onDone={() => setEditing(null)} />
        ) : null}
      </Dialog>

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => {
          if (!open) {
            setDeleting(null);
            remove.reset();
          }
        }}
        title={`Hapus paket ${deleting?.name ?? ''}?`}
        description="Sesi lama tetap menyimpan nama paketnya. Kalau hanya ingin berhenti menawarkan, matikan saja tombolnya."
        confirmLabel="Hapus paket"
        danger
        pending={remove.isPending}
        error={remove.error ? errorText(remove.error, 'Paket belum bisa dihapus.') : null}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
      />
    </div>
  );
}

function PackageForm({ pkg, onDone }: { pkg: Package | null; onDone: () => void }) {
  const queryClient = useQueryClient();
  const [name, setName] = useState(pkg?.name ?? '');
  const [description, setDescription] = useState(pkg?.description ?? '');
  const [price, setPrice] = useState(pkg?.price ?? 0);
  const [duration, setDuration] = useState(String(pkg?.durationMinutes ?? 15));
  const [maxPeople, setMaxPeople] = useState(String(pkg?.maxPeople ?? 4));
  const [active, setActive] = useState(pkg?.active ?? true);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const save = useMutation({
    mutationFn: (input: PackageInput) =>
      pkg ? api.packages.update(pkg.id, input) : api.packages.create(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: qk.packages });
      toast(pkg ? 'Paket diperbarui.' : 'Paket ditambahkan.');
      onDone();
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    const next: Record<string, string> = {};
    const minutes = Number(duration);
    const people = Number(maxPeople);
    if (name.trim().length < 2) next.name = 'Isi nama paket, minimal 2 huruf.';
    if (!Number.isInteger(minutes) || minutes < 5 || minutes > 480)
      next.duration = 'Durasi 5 sampai 480 menit.';
    if (!Number.isInteger(people) || people < 1 || people > 50)
      next.maxPeople = 'Antara 1 sampai 50 orang.';
    setErrors(next);
    if (Object.keys(next).length) return;
    save.mutate({
      name: name.trim(),
      description: description.trim() || null,
      price,
      durationMinutes: minutes,
      maxPeople: people,
      active,
    });
  }

  return (
    <form className="form-stack" onSubmit={submit} noValidate>
      <Field label="Nama paket" error={errors.name}>
        {(p) => (
          <Input
            {...p}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Self Photo 15 menit"
            maxLength={60}
            autoFocus
          />
        )}
      </Field>
      <Field label="Harga" hint={price ? rupiah(price) : 'Isi 0 kalau gratis.'}>
        {(p) => (
          <span className="input-prefix">
            <span className="input-prefix__text" aria-hidden="true">
              Rp
            </span>
            <Input
              {...p}
              inputMode="numeric"
              value={price ? thousands(price) : ''}
              placeholder="50.000"
              onChange={(e) =>
                setPrice(Math.min(50_000_000, Number(digitsOnly(e.target.value) || 0)))
              }
            />
          </span>
        )}
      </Field>
      <div className="form-row">
        <Field label="Durasi (menit)" error={errors.duration}>
          {(p) => (
            <Input
              {...p}
              type="number"
              inputMode="numeric"
              min={5}
              max={480}
              step={5}
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
            />
          )}
        </Field>
        <Field label="Maks. orang" error={errors.maxPeople}>
          {(p) => (
            <Input
              {...p}
              type="number"
              inputMode="numeric"
              min={1}
              max={50}
              value={maxPeople}
              onChange={(e) => setMaxPeople(e.target.value)}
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
            placeholder="Contoh: termasuk 1 cetak 4R dan semua soft file"
          />
        )}
      </Field>
      <Switch
        checked={active}
        onCheckedChange={setActive}
        label="Tampilkan di halaman booking"
        description="Matikan untuk menyembunyikan paket tanpa menghapusnya."
      />
      {save.error ? (
        <Notice
          tone="error"
          title={errorText(save.error, 'Paket belum tersimpan. Coba lagi ya.')}
        />
      ) : null}
      <div className="dialog__footer dialog__footer--inline">
        <Button variant="ghost" onClick={onDone} disabled={save.isPending}>
          Batal
        </Button>
        <Button type="submit" variant="primary" pending={save.isPending}>
          {pkg ? 'Simpan' : 'Tambah paket'}
        </Button>
      </div>
    </form>
  );
}
