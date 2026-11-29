import { useEffect, useState, type CSSProperties } from 'react';
import { Link, useLocation } from 'react-router';
import { motion, useReducedMotion } from 'motion/react';
import {
  PAID_PLANS,
  PLANS,
  planPrice,
  rupiah,
  TRIAL_DAYS,
  type BillingCycle,
} from '@selfroll/shared';
import { cn } from '@/lib/cn';
import { useTitle } from '@/lib/use-title';
import {
  ArrowRightIcon,
  CalendarIcon,
  ChartIcon,
  CheckCircleIcon,
  CheckIcon,
  DownloadIcon,
  FolderIcon,
  InfoIcon,
  LockIcon,
  QrIcon,
  StorageIcon,
  UploadIcon,
  WhatsappIcon,
  XIcon,
  type Icon,
} from '@/components/icons';
import { QrCode } from '@/components/QrCode';
import { Segmented } from '@/components/ui/Segmented';
import { button } from '@/components/ui/variants';

const FEATURES: { Icon: Icon; title: string; text: string }[] = [
  {
    Icon: QrIcon,
    title: 'A QR code per session',
    text: 'Every session gets its own gallery and QR code. Customers scan at the counter and the photos open on their phone.',
  },
  {
    Icon: WhatsappIcon,
    title: 'Send on WhatsApp',
    text: 'The gallery link goes out with a tidy message already written. Just tap send to the customer’s number.',
  },
  {
    Icon: DownloadIcon,
    title: 'Download all in one tap',
    text: 'Every original in one ZIP, or one photo at a time straight to the phone’s camera roll.',
  },
  {
    Icon: FolderIcon,
    title: 'Drop in a whole folder',
    text: 'Drag the tethering folder onto the session. Photos already uploaded are skipped, so dropping it again is safe.',
  },
  {
    Icon: LockIcon,
    title: 'Optional PIN',
    text: 'For more private sessions, lock the gallery with a 4 to 6 digit PIN.',
  },
  {
    Icon: CalendarIcon,
    title: 'Booking page with time slots',
    text: 'Customers pick a package, a date and an open time. No more double bookings in the chat.',
  },
  {
    Icon: ChartIcon,
    title: 'Studio stats',
    text: 'Sessions per day, galleries opened, photos downloaded and storage left, on one screen.',
  },
  {
    Icon: StorageIcon,
    title: 'Automatic clean-up',
    text: 'Galleries delete themselves when their storage period ends, so your space stays free without housekeeping.',
  },
];

const FAQ: { q: string; a: string }[] = [
  {
    q: 'How many photos can I store?',
    a: 'It depends on the plan: 30 GB on Starter, 120 GB on Studio and 400 GB on Multi-room. A self photo session is usually 300 MB to 1 GB, and space frees up again every time a gallery reaches the end of its storage period.',
  },
  {
    q: 'How long do customers keep access to their files?',
    a: 'You choose in Settings, from 7 days up to your plan’s limit (30 days on Starter, 90 on Studio, 180 on Multi-room). The expiry date is always shown on the customer’s gallery.',
  },
  {
    q: 'Do customers need to install an app?',
    a: 'No. The gallery opens in the phone’s browser after scanning the QR code or tapping the WhatsApp link. No account needed either.',
  },
  {
    q: 'What about HEIC photos from an iPhone?',
    a: 'You can upload them. Selfroll makes the previews in your studio laptop’s browser; if the browser cannot read a large HEIC file, you will be asked to convert it to JPEG first. Studio cameras usually shoot JPEG, so this is rare.',
  },
  {
    q: 'How do I pay for my plan?',
    a: 'Through Midtrans: QRIS, GoPay, bank virtual accounts and credit or debit cards. Pay monthly, or yearly for the price of ten months.',
  },
  {
    q: 'Can I stop anytime?',
    a: 'Yes. Nothing renews automatically, so if you do not renew, your plan simply ends on its date. Galleries you already sent stay open until their storage period ends.',
  },
  {
    q: 'Who owns the photos?',
    a: 'You and your customers do. Selfroll stores and delivers the files as you set it up, then deletes them when the storage period ends or when you delete the session.',
  },
  {
    q: 'My studio tethers to a laptop. Can I upload a whole folder?',
    a: 'Yes. Drag the tethering folder onto the session page, or use Choose folder. Photos that are already uploaded are skipped, so it is safe to drop the folder again at the end of the session.',
  },
];

const COMPARE: { label: string; before: string; after: string }[] = [
  {
    label: 'Getting the files',
    before: 'A folder link pasted into the chat, hours later',
    after: 'A QR code at the counter and a WhatsApp link, before they leave',
  },
  {
    label: 'Opening them',
    before: 'Sign in, request access, wait for approval',
    after: 'Opens in the phone’s browser. No app, no account',
  },
  {
    label: 'Saving them',
    before: 'One file at a time, or a ZIP that fails on mobile',
    after: 'Download all originals in one tap, or save one to the camera roll',
  },
  {
    label: 'Your effort',
    before: 'Make a folder, set sharing, copy, paste, for every session',
    after: 'Drop the folder in and tap Send',
  },
  {
    label: 'Next week',
    before: '“Kak, the link is dead.” You upload it all again',
    after: 'The expiry date is on the gallery, and it cleans itself up after',
  },
];

const FACTS: { value: string; label: string }[] = [
  { value: '1', label: 'QR code and gallery for every session' },
  { value: '0', label: 'apps or accounts your customers need' },
  { value: '3×', label: 'photos uploading at once from the studio laptop' },
  { value: `${TRIAL_DAYS}`, label: 'days free, with every Studio feature' },
];

/** Example studio names set in different type, to show galleries carry the studio’s name. */
const NAMES: { name: string; style: string }[] = [
  { name: 'Ruang Senyum', style: 'serif-italic' },
  { name: 'KALA', style: 'wide' },
  { name: 'potret.kecil', style: 'mono' },
  { name: 'Studio Lantai 2', style: 'bold' },
  { name: 'Jepret & Co.', style: 'serif' },
  { name: 'Senja Self Studio', style: 'caps' },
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
  useTitle('Selfroll · Self photo soft files by QR code and WhatsApp', '');
  useHashScroll();
  const reduce = useReducedMotion();
  const rise = (i: number) => ({
    initial: reduce ? false : ({ opacity: 0, y: 12 } as const),
    animate: { opacity: 1, y: 0 },
    transition: { delay: reduce ? 0 : 0.06 * i, duration: 0.45, ease: [0.2, 0, 0.1, 1] as const },
  });

  return (
    <div className="landing">
      <section className="hero" aria-labelledby="hero-title">
        <div className="hero__text">
          <motion.p className="hero__eyebrow" {...rise(0)}>
            <span className="hero__dot" aria-hidden="true" />
            For self photo studios
          </motion.p>
          <motion.h1 id="hero-title" className="display hero__title" {...rise(1)}>
            Soft files on their phone before they leave the studio.
          </motion.h1>
          <motion.p className="hero__lede" {...rise(2)}>
            Upload from the studio laptop, tap Send, and your customer scans a QR code. A fast
            gallery on their phone, every original in one tap, and no more drive links that expire.
          </motion.p>
          <motion.div className="hero__actions" {...rise(3)}>
            <Link to="/signup" className={button({ variant: 'brand', size: 'xl', shape: 'pill' })}>
              Start your {TRIAL_DAYS}-day free trial
            </Link>
            <Link
              to="/example"
              className={button({ variant: 'outline', size: 'xl', shape: 'pill' })}
            >
              See an example gallery
            </Link>
          </motion.div>
          <motion.ul className="hero__notes" {...rise(4)}>
            <li>
              <CheckIcon size={16} /> No credit card
            </li>
            <li>
              <CheckIcon size={16} /> Ready in five minutes
            </li>
            <li>
              <CheckIcon size={16} /> Pay with QRIS or GoPay
            </li>
          </motion.ul>
        </div>
        <HeroScene />
      </section>

      <section className="names" aria-labelledby="names-title">
        <div className="band__inner names__inner">
          <p id="names-title" className="names__title">
            Your studio’s name on every gallery. Not ours.
          </p>
          <ul className="names__list" aria-label="Example studio names">
            {NAMES.map((n) => (
              <li key={n.name} className={`names__item names__item--${n.style}`}>
                {n.name}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="band" aria-labelledby="compare-title">
        <div className="band__inner">
          <div className="lp-head">
            <p className="lp-head__eyebrow">Why studios switch</p>
            <h2 id="compare-title" className="display display--section">
              A drive link was never made for a photo booth queue.
            </h2>
          </div>
          <div
            className="compare"
            role="table"
            aria-label="Shared drive link compared with Selfroll"
          >
            <div className="compare__row compare__row--head" role="row">
              <span role="columnheader" className="compare__label">
                <span className="sr-only">Step</span>
              </span>
              <span role="columnheader" className="compare__col compare__col--before">
                Shared drive link
              </span>
              <span role="columnheader" className="compare__col compare__col--after">
                <BrandDot /> Selfroll gallery
              </span>
            </div>
            {COMPARE.map((row) => (
              <div key={row.label} className="compare__row" role="row">
                <span role="rowheader" className="compare__label">
                  {row.label}
                </span>
                <span role="cell" className="compare__cell compare__cell--before">
                  <XIcon size={16} />
                  {row.before}
                </span>
                <span role="cell" className="compare__cell compare__cell--after">
                  <CheckIcon size={16} />
                  {row.after}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="facts" aria-label="Selfroll in numbers">
        <ul className="band__inner facts__list">
          {FACTS.map((f) => (
            <li key={f.label} className="fact">
              <span className="fact__value">{f.value}</span>
              <span className="fact__label">{f.label}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="band" aria-labelledby="how-title" id="how-it-works">
        <div className="band__inner">
          <div className="lp-head">
            <p className="lp-head__eyebrow">How it works</p>
            <h2 id="how-title" className="display display--section">
              Three steps, done at the counter.
            </h2>
          </div>
          <ol className="steps">
            <li className="step">
              <span className="step__num">01</span>
              <span className="step__icon">
                <UploadIcon size={22} />
              </span>
              <h3 className="step__title">Upload from the studio laptop</h3>
              <p>
                Drag the session folder into Selfroll. Previews are made for you and three photos
                upload at once.
              </p>
            </li>
            <li className="step">
              <span className="step__num">02</span>
              <span className="step__icon">
                <QrIcon size={22} />
              </span>
              <h3 className="step__title">Tap Send</h3>
              <p>
                The gallery’s QR code appears on screen. Send the link to the customer’s WhatsApp
                too.
              </p>
            </li>
            <li className="step">
              <span className="step__num">03</span>
              <span className="step__icon">
                <DownloadIcon size={22} />
              </span>
              <h3 className="step__title">They download on their phone</h3>
              <p>
                Every photo, saved one by one or all at once. No app, no account, no waiting until
                tomorrow.
              </p>
            </li>
          </ol>
        </div>
      </section>

      <section className="band band--deep" aria-labelledby="features-title" id="features">
        <div className="band__inner">
          <div className="lp-head">
            <p className="lp-head__eyebrow">Features</p>
            <h2 id="features-title" className="display display--section">
              Everything a self photo studio needs. Nothing it does not.
            </h2>
          </div>
          <div className="features">
            {FEATURES.map(({ Icon, title, text }) => (
              <article key={title} className="feature">
                <span className="feature__icon" aria-hidden="true">
                  <Icon size={20} />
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
        <div className="band__inner faq-layout">
          <div className="lp-head faq-layout__head">
            <p className="lp-head__eyebrow">FAQ</p>
            <h2 id="faq-title" className="display display--section">
              Questions studios ask us.
            </h2>
            <p className="faq-layout__more">
              Something else? Read the <Link to="/terms">terms</Link>,{' '}
              <Link to="/privacy">privacy policy</Link> and <Link to="/refunds">refund policy</Link>
              .
            </p>
          </div>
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
        <div className="closing__panel">
          <div className="closing__strip" aria-hidden="true">
            {[1, 4, 2, 6, 3, 5, 1, 4].map((t, i) => (
              <span key={i} className={`frame frame--${t}`} />
            ))}
          </div>
          <h2 id="closing-title" className="display display--section closing__title">
            Your next session, delivered before the next one starts.
          </h2>
          <p className="closing__text">
            {TRIAL_DAYS} days free with every Studio feature. Choose a plan only when you are sure.
          </p>
          <div className="closing__actions">
            <Link
              to="/signup"
              className={button({
                variant: 'secondary',
                size: 'xl',
                shape: 'pill',
                class: 'closing__cta',
              })}
            >
              Create your studio
              <ArrowRightIcon size={18} />
            </Link>
            <Link to="/example" className="closing__link">
              See an example gallery
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

function BrandDot() {
  return <span className="brand-dot" aria-hidden="true" />;
}

function Pricing() {
  const [cycle, setCycle] = useState<BillingCycle>('monthly');
  return (
    <section className="band" aria-labelledby="pricing-title" id="pricing">
      <div className="band__inner">
        <div className="pricing__head">
          <div className="lp-head">
            <p className="lp-head__eyebrow">Pricing</p>
            <h2 id="pricing-title" className="display display--section">
              Priced for small studios.
            </h2>
            <p className="pricing__lede">
              Every plan starts with a {TRIAL_DAYS}-day free trial. Pay monthly, or yearly and get
              two months free.
            </p>
          </div>
          <Segmented
            size="lg"
            label="Billing period"
            value={cycle}
            onChange={setCycle}
            options={[
              { value: 'monthly', label: 'Monthly' },
              { value: 'yearly', label: 'Yearly', badge: '2 months free' },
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
                  {featured ? <span className="plan-card__badge">Most popular</span> : null}
                </div>
                <p className="plan-card__tagline">
                  {featured ? 'For studios that take bookings' : plan.tagline}
                </p>
                <p className="plan-card__price">
                  {rupiah(price)}
                  <span>/{cycle === 'yearly' ? 'year' : 'month'}</span>
                </p>
                <p className="plan-card__sub">
                  {cycle === 'yearly'
                    ? `Works out to ${rupiah(Math.round(price / 12))} a month`
                    : 'Billed monthly'}
                </p>
                <Link
                  to="/signup"
                  className={button({
                    variant: featured ? 'primary' : 'outline',
                    size: 'lg',
                    shape: 'pill',
                    block: true,
                  })}
                >
                  Start free trial
                </Link>
                <ul className="plan-card__features">
                  {plan.features.map((f) => (
                    <li key={f}>
                      <CheckIcon size={16} />
                      {f}
                    </li>
                  ))}
                </ul>
              </article>
            );
          })}
        </div>
        <p className="pricing__foot">
          <InfoIcon size={16} /> Prices in rupiah, storage included. Pay through Midtrans with QRIS,
          GoPay, bank virtual account or card. Nothing renews automatically.
        </p>
      </div>
    </section>
  );
}

const SCENE_FRAMES = [1, 3, 5, 2, 4, 6, 3, 1];
const PHONE_FRAMES: { t: number; r: number }[] = [
  { t: 2, r: 0.75 },
  { t: 5, r: 1.2 },
  { t: 4, r: 1.25 },
  { t: 1, r: 0.75 },
  { t: 6, r: 0.8 },
  { t: 3, r: 1.1 },
];

/**
 * The product in one picture: the session on the studio laptop, the QR at
 * the counter, the gallery open on the customer's phone. Sized in container
 * units so the whole scene scales as one piece.
 */
function HeroScene() {
  const reduce = useReducedMotion();
  const pop = (delay: number) => ({
    initial: reduce ? false : ({ opacity: 0, y: 16, scale: 0.98 } as const),
    animate: { opacity: 1, y: 0, scale: 1 },
    transition: { delay: reduce ? 0 : delay, duration: 0.6, ease: [0.2, 0, 0.1, 1] as const },
  });
  return (
    <figure className="scene">
      <figcaption className="sr-only">
        How Selfroll works: the studio uploads 48 photos from a session on its laptop and taps Send,
        the customer scans the QR code at the counter, and the gallery opens on their phone with a
        Download all button.
      </figcaption>

      <motion.div className="scene__window" aria-hidden="true" {...pop(0.1)}>
        <div className="scene__chrome">
          <span />
          <span />
          <span />
          <p className="scene__url">selfroll.app/studio/sessions</p>
        </div>
        <div className="scene__body">
          <div className="scene__row">
            <span className="scene__chip scene__chip--live">
              <CheckCircleIcon size="1em" /> Delivered
            </span>
            <span className="scene__time">14:32</span>
          </div>
          <p className="scene__name">Dinda &amp; friends</p>
          <p className="scene__meta">Self Photo 15 min · 4 people · 48 photos · 1.2 GB</p>
          <div className="scene__grid">
            {SCENE_FRAMES.map((t, i) => (
              <span key={i} className={`frame frame--${t}`} />
            ))}
          </div>
          <div className="scene__bar">
            <span className="scene__meter">
              <span />
            </span>
            <span className="scene__send">Send to customer</span>
          </div>
        </div>
      </motion.div>

      <motion.div className="scene__qr" aria-hidden="true" {...pop(0.35)}>
        <QrCode value="https://selfroll.app/g/7hk2m9qa" label="Example gallery QR code" />
        <span className="scene__qr-label">Scan at the counter</span>
      </motion.div>

      <motion.div className="scene__phone" aria-hidden="true" {...pop(0.5)}>
        <div className="scene__screen">
          <p className="scene__studio">Ruang Senyum</p>
          <p className="scene__hi">Hi Dinda</p>
          <p className="scene__avail">48 photos · until 13 Dec</p>
          <span className="scene__dl">
            <DownloadIcon size="1.1em" /> Download all
          </span>
          <div className="scene__jgrid">
            {PHONE_FRAMES.map((f, i) => (
              <span
                key={i}
                className={`frame frame--${f.t}`}
                style={{ '--r': f.r } as CSSProperties}
              />
            ))}
          </div>
        </div>
      </motion.div>

      <motion.div className="scene__toast" aria-hidden="true" {...pop(0.75)}>
        <span className="scene__toast-icon">
          <CheckCircleIcon size="1.2em" />
        </span>
        <span>
          <strong>Gallery opened</strong>
          <span>Dinda saved all 48 photos</span>
        </span>
      </motion.div>
    </figure>
  );
}
