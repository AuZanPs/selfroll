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
      <p className="page-error__title">{missing ? 'Page not found.' : 'Something went wrong.'}</p>
      <p className="page-error__text">
        {missing
          ? 'The address may have a typo, or the page has moved.'
          : 'Reload the page. If it keeps happening, wait a minute and try again.'}
      </p>
      <div className="page-error__actions">
        <button
          type="button"
          className={button({ variant: 'primary' })}
          onClick={() => window.location.reload()}
        >
          Reload
        </button>
        <Link to="/" className={button({ variant: 'ghost' })}>
          Go home
        </Link>
      </div>
    </div>
  );
}
