import { useRef, type KeyboardEvent, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

export type SegmentOption<T extends string> = { value: T; label: ReactNode; badge?: ReactNode };

/**
 * A segmented control: a control-fill track with the chosen option as a
 * canvas pill. Arrow keys move the choice, as in a radio group.
 */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
  className,
  size = 'md',
}: {
  value: T;
  onChange: (value: T) => void;
  options: SegmentOption<T>[];
  label: string;
  className?: string;
  size?: 'md' | 'lg';
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const index = Math.max(
    0,
    options.findIndex((o) => o.value === value),
  );

  function onKeyDown(event: KeyboardEvent) {
    let next = -1;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown')
      next = (index + 1) % options.length;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowUp')
      next = (index - 1 + options.length) % options.length;
    if (event.key === 'Home') next = 0;
    if (event.key === 'End') next = options.length - 1;
    const option = options[next];
    if (next < 0 || !option) return;
    event.preventDefault();
    onChange(option.value);
    refs.current[next]?.focus();
  }

  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn('segmented', size === 'lg' && 'segmented--lg', className)}
      onKeyDown={onKeyDown}
    >
      {options.map((option, i) => {
        const selected = i === index;
        return (
          <button
            key={option.value}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={selected ? 0 : -1}
            className="segmented__item"
            onClick={() => onChange(option.value)}
          >
            <span>{option.label}</span>
            {option.badge != null ? <span className="segmented__badge">{option.badge}</span> : null}
          </button>
        );
      })}
    </div>
  );
}
