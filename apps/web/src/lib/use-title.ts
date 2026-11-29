import { useEffect } from 'react';

/** `Sessions · Selfroll`. Pass null to keep the shell's default title. */
export function useTitle(title: string | null | undefined, suffix = 'Selfroll') {
  useEffect(() => {
    if (!title) return;
    document.title = suffix ? `${title} · ${suffix}` : title;
  }, [title, suffix]);
}
