import { useEffect, useId, useRef, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { XIcon } from '../icons';

/**
 * A modal on the native <dialog>: the browser handles the top layer, Escape,
 * and keeping focus inside while the page behind is inert. Content mounts
 * only while open, so a form inside starts fresh every time.
 */
export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  className,
  variant = 'center',
  closeLabel = 'Close',
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  className?: string;
  variant?: 'center' | 'drawer';
  closeLabel?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className={cn('dialog', variant === 'drawer' && 'dialog--drawer', className)}
      aria-labelledby={titleId}
      aria-describedby={description ? descId : undefined}
      onClose={() => onOpenChange(false)}
      onClick={(event) => {
        // A click that lands on the <dialog> itself is on the backdrop.
        if (event.target === event.currentTarget) onOpenChange(false);
      }}
    >
      {open ? (
        <div className="dialog__panel">
          <div className="dialog__head">
            <h2 id={titleId} className="dialog__title">
              {title}
            </h2>
            {description ? (
              <p id={descId} className="dialog__desc">
                {description}
              </p>
            ) : null}
            <button
              type="button"
              className="icon-button dialog__close"
              aria-label={closeLabel}
              onClick={() => onOpenChange(false)}
            >
              <XIcon size={20} aria-hidden="true" />
            </button>
          </div>
          {children ? <div className="dialog__body">{children}</div> : null}
          {footer ? <div className="dialog__footer">{footer}</div> : null}
        </div>
      ) : null}
    </dialog>
  );
}
