/**
 * Light and dark mode. The saved choice lives in localStorage; with none
 * saved, the system decides (and keeps deciding as it changes). The mode is
 * one attribute on <html>, `data-mode`, which styles/tokens.css reads.
 * public/theme-init.js paints it before the bundle loads.
 */
import { useSyncExternalStore } from 'react';

export type Mode = 'light' | 'dark';
const KEY = 'selfroll-mode';

function saved(): Mode | null {
  try {
    const value = localStorage.getItem(KEY);
    return value === 'light' || value === 'dark' ? value : null;
  } catch {
    return null;
  }
}

const media = window.matchMedia('(prefers-color-scheme: dark)');
const system = (): Mode => (media.matches ? 'dark' : 'light');

let mode: Mode = saved() ?? system();
const listeners = new Set<() => void>();

function paint(next: Mode) {
  const root = document.documentElement;
  root.setAttribute('data-mode', next);
  const canvas = getComputedStyle(root).getPropertyValue('--bg').trim();
  if (canvas) {
    for (const meta of document.querySelectorAll('meta[name="theme-color"]')) {
      meta.setAttribute('content', canvas);
    }
  }
}

export function initTheme() {
  paint(mode);
  media.addEventListener('change', () => {
    if (saved()) return;
    mode = system();
    paint(mode);
    listeners.forEach((l) => l());
  });
}

export function setMode(next: Mode) {
  mode = next;
  try {
    localStorage.setItem(KEY, next);
  } catch {
    /* storage blocked: the switch still applies to this visit */
  }
  paint(next);
  listeners.forEach((l) => l());
}

export function useMode(): Mode {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => mode,
  );
}
