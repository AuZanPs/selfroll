import { twMerge } from 'tailwind-merge';

/** Join class names, letting a later Tailwind utility win over an earlier one. */
export function cn(...parts: (string | false | null | undefined)[]): string {
  return twMerge(parts.filter(Boolean).join(' '));
}
