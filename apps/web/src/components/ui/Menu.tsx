import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { cn } from '@/lib/cn';

export type MenuItem =
  | {
      kind?: 'item';
      label: string;
      icon?: ReactNode;
      onSelect?: () => void;
      to?: string;
      danger?: boolean;
    }
  | { kind: 'separator' }
  | { kind: 'label'; label: ReactNode };

/**
 * A small floating menu under a trigger. Arrow keys move between items,
 * Escape closes and returns focus to the trigger, a click outside closes.
 */
export function Menu({
  trigger,
  items,
  label,
  align = 'end',
  className,
}: {
  trigger: (props: {
    'aria-haspopup': 'menu';
    'aria-expanded': boolean;
    'aria-controls': string;
    onClick: () => void;
    ref: (el: HTMLButtonElement | null) => void;
  }) => ReactNode;
  items: MenuItem[];
  label: string;
  align?: 'start' | 'end';
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const navigate = useNavigate();

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    window.addEventListener('pointerdown', onPointer);
    const first = itemRefs.current.find(Boolean);
    first?.focus();
    return () => window.removeEventListener('pointerdown', onPointer);
  }, [open]);

  function close(returnFocus = true) {
    setOpen(false);
    if (returnFocus) triggerRef.current?.focus();
  }

  function onKeyDown(event: KeyboardEvent) {
    const list = itemRefs.current.filter((el): el is HTMLButtonElement => Boolean(el));
    const at = list.indexOf(document.activeElement as HTMLButtonElement);
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      list[(at + 1) % list.length]?.focus();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      list[(at - 1 + list.length) % list.length]?.focus();
    } else if (event.key === 'Home') {
      event.preventDefault();
      list[0]?.focus();
    } else if (event.key === 'End') {
      event.preventDefault();
      list[list.length - 1]?.focus();
    } else if (event.key === 'Tab') {
      setOpen(false);
    }
  }

  let index = 0;
  return (
    <div ref={rootRef} className={cn('menu-root', className)}>
      {trigger({
        'aria-haspopup': 'menu',
        'aria-expanded': open,
        'aria-controls': id,
        onClick: () => setOpen((v) => !v),
        ref: (el) => {
          triggerRef.current = el;
        },
      })}
      {open ? (
        <div
          id={id}
          role="menu"
          aria-label={label}
          className={cn('menu', align === 'end' ? 'menu--end' : 'menu--start')}
          onKeyDown={onKeyDown}
        >
          {items.map((item, i) => {
            if (item.kind === 'separator')
              return <div key={i} role="separator" className="menu__sep" />;
            if (item.kind === 'label')
              return (
                <div key={i} className="menu__label">
                  {item.label}
                </div>
              );
            const at = index++;
            return (
              <button
                key={i}
                ref={(el) => {
                  itemRefs.current[at] = el;
                }}
                type="button"
                role="menuitem"
                tabIndex={-1}
                className={cn('menu__item', item.danger && 'menu__item--danger')}
                onClick={() => {
                  close(false);
                  if (item.to) navigate(item.to);
                  item.onSelect?.();
                }}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
