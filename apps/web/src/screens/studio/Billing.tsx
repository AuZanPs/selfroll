import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  PAID_PLANS,
  PLANS,
  planPrice,
  rupiah,
  shortDate,
  type BillingCycle,
  type PaidPlanId,
  type Payment,
  type PaymentStatus,
} from '@klise/shared';
import { api, qk } from '@/lib/api';
import { cn } from '@/lib/cn';
import { errorText, planState } from '@/lib/format';
import { useTitle } from '@/lib/use-title';
import { useStudio } from '@/components/Layouts';
import { PageHead } from '@/components/PageHead';
import {
  AlertIcon,
  CardIcon,
  CheckCircleIcon,
  CheckIcon,
  ClockIcon,
  XIcon,
} from '@/components/icons';
import { Spinner } from '@/components/Spinner';
import { Button } from '@/components/ui/Button';
import { EmptyState, Notice, Skeleton } from '@/components/ui/Feedback';
import { Segmented } from '@/components/ui/Segmented';

const POLL_MS = 3_000;
const POLL_FOR_MS = 60_000;

const PAYMENT_LABEL: Record<PaymentStatus, string> = {
  paid: 'Lunas',
  pending: 'Menunggu',
  failed: 'Gagal',
  expired: 'Kedaluwarsa',
};

const isSandbox =
  import.meta.env.DEV || ['localhost', '127.0.0.1'].includes(window.location.hostname);

export function Billing() {
  useTitle('Langganan');
  const { studio } = useStudio();
  const [params, setParams] = useSearchParams();
  const orderId = params.get('order');
  const [cycle, setCycle] = useState<BillingCycle>('monthly');
  const payments = useQuery({ queryKey: qk.payments, queryFn: api.billing.payments });
  const plan = planState(studio.plan, studio.planExpiresAt);

  const checkout = useMutation({
    mutationFn: api.billing.checkout,
    // Midtrans Snap is a full-page redirect; it sends the studio back with ?order=.
    onSuccess: (result) => {
      window.location.href = result.redirectUrl;
    },
  });

  return (
    <div className="studio-page">
      <PageHead
        title="Langganan"
        description="Paket Klise kamu, perpanjangan dan riwayat pembayaran."
      />

      {orderId ? (
        <OrderStatus
          orderId={orderId}
          onDismiss={() =>
            setParams(
              (prev) => {
                const next = new URLSearchParams(prev);
                next.delete('order');
                return next;
              },
              { replace: true },
            )
          }
        />
      ) : null}

      <section
        className={cn('current-plan', plan.kind === 'expired' && 'current-plan--expired')}
        aria-labelledby="current-plan-title"
      >
        <div>
          <p className="current-plan__label">Paket kamu sekarang</p>
          <h2 id="current-plan-title" className="current-plan__name">
            {plan.name}
          </h2>
          <p className="current-plan__status">
            {plan.kind === 'expired' ? <AlertIcon size={18} /> : <ClockIcon size={18} />}
            {plan.kind === 'trial'
              ? `Masa coba sisa ${plan.daysLeft} hari, sampai ${shortDate(plan.expiresAt)}`
              : plan.kind === 'active'
                ? `Aktif sampai ${shortDate(plan.expiresAt)}`
                : `Berakhir ${shortDate(plan.expiresAt)}. Pilih paket untuk lanjut.`}
          </p>
        </div>
        <dl className="current-plan__facts">
          <div>
            <dt>Penyimpanan</dt>
            <dd>{PLANS[studio.plan].storageGb} GB</dd>
          </div>
          <div>
            <dt>Masa simpan galeri</dt>
            <dd>sampai {PLANS[studio.plan].maxRetentionDays} hari</dd>
          </div>
          <div>
            <dt>Sesi per bulan</dt>
            <dd>{PLANS[studio.plan].monthlySessions?.toLocaleString('id-ID') ?? 'Tanpa batas'}</dd>
          </div>
        </dl>
      </section>

      <div className="section-head section-head--spaced">
        <h2 className="section-title">
          {plan.kind === 'active' ? 'Perpanjang atau ganti paket' : 'Pilih paket'}
        </h2>
        <Segmented
          label="Periode tagihan"
          value={cycle}
          onChange={setCycle}
          options={[
            { value: 'monthly', label: 'Bulanan' },
            { value: 'yearly', label: 'Tahunan', badge: '2 bulan gratis' },
          ]}
        />
      </div>

      {isSandbox ? (
        <Notice tone="info" title="Mode uji coba Midtrans (sandbox)">
          Pembayaran di lingkungan pengembangan memakai sandbox Midtrans. Pakai metode uji coba,
          tidak ada uang sungguhan yang ditarik.
        </Notice>
      ) : null}

      <div className="plan-grid">
        {PAID_PLANS.map((id) => (
          <PlanCard
            key={id}
            id={id}
            cycle={cycle}
            current={studio.plan === id && plan.kind !== 'expired'}
            pending={checkout.isPending && checkout.variables?.plan === id}
            disabled={checkout.isPending}
            onChoose={() => checkout.mutate({ plan: id, cycle })}
          />
        ))}
      </div>
      {checkout.error ? (
        <Notice
          tone="error"
          title={errorText(checkout.error, 'Halaman pembayaran belum bisa dibuka. Coba lagi ya.')}
        />
      ) : null}
      <p className="billing-note">
        Bayar lewat Midtrans dengan QRIS, GoPay, virtual account bank atau kartu. Paket aktif begitu
        pembayaran terkonfirmasi. Tidak ada tagihan otomatis, kamu perpanjang sendiri saat masanya
        hampir habis.
      </p>

      <section className="payments" aria-labelledby="payments-title">
        <h2 id="payments-title" className="section-title">
          Riwayat pembayaran
        </h2>
        {payments.isPending ? (
          <Skeleton style={{ height: 120 }} />
        ) : payments.error ? (
          <Notice
            tone="error"
            title="Riwayat belum bisa dimuat."
            action={
              <button type="button" className="link-strong" onClick={() => void payments.refetch()}>
                Coba lagi
              </button>
            }
          />
        ) : payments.data.payments.length === 0 ? (
          <EmptyState icon={<CardIcon size={28} />} title="Belum ada pembayaran.">
            Pembayaran yang kamu lakukan lewat Midtrans akan muncul di sini.
          </EmptyState>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">Tanggal</th>
                  <th scope="col">Paket</th>
                  <th scope="col">Jumlah</th>
                  <th scope="col">Status</th>
                  <th scope="col">Nomor order</th>
                </tr>
              </thead>
              <tbody>
                {payments.data.payments.map((p) => (
                  <PaymentRow key={p.orderId} payment={p} />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function PlanCard({
  id,
  cycle,
  current,
  pending,
  disabled,
  onChoose,
}: {
  id: PaidPlanId;
  cycle: BillingCycle;
  current: boolean;
  pending: boolean;
  disabled: boolean;
  onChoose: () => void;
}) {
  const plan = PLANS[id];
  const price = planPrice(id, cycle);
  const featured = id === 'studio';
  return (
    <article
      className={cn('plan-card', featured && 'plan-card--featured')}
      aria-labelledby={`plan-${id}`}
    >
      <div className="plan-card__head">
        <h3 id={`plan-${id}`} className="plan-card__name">
          {plan.name}
        </h3>
        {current ? (
          <span className="plain-chip">Paket kamu</span>
        ) : featured ? (
          <span className="plain-chip plain-chip--ink">Paling banyak dipilih</span>
        ) : null}
      </div>
      <p className="plan-card__tagline">{plan.tagline}</p>
      <p className="plan-card__price">
        {rupiah(price)}
        <span>/{cycle === 'yearly' ? 'tahun' : 'bulan'}</span>
      </p>
      <p className="plan-card__sub">
        {cycle === 'yearly'
          ? `Setara ${rupiah(Math.round(price / 12))}/bulan, hemat 2 bulan`
          : 'Ditagih per bulan'}
      </p>
      <ul className="plan-card__features">
        {plan.features.map((f) => (
          <li key={f}>
            <CheckIcon size={16} />
            {f}
          </li>
        ))}
      </ul>
      <Button
        variant={featured ? 'primary' : 'outline'}
        size="lg"
        block
        onClick={onChoose}
        pending={pending}
        disabled={disabled && !pending}
      >
        {current ? 'Perpanjang' : `Pilih ${plan.name}`}
      </Button>
    </article>
  );
}

function PaymentRow({ payment }: { payment: Payment }) {
  return (
    <tr>
      <td>{shortDate(payment.paidAt ?? payment.createdAt)}</td>
      <td>
        {PLANS[payment.plan].name} · {payment.cycle === 'yearly' ? 'tahunan' : 'bulanan'}
      </td>
      <td>{rupiah(payment.amount)}</td>
      <td>
        <span className={cn('pay-chip', `pay-chip--${payment.status}`)}>
          {payment.status === 'paid' ? (
            <CheckIcon size={14} />
          ) : payment.status === 'pending' ? (
            <ClockIcon size={14} />
          ) : (
            <XIcon size={14} />
          )}
          {PAYMENT_LABEL[payment.status]}
        </span>
      </td>
      <td className="mono table__muted">{payment.orderId}</td>
    </tr>
  );
}

/**
 * Back from Midtrans with ?order=: ask the API every 3 seconds (it re-checks
 * Midtrans while the order is pending) for up to a minute.
 */
function OrderStatus({ orderId, onDismiss }: { orderId: string; onDismiss: () => void }) {
  const queryClient = useQueryClient();
  const started = useRef(Date.now());
  const [timedOut, setTimedOut] = useState(false);
  const order = useQuery({
    queryKey: qk.order(orderId),
    queryFn: () => api.billing.order(orderId),
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      if (status && status !== 'pending') return false;
      if (Date.now() - started.current > POLL_FOR_MS) return false;
      return POLL_MS;
    },
  });
  const status = order.data?.status;

  useEffect(() => {
    if (status === 'pending' || status === undefined) {
      const t = window.setTimeout(
        () => setTimedOut(true),
        Math.max(0, POLL_FOR_MS - (Date.now() - started.current)),
      );
      return () => window.clearTimeout(t);
    }
    if (status === 'paid') {
      void queryClient.invalidateQueries({ queryKey: qk.me });
      void queryClient.invalidateQueries({ queryKey: qk.stats });
    }
    void queryClient.invalidateQueries({ queryKey: qk.payments });
    return undefined;
  }, [status, queryClient]);

  if (order.error) {
    return (
      <Notice
        tone="error"
        title="Status pembayaran belum bisa dicek."
        action={
          <button type="button" className="link-strong" onClick={() => void order.refetch()}>
            Cek lagi
          </button>
        }
      />
    );
  }

  if (status === 'paid' && order.data) {
    return (
      <div className="order-status order-status--paid" role="status">
        <CheckCircleIcon size={24} />
        <div>
          <p className="order-status__title">Pembayaran berhasil</p>
          <p>
            Paket {PLANS[order.data.plan].name} (
            {order.data.cycle === 'yearly' ? 'tahunan' : 'bulanan'}) sudah aktif. Terima kasih!
          </p>
        </div>
        <Button variant="ghost" size="sm" onClick={onDismiss}>
          Tutup
        </Button>
      </div>
    );
  }
  if (status === 'failed' || status === 'expired') {
    return (
      <div className="order-status order-status--failed" role="alert">
        <AlertIcon size={24} />
        <div>
          <p className="order-status__title">
            {status === 'failed' ? 'Pembayaran gagal' : 'Waktu pembayaran habis'}
          </p>
          <p>Tidak ada biaya yang ditarik. Pilih paket lagi untuk mencoba.</p>
        </div>
        <Button variant="ghost" size="sm" onClick={onDismiss}>
          Tutup
        </Button>
      </div>
    );
  }
  return (
    <div className="order-status" role="status" aria-live="polite">
      {timedOut ? <ClockIcon size={24} /> : <Spinner size={22} />}
      <div>
        <p className="order-status__title">
          {timedOut ? 'Pembayaran belum terkonfirmasi' : 'Menunggu konfirmasi dari Midtrans…'}
        </p>
        <p>
          {timedOut
            ? 'Kalau kamu sudah bayar (misalnya lewat transfer VA), statusnya berubah otomatis begitu bank mengonfirmasi.'
            : 'Biasanya hanya beberapa detik. Halaman ini memperbarui sendiri.'}
        </p>
      </div>
      {timedOut ? (
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            started.current = Date.now();
            setTimedOut(false);
            void order.refetch();
          }}
        >
          Cek lagi
        </Button>
      ) : null}
    </div>
  );
}
