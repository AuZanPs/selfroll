import { tv } from 'tailwind-variants';

/* Buttons, from the Starwind kit: 44px by default, 600 14px, a
   hairline inside quiet fills, settling to 0.97 on press. App buttons keep
   8px corners; public pages pass `shape: 'pill'`. Hover only fires on a fine
   pointer (the `hover` variant in styles/kit.css). */
export const button = tv({
  base: [
    'relative inline-flex items-center justify-center gap-2 rounded-[var(--radius-button)] font-semibold whitespace-nowrap select-none cursor-pointer',
    '[&_svg]:pointer-events-none [&_svg]:shrink-0',
    'transition-[background-color,color,box-shadow,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97]',
    'outline-none focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)]',
    'disabled:cursor-not-allowed disabled:active:scale-100 aria-disabled:cursor-not-allowed',
    'data-pending:cursor-progress',
  ],
  variants: {
    variant: {
      primary:
        'bg-primary text-primary-foreground hover:bg-[var(--accent-strong)] active:bg-[var(--accent-pressed)] disabled:bg-[var(--input)] disabled:text-[var(--fg-muted)] disabled:shadow-[inset_0_0_0_1px_var(--line)]',
      secondary:
        'bg-secondary text-foreground shadow-[inset_0_0_0_1px_var(--line)] hover:bg-accent active:bg-accent disabled:text-[var(--fg-muted)]',
      outline:
        'bg-transparent text-foreground shadow-[inset_0_0_0_1px_var(--line-strong)] hover:bg-secondary active:bg-accent disabled:text-[var(--fg-muted)] disabled:shadow-[inset_0_0_0_1px_var(--line)]',
      ghost:
        'bg-transparent text-foreground hover:bg-secondary active:bg-accent disabled:text-[var(--fg-muted)]',
      quiet:
        'bg-transparent text-muted-foreground hover:bg-secondary hover:text-foreground active:bg-accent',
      danger:
        'bg-error text-[var(--bg)] hover:bg-[color-mix(in_oklch,var(--error)_86%,var(--fg))] active:bg-[color-mix(in_oklch,var(--error)_80%,var(--fg))] disabled:bg-[var(--input)] disabled:text-[var(--fg-muted)]',
      'danger-ghost':
        'bg-transparent text-error hover:bg-[var(--error-soft)] active:bg-[var(--error-soft)]',
      cobalt:
        'bg-[var(--cobalt)] text-[var(--on-cobalt)] hover:bg-[var(--cobalt-strong)] active:bg-[var(--cobalt-pressed)] focus-visible:outline-[var(--cobalt)]',
    },
    size: {
      sm: "h-9 px-3 text-[13px] [&_svg:not([class*=size-])]:size-4 after:absolute after:inset-x-0 after:-inset-y-[4px] after:content-['']",
      md: 'h-11 px-4 text-sm [&_svg:not([class*=size-])]:size-[18px]',
      lg: 'h-12 px-5 text-[15px] [&_svg:not([class*=size-])]:size-5',
      xl: 'h-[52px] px-7 text-base [&_svg:not([class*=size-])]:size-5',
      'icon-sm':
        "size-9 [&_svg:not([class*=size-])]:size-[18px] after:absolute after:-inset-[4px] after:content-['']",
      icon: 'size-11 [&_svg:not([class*=size-])]:size-5',
    },
    shape: {
      default: '',
      pill: 'rounded-full',
    },
    block: {
      true: 'w-full',
    },
  },
  defaultVariants: {
    variant: 'secondary',
    size: 'md',
    shape: 'default',
  },
});
