import { useId, type ReactNode } from 'react';

/** An on/off switch with a clickable label and an announced state. */
export function Switch({
  checked,
  onCheckedChange,
  label,
  description,
  disabled,
  id: givenId,
  ariaLabel,
}: {
  checked: boolean;
  onCheckedChange: (next: boolean) => void;
  label?: ReactNode;
  description?: ReactNode;
  disabled?: boolean;
  id?: string;
  /** Name for a switch drawn without a visible label. */
  ariaLabel?: string;
}) {
  const autoId = useId();
  const id = givenId ?? autoId;
  const button = (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label ? undefined : ariaLabel}
      aria-describedby={description ? `${id}-desc` : undefined}
      disabled={disabled}
      className="switch"
      data-checked={checked || undefined}
      onClick={() => onCheckedChange(!checked)}
    >
      <span className="switch__thumb" aria-hidden="true" />
    </button>
  );
  if (!label) return button;
  return (
    <div className="switch-row">
      <div className="switch-row__text">
        <label htmlFor={id} className="switch-row__label">
          {label}
        </label>
        {description ? (
          <p id={`${id}-desc`} className="switch-row__desc">
            {description}
          </p>
        ) : null}
      </div>
      {button}
    </div>
  );
}
