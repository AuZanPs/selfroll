import type * as React from 'react';
import type { VariantProps } from 'tailwind-variants';
import { Link, type LinkProps } from 'react-router';
import { Spinner } from '../Spinner';
import { button } from './variants';

type Variants = VariantProps<typeof button>;

export type ButtonProps = React.ComponentPropsWithRef<'button'> &
  Variants & {
    /** Work in flight: disabled, keeps its fill, shows the spinner. */
    pending?: boolean;
  };

export function Button({
  variant,
  size,
  shape,
  block,
  pending = false,
  disabled,
  className,
  children,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={button({ variant, size, shape, block, class: className })}
      disabled={disabled || pending}
      aria-busy={pending || undefined}
      data-pending={pending || undefined}
      {...rest}
    >
      {pending ? <Spinner size={16} /> : null}
      {children}
    </button>
  );
}

export type ButtonLinkProps = LinkProps & Variants;

/** A router link drawn as a button. */
export function ButtonLink({ variant, size, shape, block, className, ...rest }: ButtonLinkProps) {
  return (
    <Link
      className={button({ variant, size, shape, block, class: className as string | undefined })}
      {...rest}
    />
  );
}
