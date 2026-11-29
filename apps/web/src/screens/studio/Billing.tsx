import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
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
} from '@selfroll/shared';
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
  paid: 'Paid',
  pending: 'Pending',
  failed: 'Failed',
  expired: 'Expired',
};

const isSandbox =
  import.meta.env.DEV || ['localhost', '127.0.0.1'].includes(window.location.hostname);

export function Billing() {
  useTitle('Billing');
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
      <PageHead title="Billing" description="Your Selfroll plan, renewals and payment history." />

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
          <p className="current-plan__label">Current plan</p>
          <h2 id="current-plan-title" className="current-plan__name">
            {plan.name}
          </h2>
          <p className="current-plan__status">
            {plan.kind === 'expired' ? <AlertIcon size={18} /> : <ClockIcon size={18} />}
            {plan.kind === 'trial'
              ? `${plan.daysLeft} trial days left, until ${shortDate(plan.expiresAt)}`
              : plan.kind === 'active'
                ? `Active until ${shortDate(plan.expiresAt)}`
                : `Ended ${shortDate(plan.expiresAt)}. Choose a plan to continue.`}
          </p>
        </div>
        <dl className="current-plan__facts">
          <div>
            <dt>Storage</dt>
            <dd>{PLANS[studio.plan].storageGb} GB</dd>
          </div>
          <div>
            <dt>Galleries online</dt>
            <dd>up to {PLANS[studio.plan].maxRetentionDays} days</dd>
          </div>
          <div>
            <dt>Sessions a month</dt>
            <dd>{PLANS[studio.plan].monthlySessions?.toLocaleString('en-US') ?? 'Unlimited'}</dd>
          </div>
        </dl>
      </section>

      <div className="section-head section-head--spaced">
        <h2 className="section-title">
          {plan.kind === 'active' ? 'Renew or change plan' : 'Choose a plan'}
        </h2>
        <Segmented
          label="Billing period"
          value={cycle}
          onChange={setCycle}
          options={[
            { value: 'monthly', label: 'Monthly' },
            { value: 'yearly', label: 'Yearly', badge: '2 months free' },
          ]}
        />
      </div>

      {isSandbox ? (
        <Notice tone="info" title="Midtrans test mode (sandbox)">
          Payments in development use the Midtrans sandbox. Use a test payment method; no real money
          is charged.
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
          title={errorText(checkout.error, 'The payment page could not open. Please try again.')}
        />
      ) : null}
      <p className="billing-note">
        Pay through Midtrans with QRIS, GoPay, bank virtual account or card. Your plan is active as
        soon as the payment is confirmed. Nothing renews automatically; you renew when your plan is
        close to ending. See the <Link to="/refunds">refund policy</Link>.
      </p>

      <section className="payments" aria-labelledby="payments-title">
        <h2 id="payments-title" className="section-title">
          Payment history
        </h2>
        {payments.isPending ? (
          <Skeleton style={{ height: 120 }} />
        ) : payments.error ? (
          <Notice
            tone="error"
            title="Payment history could not load."
            action={
              <button type="button" className="link-strong" onClick={() => void payments.refetch()}>
                Try again
              </button>
            }
          />
        ) : payments.data.payments.length === 0 ? (
          <EmptyState icon={<CardIcon size={28} />} title="No payments yet">
            Payments you make through Midtrans will show up here.
          </EmptyState>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">Date</th>
                  <th scope="col">Plan</th>
                  <th scope="col">Amount</th>
                  <th scope="col">Status</th>
                  <th scope="col">Order number</th>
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
          <span className="plain-chip">Your plan</span>
        ) : featured ? (
          <span className="plan-card__badge">Most popular</span>
        ) : null}
      </div>
      <p className="plan-card__tagline">{plan.tagline}</p>
      <p className="plan-card__price">
        {rupiah(price)}
        <span>/{cycle === 'yearly' ? 'year' : 'month'}</span>
      </p>
      <p className="plan-card__sub">
        {cycle === 'yearly'
          ? `Works out to ${rupiah(Math.round(price / 12))} a month, 2 months free`
          : 'Billed monthly'}
      </p>
      <Button
        variant={featured ? 'primary' : 'outline'}
        size="lg"
        block
        onClick={onChoose}
        pending={pending}
        disabled={disabled && !pending}
      >
        {current ? 'Renew' : `Choose ${plan.name}`}
      </Button>
      <ul className="plan-card__features">
        {plan.features.map((f) => (
          <li key={f}>
            <CheckIcon size={16} />
            {f}
          </li>
        ))}
      </ul>
    </article>
  );
}

function PaymentRow({ payment }: { payment: Payment }) {
  return (
    <tr>
      <td>{shortDate(payment.paidAt ?? payment.createdAt)}</td>
      <td>
        {PLANS[payment.plan].name} · {payment.cycle === 'yearly' ? 'yearly' : 'monthly'}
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
        title="We could not check the payment status."
        action={
          <button type="button" className="link-strong" onClick={() => void order.refetch()}>
            Check again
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
          <p className="order-status__title">Payment received</p>
          <p>
            Your {PLANS[order.data.plan].name} plan (
            {order.data.cycle === 'yearly' ? 'yearly' : 'monthly'}) is now active. Thank you!
          </p>
        </div>
        <Button variant="ghost" size="sm" onClick={onDismiss}>
          Close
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
            {status === 'failed' ? 'Payment failed' : 'Payment timed out'}
          </p>
          <p>Nothing was charged. Choose a plan again to retry.</p>
        </div>
        <Button variant="ghost" size="sm" onClick={onDismiss}>
          Close
        </Button>
      </div>
    );
  }
  return (
    <div className="order-status" role="status" aria-live="polite">
      {timedOut ? <ClockIcon size={24} /> : <Spinner size={22} />}
      <div>
        <p className="order-status__title">
          {timedOut ? 'Payment not confirmed yet' : 'Waiting for confirmation from Midtrans…'}
        </p>
        <p>
          {timedOut
            ? 'If you already paid (for example by virtual account transfer), the status updates by itself once the bank confirms.'
            : 'Usually just a few seconds. This page updates itself.'}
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
          Check again
        </Button>
      ) : null}
    </div>
  );
}
