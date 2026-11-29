import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { setMode, useMode } from '@/lib/theme';
import { MoonIcon, SunIcon } from './icons';

/** Light/dark switch. Remembered in this browser; the system decides until then. */
export function ThemeToggle({ className = '' }: { className?: string }) {
  const mode = useMode();
  const reduce = useReducedMotion();
  const dark = mode === 'dark';
  return (
    <button
      type="button"
      className={`icon-button theme-toggle ${className}`}
      aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      onClick={() => setMode(dark ? 'light' : 'dark')}
    >
      <AnimatePresence initial={false} mode="wait">
        <motion.span
          key={mode}
          className="theme-toggle__icon"
          initial={reduce ? false : { opacity: 0, rotate: -45, scale: 0.8 }}
          animate={{ opacity: 1, rotate: 0, scale: 1 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, rotate: 45, scale: 0.8 }}
          transition={{ duration: reduce ? 0 : 0.18 }}
        >
          {dark ? <SunIcon size={20} /> : <MoonIcon size={20} />}
        </motion.span>
      </AnimatePresence>
    </button>
  );
}
