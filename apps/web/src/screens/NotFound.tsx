import { useTitle } from '@/lib/use-title';
import { ButtonLink } from '@/components/ui/Button';
import { KliseMark } from '@/components/icons';

export function NotFound() {
  useTitle('Halaman tidak ditemukan');
  return (
    <section className="not-found" aria-labelledby="nf-title">
      <KliseMark size={40} className="not-found__mark" />
      <h1 id="nf-title" className="page-title">
        Frame ini kosong.
      </h1>
      <p className="page-lede">Halaman yang kamu cari tidak ada. Mungkin alamatnya salah ketik.</p>
      <div className="not-found__actions">
        <ButtonLink to="/" variant="primary" shape="pill">
          Ke beranda
        </ButtonLink>
        <ButtonLink to="/contoh" variant="outline" shape="pill">
          Lihat contoh galeri
        </ButtonLink>
      </div>
    </section>
  );
}

export function StudioNotFound() {
  useTitle('Halaman tidak ditemukan');
  return (
    <section className="not-found" aria-labelledby="nf-title">
      <h1 id="nf-title" className="page-title">
        Halaman ini tidak ada.
      </h1>
      <p className="page-lede">Kembali ke dashboard untuk lanjut kerja.</p>
      <div className="not-found__actions">
        <ButtonLink to="/studio" variant="primary">
          Ke dashboard
        </ButtonLink>
      </div>
    </section>
  );
}
