import { isRouteErrorResponse, Link, useRouteError } from 'react-router';
import { button } from './ui/variants';

/**
 * The last line of defence. A failed chunk load (usually a new deploy while
 * the tab was open) is fixed by a reload, so that is the first offer.
 */
export function RouteError() {
  const error = useRouteError();
  const missing = isRouteErrorResponse(error) && error.status === 404;
  return (
    <div className="page-error" role="alert">
      <p className="page-error__title">
        {missing ? 'Halaman tidak ditemukan.' : 'Ada yang tidak beres.'}
      </p>
      <p className="page-error__text">
        {missing
          ? 'Alamatnya mungkin salah ketik atau sudah tidak dipakai.'
          : 'Coba muat ulang halaman. Kalau masih terjadi, tunggu sebentar lalu coba lagi.'}
      </p>
      <div className="page-error__actions">
        <button
          type="button"
          className={button({ variant: 'primary' })}
          onClick={() => window.location.reload()}
        >
          Muat ulang
        </button>
        <Link to="/" className={button({ variant: 'ghost' })}>
          Ke beranda
        </Link>
      </div>
    </div>
  );
}
