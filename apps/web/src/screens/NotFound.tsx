import { useTitle } from '@/lib/use-title';
import { ButtonLink } from '@/components/ui/Button';

/** Three frames of a contact sheet, the middle one never developed. */
function EmptyStrip() {
  return (
    <div className="nf-strip" aria-hidden="true">
      <span className="frame frame--2" />
      <span className="nf-strip__empty">404</span>
      <span className="frame frame--5" />
    </div>
  );
}

export function NotFound() {
  useTitle('Page not found');
  return (
    <section className="not-found" aria-labelledby="nf-title">
      <EmptyStrip />
      <h1 id="nf-title" className="display not-found__title">
        This frame came out blank.
      </h1>
      <p className="page-lede">
        The page you are looking for does not exist. The address may have a typo, or the page has
        moved.
      </p>
      <div className="not-found__actions">
        <ButtonLink to="/" variant="primary" shape="pill" size="lg">
          Back to home
        </ButtonLink>
        <ButtonLink to="/example" variant="outline" shape="pill" size="lg">
          See an example gallery
        </ButtonLink>
      </div>
    </section>
  );
}

export function StudioNotFound() {
  useTitle('Page not found');
  return (
    <section className="not-found not-found--studio" aria-labelledby="nf-title">
      <EmptyStrip />
      <h1 id="nf-title" className="page-title">
        This page does not exist.
      </h1>
      <p className="page-lede">Head back to your dashboard to pick up where you left off.</p>
      <div className="not-found__actions">
        <ButtonLink to="/studio" variant="primary">
          Go to dashboard
        </ButtonLink>
        <ButtonLink to="/studio/sessions" variant="outline">
          All sessions
        </ButtonLink>
      </div>
    </section>
  );
}
