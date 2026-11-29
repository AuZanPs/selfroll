import { useEffect, useState, type ReactNode } from 'react';
import { SLUG_PATTERN } from '@selfroll/shared';
import { api } from '@/lib/api';
import { useDebounced } from '@/lib/use-debounced';
import { CheckIcon, XIcon } from './icons';
import { Spinner } from './Spinner';

export type SlugState =
  'idle' | 'checking' | 'available' | 'taken' | 'reserved' | 'invalid' | 'error';

/** Live availability of a booking address, debounced and cancellable. */
export function useSlugCheck(slug: string, current?: string): SlugState {
  const debounced = useDebounced(slug, 350);
  const [state, setState] = useState<SlugState>('idle');
  useEffect(() => {
    if (!debounced || debounced === current) {
      setState('idle');
      return;
    }
    if (!SLUG_PATTERN.test(debounced)) {
      setState('invalid');
      return;
    }
    const controller = new AbortController();
    setState('checking');
    api.studio
      .slugAvailable(debounced, controller.signal)
      .then((r) =>
        setState(
          r.available
            ? 'available'
            : r.reason === 'slug_reserved'
              ? 'reserved'
              : r.reason
                ? 'invalid'
                : 'taken',
        ),
      )
      .catch((error: unknown) => {
        if (!(error instanceof DOMException && error.name === 'AbortError')) setState('error');
      });
    return () => controller.abort();
  }, [debounced, current]);
  // While the debounce is still waiting, the last answer is about another slug.
  return slug !== debounced && slug !== current && slug ? 'checking' : state;
}

export function SlugStatus({ state }: { state: SlugState }) {
  if (state === 'idle') return null;
  const map: Record<Exclude<SlugState, 'idle'>, { text: string; icon: ReactNode; tone: string }> = {
    checking: { text: 'Checking…', icon: <Spinner size={14} />, tone: 'muted' },
    available: { text: 'Available', icon: <CheckIcon size={16} />, tone: 'ok' },
    taken: { text: 'Taken by another studio', icon: <XIcon size={16} />, tone: 'error' },
    reserved: { text: 'This address is reserved', icon: <XIcon size={16} />, tone: 'error' },
    invalid: {
      text: '3–40 lowercase letters, numbers or hyphens',
      icon: <XIcon size={16} />,
      tone: 'error',
    },
    error: { text: 'Could not check right now', icon: null, tone: 'muted' },
  };
  const item = map[state];
  return (
    <span className={`slug-status slug-status--${item.tone}`} aria-live="polite">
      {item.icon}
      {item.text}
    </span>
  );
}
