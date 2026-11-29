import { useEffect } from 'react';

/** `Sesi · Klise`. Pass null to keep the shell's default title. */
export function useTitle(title: string | null | undefined, suffix = 'Klise') {
  useEffect(() => {
    if (!title) return;
    document.title = suffix ? `${title} · ${suffix}` : title;
  }, [title, suffix]);
}
