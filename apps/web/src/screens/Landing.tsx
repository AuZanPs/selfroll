import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { motion, useReducedMotion } from 'motion/react';
import { PAID_PLANS, PLANS, planPrice, rupiah, TRIAL_DAYS, type BillingCycle } from '@klise/shared';
import { cn } from '@/lib/cn';
import { useTitle } from '@/lib/use-title';
import {
  ArrowRightIcon,
  CalendarIcon,
  ChartIcon,
  CheckIcon,
  ClockIcon,
  DownloadIcon,
  LockIcon,
  QrIcon,
  StorageIcon,
  UploadIcon,
  WhatsappIcon,
  type Icon,
} from '@/components/icons';
import { QrCode } from '@/components/QrCode';
import { Segmented } from '@/components/ui/Segmented';
import { button } from '@/components/ui/variants';

const FEATURES: { Icon: Icon; title: string; text: string }[] = [
  {
    Icon: QrIcon,
    title: 'QR per sesi',
    text: 'Setiap sesi punya galeri dan QR sendiri. Pelanggan scan di kasir, foto langsung terbuka di HP.',
  },
  {
    Icon: WhatsappIcon,
    title: 'Kirim via WhatsApp',
    text: 'Link galeri dengan pesan yang sudah rapi, tinggal tekan kirim ke nomor pelanggan.',
  },
  {
    Icon: DownloadIcon,
    title: 'Unduh semua sekali klik',
    text: 'Semua foto asli dalam satu ZIP, atau satu per satu langsung ke galeri HP.',
  },
  {
    Icon: LockIcon,
    title: 'PIN opsional',
    text: 'Untuk sesi yang lebih privat, kunci galeri dengan PIN 4–6 angka.',
  },
  {
    Icon: CalendarIcon,
    title: 'Halaman booking dengan slot',
    text: 'Pelanggan pilih paket, tanggal dan jam yang masih kosong. Tidak ada lagi bentrok jadwal di chat.',
  },
  {
    Icon: ChartIcon,
    title: 'Statistik studio',
    text: 'Sesi per hari, galeri yang dibuka, foto yang diunduh, dan sisa penyimpanan dalam satu layar.',
  },
  {
    Icon: StorageIcon,
    title: 'Hapus otomatis sesuai masa simpan',
    text: 'Galeri lewat masa simpannya terhapus sendiri. Penyimpanan tetap lega tanpa beres-beres manual.',
  },
];

const FAQ: { q: string; a: string }[] = [
  {
    q: 'Berapa banyak foto yang bisa disimpan?',
    a: 'Tergantung paket: 30 GB untuk Starter, 120 GB untuk Studio, 400 GB untuk Cabang. Satu sesi self photo biasanya 300 MB sampai 1 GB, dan ruang terpakai kembali lega setiap ada galeri yang lewat masa simpannya.',
  },
  {
    q: 'Berapa lama file disimpan untuk pelanggan?',
    a: 'Kamu yang atur di Pengaturan, dari 7 hari sampai batas paket (30 hari untuk Starter, 90 hari untuk Studio, 180 hari untuk Cabang). Tanggal kedaluwarsanya selalu tertulis di galeri pelanggan.',
  },
  {
    q: 'Apakah pelanggan perlu instal aplikasi?',
    a: 'Tidak. Galeri terbuka di browser HP setelah scan QR atau ketuk link dari WhatsApp. Tidak perlu daftar akun juga.',
  },
  {
    q: 'Bagaimana dengan foto HEIC dari iPhone?',
    a: 'Bisa diunggah. Klise membuat pratinjau di browser laptop studio; kalau browser belum bisa membaca HEIC yang besar, kamu akan diminta mengubahnya ke JPEG dulu. Kamera studio umumnya sudah JPEG, jadi ini jarang terjadi.',
  },
  {
    q: 'Bayar langganan pakai apa?',
    a: 'Lewat Midtrans: QRIS, GoPay, virtual account bank dan kartu kredit/debit. Bisa bulanan, atau tahunan dengan harga 10 bulan.',
  },
  {
    q: 'Bisa berhenti kapan saja?',
    a: 'Bisa. Tidak ada tagihan otomatis, jadi kalau tidak diperpanjang, paket berakhir di tanggalnya. Galeri yang sudah terkirim tetap bisa dibuka sampai masa simpannya habis.',
  },
  {
    q: 'Data dan fotonya milik siapa?',
    a: 'Milik studio dan pelanggan kamu. Klise menyimpan dan mengirim file sesuai pengaturanmu, lalu menghapusnya saat masa simpan habis atau saat kamu menghapus sesi.',
  },
  {
    q: 'Studio saya pakai tethering ke laptop. Bisa unggah satu folder?',
    a: 'Bisa. Tarik folder hasil tethering ke halaman sesi, atau pakai tombol Pilih folder. Foto yang sudah terunggah otomatis dilewati, jadi aman kalau foldernya ditarik lagi di akhir sesi.',
  },
];

const PROBLEMS = [
  {
    title: 'Link Drive yang hilang setelah 7 hari',
    text: 'Pelanggan baru sempat buka minggu depan, link-nya sudah mati. Ujungnya kamu upload ulang.',
  },
  {
    title: 'Folder dibagikan satu-satu',
    text: 'Bikin folder, atur akses, salin link, tempel ke chat. Dikali puluhan sesi setiap akhir pekan.',
  },
  {
    title: '“Kak, file-nya mana?”',
    text: 'Chat yang sama berulang kali, sementara antrean sesi berikutnya sudah menunggu.',
  },
];

function useHashScroll() {
  const { hash } = useLocation();
  const reduce = useReducedMotion();
  useEffect(() => {
    if (!hash) return;
    const el = document.getElementById(hash.slice(1));
    if (el) el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  }, [hash, reduce]);
}

export function Landing() {
  useTitle('Klise · Soft file self photo lewat QR dan WhatsApp', '');
  useHashScroll();
  const reduce = useReducedMotion();
  const rise = (i: number) => ({
    initial: reduce ? false : ({ opacity: 0, y: 12 } as const),
    animate: { opacity: 1, y: 0 },
    transition: { delay: reduce ? 0 : 0.06 * i, duration: 0.4, ease: [0.2, 0, 0.1, 1] as const },
  });

  return (
    <div className="landing">
      <section className="hero" aria-labelledby="hero-title">
        <div className="hero__text">
          <motion.p className="hero__eyebrow" {...rise(0)}>
            Untuk studio self photo
          </motion.p>
          <motion.h1 id="hero-title" className="display" {...rise(1)}>
            Soft file sampai ke HP pelanggan, sebelum mereka keluar studio.
          </motion.h1>
          <motion.p className="hero__lede" {...rise(2)}>
            Unggah dari laptop studio, ketuk Kirim, pelanggan scan QR. Galeri cepat di HP, unduh
            semua sekali klik, tanpa link Drive yang kedaluwarsa.
          </motion.p>
          <motion.div className="hero__actions" {...rise(3)}>
            <Link to="/daftar" className={button({ variant: 'cobalt', size: 'xl', shape: 'pill' })}>
              Coba gratis {TRIAL_DAYS} hari
            </Link>
            <Link
              to="/contoh"
              className={button({ variant: 'outline', size: 'xl', shape: 'pill' })}
            >
              Lihat contoh galeri
            </Link>
          </motion.div>
          <motion.p className="hero__note" {...rise(4)}>
            Tanpa kartu kredit. Siap dipakai dalam lima menit.
          </motion.p>
        </div>
        <FlowVisual />
      </section>

      <section className="band band--deep" aria-labelledby="problem-title">
        <div className="band__inner">
          <h2 id="problem-title" className="display display--section">
            Kirim soft file tidak harus serepot ini.
          </h2>
          <div className="problems">
            {PROBLEMS.map((p) => (
              <article key={p.title} className="problem">
                <h3 className="problem__title">{p.title}</h3>
                <p className="problem__text">{p.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="band" aria-labelledby="how-title" id="cara-kerja">
        <div className="band__inner">
          <h2 id="how-title" className="display display--section">
            Tiga langkah, selesai di kasir.
          </h2>
          <ol className="steps">
            <li className="step">
              <span className="step__num">1</span>
              <UploadIcon size={24} />
              <h3 className="step__title">Unggah dari laptop studio</h3>
              <p>
                Tarik folder sesi ke Klise. Pratinjau dibuat otomatis, tiga foto terunggah
                bersamaan.
              </p>
            </li>
            <li className="step">
              <span className="step__num">2</span>
              <QrIcon size={24} />
              <h3 className="step__title">Ketuk Kirim</h3>
              <p>QR galeri langsung muncul di layar. Kirim juga link-nya ke WhatsApp pelanggan.</p>
            </li>
            <li className="step">
              <span className="step__num">3</span>
              <DownloadIcon size={24} />
              <h3 className="step__title">Pelanggan unduh di HP</h3>
              <p>
                Lihat semua foto, simpan satu per satu atau semuanya sekaligus. Tanpa aplikasi,
                tanpa akun.
              </p>
            </li>
          </ol>
        </div>
      </section>

      <section className="band" aria-labelledby="features-title" id="fitur">
        <div className="band__inner">
          <h2 id="features-title" className="display display--section">
            Semua yang dibutuhkan studio self photo.
          </h2>
          <div className="features">
            {FEATURES.map(({ Icon, title, text }) => (
              <article key={title} className="feature">
                <span className="feature__icon" aria-hidden="true">
                  <Icon size={22} />
                </span>
                <h3 className="feature__title">{title}</h3>
                <p className="feature__text">{text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <Pricing />

      <section className="band" aria-labelledby="faq-title" id="faq">
        <div className="band__inner band__inner--narrow">
          <h2 id="faq-title" className="display display--section">
            Pertanyaan yang sering muncul
          </h2>
          <div className="faq">
            {FAQ.map((item) => (
              <details key={item.q} className="faq__item">
                <summary className="faq__q">
                  <span>{item.q}</span>
                  <span className="faq__mark" aria-hidden="true" />
                </summary>
                <p className="faq__a">{item.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="closing" aria-labelledby="closing-title">
        <h2 id="closing-title" className="display display--section">
          Sesi berikutnya, kirim pakai Klise.
        </h2>
        <p className="closing__text">
          {TRIAL_DAYS} hari gratis dengan semua fitur paket Studio. Pilih paket setelah yakin.
        </p>
        <div className="closing__actions">
          <Link to="/daftar" className={button({ variant: 'primary', size: 'xl', shape: 'pill' })}>
            Daftar sekarang
            <ArrowRightIcon size={18} />
          </Link>
          <Link to="/contoh" className={button({ variant: 'ghost', size: 'xl', shape: 'pill' })}>
            Lihat contoh galeri
          </Link>
        </div>
      </section>
    </div>
  );
}

function Pricing() {
  const [cycle, setCycle] = useState<BillingCycle>('monthly');
  return (
    <section className="band band--deep" aria-labelledby="pricing-title" id="harga">
      <div className="band__inner">
        <div className="pricing__head">
          <div>
            <h2 id="pricing-title" className="display display--section">
              Harga yang masuk akal untuk studio kecil.
            </h2>
            <p className="pricing__lede">
              Semua paket mulai dengan {TRIAL_DAYS} hari coba gratis. Bayar bulanan, atau tahunan
              dengan 2 bulan gratis.
            </p>
          </div>
          <Segmented
            size="lg"
            label="Periode tagihan"
            value={cycle}
            onChange={setCycle}
            options={[
              { value: 'monthly', label: 'Bulanan' },
              { value: 'yearly', label: 'Tahunan', badge: '2 bulan gratis' },
            ]}
          />
        </div>
        <div className="plan-grid">
          {PAID_PLANS.map((id) => {
            const plan = PLANS[id];
            const price = planPrice(id, cycle);
            const featured = id === 'studio';
            return (
              <article
                key={id}
                className={cn('plan-card', featured && 'plan-card--featured')}
                aria-labelledby={`price-${id}`}
              >
                <div className="plan-card__head">
                  <h3 id={`price-${id}`} className="plan-card__name">
                    {plan.name}
                  </h3>
                  {featured ? (
                    <span className="plain-chip plain-chip--ink">Paling banyak dipilih</span>
                  ) : null}
                </div>
                <p className="plan-card__tagline">
                  {featured ? 'Untuk studio yang menerima booking' : plan.tagline}
                </p>
                <p className="plan-card__price">
                  {rupiah(price)}
                  <span>/{cycle === 'yearly' ? 'tahun' : 'bulan'}</span>
                </p>
                <p className="plan-card__sub">
                  {cycle === 'yearly'
                    ? `Setara ${rupiah(Math.round(price / 12))}/bulan`
                    : 'Ditagih per bulan'}
                </p>
                <ul className="plan-card__features">
                  {plan.features.map((f) => (
                    <li key={f}>
                      <CheckIcon size={16} />
                      {f}
                    </li>
                  ))}
                </ul>
                <Link
                  to="/daftar"
                  className={button({
                    variant: featured ? 'primary' : 'outline',
                    size: 'lg',
                    shape: 'pill',
                    block: true,
                  })}
                >
                  Mulai coba gratis
                </Link>
              </article>
            );
          })}
        </div>
        <p className="pricing__foot">
          <ClockIcon size={16} /> Harga dalam rupiah, sudah termasuk penyimpanan. Pembayaran lewat
          Midtrans: QRIS, GoPay, virtual account bank dan kartu.
        </p>
      </div>
    </section>
  );
}

/** The product in one picture: the session on the studio laptop, the QR, the customer's phone. */
function FlowVisual() {
  return (
    <figure className="flow">
      <figcaption className="sr-only">
        Alur Klise: operator mengunggah 48 foto sesi di laptop studio, menekan Kirim, pelanggan
        memindai QR, lalu galeri terbuka di HP dengan tombol Unduh semua.
      </figcaption>
      <div className="flow__card flow__laptop" aria-hidden="true">
        <div className="flow__laptop-head">
          <span className="flow__label">Sesi · 14:30</span>
          <span className="status-chip status-chip--shooting">Proses</span>
        </div>
        <p className="flow__name">Dinda &amp; teman</p>
        <p className="flow__meta">Self Photo 15 menit · 4 orang</p>
        <div className="flow__mini-grid">
          {Array.from({ length: 8 }, (_, i) => (
            <span key={i} className={`frame frame--${(i % 3) + 1}`} />
          ))}
        </div>
        <div className="flow__progress">
          <span>48 foto · 1,2 GB</span>
          <span className="meter">
            <span className="meter__fill" style={{ width: '100%' }} />
          </span>
        </div>
        <span
          className={button({
            variant: 'primary',
            size: 'sm',
            block: true,
            class: 'pointer-events-none',
          })}
        >
          Kirim ke pelanggan
        </span>
      </div>

      <span className="flow__arrow" aria-hidden="true">
        <ArrowRightIcon size={20} />
      </span>

      <div className="flow__card flow__qr" aria-hidden="true">
        <QrCode value="https://klise.id/g/7hk2m9qa" label="Contoh QR galeri" />
        <span className="flow__label">Scan di kasir</span>
      </div>

      <span className="flow__arrow" aria-hidden="true">
        <ArrowRightIcon size={20} />
      </span>

      <div className="flow__phone" aria-hidden="true">
        <div className="flow__phone-screen">
          <p className="flow__phone-studio">Ruang Senyum</p>
          <p className="flow__phone-hi">Halo Dinda</p>
          <span className="flow__phone-btn">
            <DownloadIcon size={14} /> Unduh semua (48 foto)
          </span>
          <div className="flow__phone-grid">
            {Array.from({ length: 6 }, (_, i) => (
              <span key={i} className={`frame frame--${((i + 1) % 3) + 1}`} />
            ))}
          </div>
        </div>
      </div>
    </figure>
  );
}
