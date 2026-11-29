import { useEffect, useRef, useSyncExternalStore } from 'react';

type ToastItem = { id: number; text: string };

let items: ToastItem[] = [];
let nextId = 1;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/** A short confirmation at the foot of the screen ("Link disalin"). */
export function toast(text: string, ms = 2600) {
  const id = nextId++;
  items = [...items.slice(-2), { id, text }];
  emit();
  window.setTimeout(() => {
    items = items.filter((t) => t.id !== id);
    emit();
  }, ms);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * The toast region. It is a manual popover where the browser supports one,
 * so a toast raised from inside a modal (the photo viewer) shows above it.
 */
export function Toaster() {
  const ref = useRef<HTMLDivElement>(null);
  const list = useSyncExternalStore(
    subscribe,
    () => items,
    () => items,
  );

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof el.showPopover !== 'function') return;
    try {
      if (el.matches(':popover-open')) el.hidePopover();
      if (list.length > 0) el.showPopover();
    } catch {
      /* popover state raced a removal; the next toast fixes it */
    }
  }, [list]);

  // The live region stays in the page at all times so screen readers hear
  // each toast; the popover is only the picture of it.
  return (
    <>
      <div className="sr-only" role="status" aria-live="polite">
        {list[list.length - 1]?.text ?? ''}
      </div>
      <div ref={ref} className="toaster" aria-hidden="true" popover="manual">
        {list.map((t) => (
          <div key={t.id} className="toast">
            {t.text}
          </div>
        ))}
      </div>
    </>
  );
}
