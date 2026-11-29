import type { CSSProperties, ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { AlertIcon, InfoIcon } from '../icons';

export function Skeleton({ className, style }: { className?: string; style?: CSSProperties }) {
  return <div className={cn('skeleton', className)} style={style} aria-hidden="true" />;
}

/** A 6px pill track with an ink fill and an accessible value. */
export function Meter({
  value,
  max,
  label,
  tone = 'ink',
  className,
}: {
  value: number;
  max: number;
  label: string;
  tone?: 'ink' | 'warn';
  className?: string;
}) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <div
      className={cn('meter', tone === 'warn' && 'meter--warn', className)}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
    >
      <span className="meter__fill" style={{ width: `${pct}%` }} />
    </div>
  );
}

/** An inline notice. Tone is carried by an icon and words, not colour alone. */
export function Notice({
  tone = 'info',
  title,
  children,
  action,
  className,
}: {
  tone?: 'info' | 'error' | 'warn';
  title?: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn('notice', `notice--${tone}`, className)}
      role={tone === 'error' ? 'alert' : undefined}
    >
      <span className="notice__icon" aria-hidden="true">
        {tone === 'info' ? <InfoIcon size={20} /> : <AlertIcon size={20} />}
      </span>
      <div className="notice__body">
        {title ? <p className="notice__title">{title}</p> : null}
        {children ? <div className="notice__text">{children}</div> : null}
      </div>
      {action ? <div className="notice__action">{action}</div> : null}
    </div>
  );
}

/** One sentence and one next action. */
export function EmptyState({
  icon,
  title,
  children,
  action,
}: {
  icon?: ReactNode;
  title: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="empty">
      {icon ? (
        <span className="empty__icon" aria-hidden="true">
          {icon}
        </span>
      ) : null}
      <p className="empty__title">{title}</p>
      {children ? <p className="empty__text">{children}</p> : null}
      {action ? <div className="empty__action">{action}</div> : null}
    </div>
  );
}
