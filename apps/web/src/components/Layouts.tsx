import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { Navigate, NavLink, Outlet, useLocation } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import type { Me, Studio } from '@klise/shared';
import { api, isApiError, qk } from '@/lib/api';
import { cn } from '@/lib/cn';
import { anyUploading } from '@/lib/upload';
import { PlusIcon } from './icons';
import { NewSessionDialog } from './NewSessionDialog';
import { SiteFooter } from './SiteFooter';
import { STUDIO_LINKS, SiteHeader } from './SiteHeader';
import { PageLoading } from './Spinner';
import { Button } from './ui/Button';

/** Klise's own public pages: landing, sign-in, sign-up, 404. */
export function PublicLayout() {
  return (
    <div className="page-frame">
      <a href="#main" className="skip-link">
        Langsung ke isi
      </a>
      <SiteHeader variant="public" />
      <main id="main" tabIndex={-1} className="page-main">
        <Outlet />
      </main>
      <SiteFooter />
    </div>
  );
}

/** Reads /api/me; sends a signed-out visitor to /masuk with a way back. */
export function useMe() {
  return useQuery({ queryKey: qk.me, queryFn: api.me, staleTime: 60_000 });
}

function MeGate({ children }: { children: (me: Me) => ReactNode }) {
  const me = useMe();
  const location = useLocation();
  if (me.isPending) return <PageLoading />;
  if (me.error) {
    if (isApiError(me.error) && me.error.status === 401) {
      const next = encodeURIComponent(location.pathname + location.search);
      return <Navigate to={`/masuk?next=${next}`} replace />;
    }
    return (
      <div className="page-error">
        <p className="page-error__title">Belum bisa memuat akun kamu.</p>
        <p className="page-error__text">Cek koneksi internet, lalu coba lagi.</p>
        <Button variant="primary" onClick={() => void me.refetch()} pending={me.isFetching}>
          Coba lagi
        </Button>
      </div>
    );
  }
  return <>{children(me.data)}</>;
}

/** Onboarding: signed in, no studio yet. A quiet header, one column. */
export function OnboardingLayout() {
  return (
    <MeGate>
      {(me) =>
        me.studio ? (
          <Navigate to="/studio" replace />
        ) : (
          <div className="page-frame">
            <SiteHeader variant="minimal" me={me} />
            <main id="main" tabIndex={-1} className="page-main page-main--narrow">
              <Outlet context={me} />
            </main>
          </div>
        )
      }
    </MeGate>
  );
}

type StudioContextValue = { me: Me; studio: Studio; openNewSession: () => void };
const StudioContext = createContext<StudioContextValue | null>(null);

export function useStudio(): StudioContextValue {
  const value = useContext(StudioContext);
  if (!value) throw new Error('useStudio outside StudioLayout');
  return value;
}

/** The signed-in studio app: header, page, phone dock and the new-session dialog. */
export function StudioLayout() {
  return (
    <MeGate>
      {(me) =>
        me.studio ? <StudioShell me={me} studio={me.studio} /> : <Navigate to="/mulai" replace />
      }
    </MeGate>
  );
}

function StudioShell({ me, studio }: { me: Me; studio: Studio }) {
  const [newOpen, setNewOpen] = useState(false);
  const openNewSession = useCallback(() => setNewOpen(true), []);

  // Leaving the tab while photos are still going up would drop them.
  useEffect(() => {
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!anyUploading()) return;
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, []);

  return (
    <StudioContext.Provider value={{ me, studio, openNewSession }}>
      <div className="page-frame studio-frame">
        <a href="#main" className="skip-link">
          Langsung ke isi
        </a>
        <SiteHeader variant="studio" me={me} onNewSession={openNewSession} />
        <main id="main" tabIndex={-1} className="studio-main">
          <Outlet />
        </main>
        <Dock onNewSession={openNewSession} />
        <NewSessionDialog open={newOpen} onOpenChange={setNewOpen} />
      </div>
    </StudioContext.Provider>
  );
}

function Dock({ onNewSession }: { onNewSession: () => void }) {
  const [first, second, third, fourth] = STUDIO_LINKS;
  const item = (link: (typeof STUDIO_LINKS)[number] | undefined) =>
    link ? (
      <NavLink
        to={link.to}
        end={link.end}
        className={({ isActive }) => cn('dock__item', isActive && 'is-active')}
        aria-label={link.label}
      >
        <link.Icon size={22} />
        <span className="dock__label" aria-hidden="true">
          {link.short}
        </span>
      </NavLink>
    ) : null;
  return (
    <nav className="dock" aria-label="Navigasi studio">
      {item(first)}
      {item(second)}
      <button
        type="button"
        className="dock__item dock__item--new"
        onClick={onNewSession}
        aria-label="Sesi baru"
      >
        <span className="dock__plus">
          <PlusIcon size={22} />
        </span>
        <span className="dock__label" aria-hidden="true">
          Baru
        </span>
      </button>
      {item(third)}
      {item(fourth)}
    </nav>
  );
}
