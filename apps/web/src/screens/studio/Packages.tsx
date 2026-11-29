import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { rupiah, type Package, type PackageInput } from '@selfroll/shared';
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
  useTitle('Packages');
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
      toast('The package status was not saved. Please try again.');
    },
    onSettled: () => void queryClient.invalidateQueries({ queryKey: qk.packages }),
  });

  const remove = useMutation({
    mutationFn: (id: string) => api.packages.remove(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: qk.packages });
      setDeleting(null);
      toast('Package deleted.');
    },
  });

  const packages = list.data ? [...list.data.packages].sort((a, b) => a.sort - b.sort) : [];

  return (
    <div className="studio-page studio-page--narrow">
      <PageHead
        title="Packages"
        description="What customers choose on your booking page, and what you pick when starting a session."
        actions={
          <Button variant="primary" size="lg" onClick={() => setEditing('new')}>
            <PlusIcon size={18} />
            New package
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
          title="Packages could not load."
          action={
            <button type="button" className="link-strong" onClick={() => void list.refetch()}>
              Try again
            </button>
          }
        />
      ) : packages.length === 0 ? (
        <EmptyState
          icon={<PackageIcon size={28} />}
          title="No packages yet"
          action={
            <Button variant="primary" onClick={() => setEditing('new')}>
              <PlusIcon size={18} />
              Create a package
            </Button>
          }
        >
          Start with your most popular one, for example a 15-minute self photo for 1–4 people.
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
                    <ClockIcon size={15} /> {p.durationMinutes} min
                  </span>
                  <span>
                    <PeopleIcon size={15} /> up to {p.maxPeople} people
                  </span>
                </p>
                {p.description ? <p className="package-row__desc">{p.description}</p> : null}
              </div>
              <div className="package-row__actions">
                <Switch
                  checked={p.active}
                  onCheckedChange={(active) => toggle.mutate({ id: p.id, active })}
                  ariaLabel={`Show ${p.name} on the booking page`}
                />
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Edit ${p.name}`}
                  onClick={() => setEditing(p)}
                >
                  <EditIcon size={20} />
                </Button>
                <Button
                  variant="danger-ghost"
                  size="icon"
                  aria-label={`Delete ${p.name}`}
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
        title={editing === 'new' ? 'New package' : 'Edit package'}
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
        title={`Delete ${deleting?.name ?? 'this package'}?`}
        description="Past sessions keep the package name. To simply stop offering it, switch it off instead."
        confirmLabel="Delete package"
        danger
        pending={remove.isPending}
        error={remove.error ? errorText(remove.error, 'The package could not be deleted.') : null}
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
      toast(pkg ? 'Package updated.' : 'Package added.');
      onDone();
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    const next: Record<string, string> = {};
    const minutes = Number(duration);
    const people = Number(maxPeople);
    if (name.trim().length < 2) next.name = 'Enter a package name, at least 2 letters.';
    if (!Number.isInteger(minutes) || minutes < 5 || minutes > 480)
      next.duration = 'Between 5 and 480 minutes.';
    if (!Number.isInteger(people) || people < 1 || people > 50)
      next.maxPeople = 'Between 1 and 50 people.';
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
      <Field label="Package name" error={errors.name}>
        {(p) => (
          <Input
            {...p}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Self Photo 15 min"
            maxLength={60}
            autoFocus
          />
        )}
      </Field>
      <Field label="Price" hint={price ? rupiah(price) : 'Enter 0 if it is free.'}>
        {(p) => (
          <span className="input-prefix">
            <span className="input-prefix__text" aria-hidden="true">
              Rp
            </span>
            <Input
              {...p}
              inputMode="numeric"
              value={price ? thousands(price) : ''}
              placeholder="50,000"
              onChange={(e) =>
                setPrice(Math.min(50_000_000, Number(digitsOnly(e.target.value) || 0)))
              }
            />
          </span>
        )}
      </Field>
      <div className="form-row">
        <Field label="Duration (minutes)" error={errors.duration}>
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
        <Field label="Max. people" error={errors.maxPeople}>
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
      <Field label="Description" aside="Optional">
        {(p) => (
          <Textarea
            {...p}
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={200}
            placeholder="e.g. includes one 4R print and every soft file"
          />
        )}
      </Field>
      <Switch
        checked={active}
        onCheckedChange={setActive}
        label="Show on the booking page"
        description="Switch off to hide the package without deleting it."
      />
      {save.error ? (
        <Notice
          tone="error"
          title={errorText(save.error, 'The package was not saved. Please try again.')}
        />
      ) : null}
      <div className="dialog__footer dialog__footer--inline">
        <Button variant="ghost" onClick={onDone} disabled={save.isPending}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" pending={save.isPending}>
          {pkg ? 'Save changes' : 'Add package'}
        </Button>
      </div>
    </form>
  );
}
