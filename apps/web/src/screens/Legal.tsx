import type { ReactNode } from 'react';
import { Link, NavLink } from 'react-router';
import { useTitle } from '@/lib/use-title';

const UPDATED = '29 November 2026';
const SUPPORT = 'support@selfroll.app';

type Section = { id: string; title: string; body: ReactNode };

function LegalPage({
  title,
  lede,
  sections,
}: {
  title: string;
  lede: ReactNode;
  sections: Section[];
}) {
  useTitle(title);
  return (
    <article className="legal" aria-labelledby="legal-title">
      <header className="legal__head">
        <nav className="legal__tabs" aria-label="Legal">
          <NavLink to="/terms">Terms</NavLink>
          <NavLink to="/privacy">Privacy</NavLink>
          <NavLink to="/refunds">Refunds</NavLink>
        </nav>
        <h1 id="legal-title" className="display legal__title">
          {title}
        </h1>
        <p className="legal__lede">{lede}</p>
        <p className="legal__updated">Last updated {UPDATED}</p>
      </header>
      <div className="legal__layout">
        <nav className="legal__toc" aria-label="On this page">
          <p className="legal__toc-title">On this page</p>
          <ol>
            {sections.map((s) => (
              <li key={s.id}>
                <a href={`#${s.id}`}>{s.title}</a>
              </li>
            ))}
          </ol>
        </nav>
        <div className="legal__body">
          {sections.map((s, i) => (
            <section key={s.id} id={s.id} aria-labelledby={`${s.id}-h`}>
              <h2 id={`${s.id}-h`}>
                <span className="legal__num">{String(i + 1).padStart(2, '0')}</span>
                {s.title}
              </h2>
              {s.body}
            </section>
          ))}
          <p className="legal__contact">
            Questions about this page? Email <a href={`mailto:${SUPPORT}`}>{SUPPORT}</a>.
          </p>
        </div>
      </div>
    </article>
  );
}

export function Terms() {
  return (
    <LegalPage
      title="Terms of Service"
      lede="The agreement between your studio and Selfroll when you use the service. Written to be read, not skimmed past."
      sections={[
        {
          id: 'service',
          title: 'The service',
          body: (
            <>
              <p>
                Selfroll (“we”) provides software that lets self photo studios (“you”) upload photos
                from a session and deliver them to their customers through a gallery link and QR
                code, plus an optional public booking page.
              </p>
              <p>
                By creating an account you agree to these terms. If you use Selfroll on behalf of a
                business, you confirm you can agree for that business.
              </p>
            </>
          ),
        },
        {
          id: 'account',
          title: 'Your account',
          body: (
            <>
              <p>
                Keep your login details private and tell us at once if you think someone else has
                used your account. You are responsible for what happens under your account.
              </p>
              <p>You must be at least 18 years old, or the age of majority where you live.</p>
            </>
          ),
        },
        {
          id: 'content',
          title: 'Your photos and data',
          body: (
            <>
              <p>
                You and your customers own the photos you upload. You give us permission to store,
                process (for example to make previews) and deliver them, only to run the service for
                you.
              </p>
              <p>
                You confirm you have the right to upload each photo, including your customers’
                consent where the law requires it. Do not upload anything illegal, anything that
                infringes someone else’s rights, or sexual content involving minors. We may remove
                such content and close the account.
              </p>
            </>
          ),
        },
        {
          id: 'plans',
          title: 'Plans, trial and payment',
          body: (
            <>
              <p>
                New studios get a free trial. After it ends, you can buy a monthly or yearly plan.
                Prices are shown in Indonesian rupiah on the{' '}
                <Link to="/#pricing">pricing section</Link> and at checkout. Payments are handled by
                Midtrans; we never see your full card details.
              </p>
              <p>
                Plans do not renew automatically. When a plan ends, your studio becomes read-only
                until you renew: galleries already sent stay open until their own expiry date.
              </p>
              <p>
                Refunds are covered by the <Link to="/refunds">Refund Policy</Link>.
              </p>
            </>
          ),
        },
        {
          id: 'limits',
          title: 'Fair use and limits',
          body: (
            <p>
              Each plan has limits on storage, sessions and how long galleries stay online. Do not
              try to get around them, overload the service, scrape it, or use it to host files that
              are not photo sessions.
            </p>
          ),
        },
        {
          id: 'retention',
          title: 'Retention and deletion',
          body: (
            <p>
              Galleries are deleted automatically at the end of the storage period you set in
              Settings. Deleted photos cannot be recovered, so keep your own copies of anything you
              need to keep. You can delete your account at any time in Settings.
            </p>
          ),
        },
        {
          id: 'availability',
          title: 'Availability and liability',
          body: (
            <>
              <p>
                We work hard to keep Selfroll fast and available, but we provide it “as is” and
                cannot promise it will never be interrupted.
              </p>
              <p>
                To the extent the law allows, our total liability to you for any claim is limited to
                the amount you paid us in the three months before the claim. We are not liable for
                lost profits or indirect losses.
              </p>
            </>
          ),
        },
        {
          id: 'ending',
          title: 'Ending the agreement',
          body: (
            <p>
              You can stop using Selfroll and delete your account whenever you like. We may suspend
              or close accounts that break these terms, after a warning where reasonable.
            </p>
          ),
        },
        {
          id: 'changes',
          title: 'Changes and governing law',
          body: (
            <p>
              We may update these terms; we will tell you by email or in the app before important
              changes take effect. These terms are governed by the laws of the Republic of
              Indonesia.
            </p>
          ),
        },
      ]}
    />
  );
}

export function Privacy() {
  return (
    <LegalPage
      title="Privacy Policy"
      lede="What Selfroll stores, why, for how long, and how to have it deleted."
      sections={[
        {
          id: 'what',
          title: 'What we store',
          body: (
            <>
              <p>
                <strong>Studio owners:</strong> your name, email, a hashed password, your studio’s
                name, booking address, opening hours, packages and the contact details you add (such
                as WhatsApp and Instagram).
              </p>
              <p>
                <strong>Sessions:</strong> the customer name and, if you add it, their WhatsApp
                number; the photos you upload with their previews; and simple counts such as how
                often a gallery was opened and how many photos were downloaded.
              </p>
              <p>
                <strong>Bookings:</strong> the name, WhatsApp number, package, time and number of
                people a customer enters on your booking page.
              </p>
            </>
          ),
        },
        {
          id: 'storage',
          title: 'Where photos are kept',
          body: (
            <p>
              Photos and previews are stored in Cloudflare R2 object storage, and the rest of the
              data in Cloudflare’s database service. Gallery links use a hard-to-guess code, photo
              links expire after a short time, and you can add a PIN to any gallery.
            </p>
          ),
        },
        {
          id: 'retention',
          title: 'Retention and automatic deletion',
          body: (
            <p>
              Every gallery has an expiry date, set by the storage period in your Settings and shown
              to the customer. When it passes, the photos are deleted from storage automatically.
              Deleting a session deletes its photos straight away.
            </p>
          ),
        },
        {
          id: 'payments',
          title: 'Payments',
          body: (
            <p>
              Plan payments are processed by Midtrans. They receive the details needed to take the
              payment; we only keep the order number, plan, amount, status and payment method type.
              We never see or store full card numbers.
            </p>
          ),
        },
        {
          id: 'use',
          title: 'How we use data',
          body: (
            <p>
              Only to run Selfroll: to deliver galleries, show your dashboard, send account emails
              such as password resets and new booking notices, and keep the service secure. We do
              not sell personal data or use your photos for advertising or training.
            </p>
          ),
        },
        {
          id: 'cookies',
          title: 'Cookies',
          body: (
            <p>
              We use one sign-in cookie for studio owners. Customer galleries set no tracking
              cookies; a PIN you enter is remembered only for that browser tab.
            </p>
          ),
        },
        {
          id: 'delete',
          title: 'Deleting your account',
          body: (
            <p>
              In Settings, under Danger zone, you can delete your account. This removes every photo,
              the studio and the account at once, and cannot be undone. Payment records may be kept
              for as long as tax law requires.
            </p>
          ),
        },
        {
          id: 'rights',
          title: 'Your rights',
          body: (
            <p>
              You can ask us for a copy of your data, to correct it, or to delete it. Customers of a
              studio should contact that studio first, as the studio decides what is uploaded; we
              will help where we can.
            </p>
          ),
        },
      ]}
    />
  );
}

export function Refunds() {
  return (
    <LegalPage
      title="Refund Policy"
      lede="Simple rules, because plans never renew on their own."
      sections={[
        {
          id: 'trial',
          title: 'Try before you pay',
          body: (
            <p>
              Every studio starts with a free trial with the Studio plan’s features, so you can
              check Selfroll works for you before paying anything.
            </p>
          ),
        },
        {
          id: 'cancel',
          title: 'Cancel anytime',
          body: (
            <p>
              Monthly and yearly plans do not renew automatically, so there is nothing to cancel: if
              you do not renew, the plan ends on its date. You keep everything the plan includes
              until then.
            </p>
          ),
        },
        {
          id: 'partial',
          title: 'Partial periods',
          body: (
            <p>We do not refund unused days or partial months, except where the law requires it.</p>
          ),
        },
        {
          id: 'mistakes',
          title: 'Mistakes and double charges',
          body: (
            <p>
              If you were charged twice, or paid for the wrong plan and have not used it, contact us
              within 7 days and we will refund the payment or move it to the right plan.
            </p>
          ),
        },
        {
          id: 'how',
          title: 'How to ask',
          body: (
            <p>
              Email <a href={`mailto:${SUPPORT}`}>{SUPPORT}</a> or message us on WhatsApp with your
              studio address and the order number from Billing. Approved refunds go back through
              Midtrans to the original payment method, usually within 14 working days.
            </p>
          ),
        },
      ]}
    />
  );
}
