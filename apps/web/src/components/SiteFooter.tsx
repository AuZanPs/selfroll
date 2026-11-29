import { Link } from 'react-router';
import { Wordmark } from './icons';

const COLUMNS: { title: string; links: { to: string; label: string }[] }[] = [
  {
    title: 'Product',
    links: [
      { to: '/#features', label: 'Features' },
      { to: '/#pricing', label: 'Pricing' },
      { to: '/example', label: 'Example gallery' },
      { to: '/#faq', label: 'FAQ' },
    ],
  },
  {
    title: 'Account',
    links: [
      { to: '/signup', label: 'Start free trial' },
      { to: '/login', label: 'Log in' },
      { to: '/forgot-password', label: 'Reset password' },
    ],
  },
  {
    title: 'Legal',
    links: [
      { to: '/terms', label: 'Terms of Service' },
      { to: '/privacy', label: 'Privacy Policy' },
      { to: '/refunds', label: 'Refund Policy' },
    ],
  },
];

/** The flat footer on Selfroll's own public pages. */
export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="site-footer__inner">
        <div className="site-footer__row">
          <div className="site-footer__about">
            <Link to="/" aria-label="Selfroll home" className="site-footer__brand">
              <Wordmark />
            </Link>
            <p className="site-footer__tagline">
              Soft file galleries for self photo studios. QR code at the counter, photos on the
              phone before the customer walks out.
            </p>
          </div>
          <nav aria-label="Footer" className="site-footer__cols">
            {COLUMNS.map((col) => (
              <div key={col.title} className="site-footer__col">
                <p className="site-footer__col-title">{col.title}</p>
                <ul>
                  {col.links.map(({ to, label }) => (
                    <li key={to}>
                      <Link to={to} className="site-footer__link">
                        {label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>
        <div className="site-footer__bottom">
          <p>&copy; {new Date().getFullYear()} Selfroll. All rights reserved.</p>
          <p>Prices in Indonesian rupiah. Payments processed by Midtrans.</p>
        </div>
      </div>
    </footer>
  );
}
