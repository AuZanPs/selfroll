/** Selfroll's loading mark: eight spokes turning. Still under reduced motion. */
export function Spinner({ size = 18, label }: { size?: number; label?: string }) {
  return (
    <svg
      className="spin"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <path
        d="M12 2V6M16.2 7.8L19.1 4.9M18 12H22M16.2 16.2L19.1 19.1M12 18V22M4.9 19.1L7.8 16.2M2 12H6M4.9 4.9L7.8 7.8"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** A full-area loading state for a route that is waiting on its first data. */
export function PageLoading({ label = 'Loading' }: { label?: string }) {
  return (
    <div className="page-loading" role="status">
      <Spinner size={28} />
      <span className="sr-only">{label}</span>
    </div>
  );
}
