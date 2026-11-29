import type { SessionStatus } from '@selfroll/shared';
import { cn } from '@/lib/cn';
import { CalendarIcon, CameraIcon, CheckCircleIcon, ClockIcon, XIcon, type Icon } from './icons';

export const STATUS_META: Record<SessionStatus, { label: string; Icon: Icon; tone: string }> = {
  booked: { label: 'Booked', Icon: CalendarIcon, tone: 'booked' },
  shooting: { label: 'In session', Icon: CameraIcon, tone: 'shooting' },
  delivered: { label: 'Delivered', Icon: CheckCircleIcon, tone: 'live' },
  expired: { label: 'Expired', Icon: ClockIcon, tone: 'muted' },
  cancelled: { label: 'Cancelled', Icon: XIcon, tone: 'muted' },
};

/** Status always shows as an icon and a word; the green is only a third cue. */
export function StatusChip({ status, className }: { status: SessionStatus; className?: string }) {
  const { label, Icon, tone } = STATUS_META[status];
  return (
    <span className={cn('status-chip', `status-chip--${tone}`, className)}>
      <Icon size={14} strokeWidth={2} />
      {label}
    </span>
  );
}
