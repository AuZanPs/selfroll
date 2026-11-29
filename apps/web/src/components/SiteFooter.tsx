import { Link } from 'react-router';
import { Wordmark } from './icons';

const LINKS = [
  { to: '/#fitur', label: 'Fitur' },
  { to: '/#harga', label: 'Harga' },
  { to: '/#faq', label: 'FAQ' },
  { to: '/contoh', label: 'Contoh galeri' },
  { to: '/masuk', label: 'Masuk' },
  { to: '/daftar', label: 'Daftar' },
];

/** The flat footer on Klise's own public pages. */
export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="site-footer__inner">
        <div className="site-footer__row">
          <Link to="/" aria-label="Klise, ke beranda" className="site-footer__brand">
            <Wordmark />
          </Link>
          <nav aria-label="Tautan bawah" className="site-footer__nav">
            {LINKS.map(({ to, label }) => (
              <Link key={to} to={to} className="site-footer__link">
                {label}
              </Link>
            ))}
          </nav>
        </div>
        <div className="site-footer__bottom">
          <p>&copy; {new Date().getFullYear()} Klise. Galeri soft file untuk studio self photo.</p>
          <p>Pembayaran langganan diproses oleh Midtrans.</p>
        </div>
      </div>
    </footer>
  );
}
