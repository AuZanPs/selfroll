import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import type { Me } from '@selfroll/shared';
import { signOut, useSession } from '@/lib/auth-client';
import { cn } from '@/lib/cn';
import {
  CameraIcon,
  CardIcon,
  ChevronDownIcon,
  DashboardIcon,
  ExternalIcon,
  ImageIcon,
  LogOutIcon,
  MenuIcon,
  PackageIcon,
  PlusIcon,
  SettingsIcon,
  UserIcon,
  Wordmark,
  type Icon,
} from './icons';
import { ThemeToggle } from './ThemeToggle';
import { Dialog } from './ui/Dialog';
import { Menu } from './ui/Menu';
import { button } from './ui/variants';

type NavItem = { to: string; label: string; short: string; Icon: Icon; end?: boolean };

export const STUDIO_LINKS: NavItem[] = [
  { to: '/studio', label: 'Dashboard', short: 'Home', Icon: DashboardIcon, end: true },
  { to: '/studio/sessions', label: 'Sessions', short: 'Sessions', Icon: CameraIcon },
  { to: '/studio/packages', label: 'Packages', short: 'Packages', Icon: PackageIcon },
  { to: '/studio/settings', label: 'Settings', short: 'Settings', Icon: SettingsIcon },
];

const PUBLIC_LINKS = [
  { to: '/#features', label: 'Features' },
  { to: '/#pricing', label: 'Pricing' },
  { to: '/#faq', label: 'FAQ' },
  { to: '/example', label: 'Example gallery' },
];

export function useSignOut() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  return async () => {
    try {
      await signOut();
    } finally {
      queryClient.clear();
      navigate('/', { replace: true });
    }
  };
}

/**
 * One sticky 72px header on every Selfroll page. Signed-out visitors see the
 * product links; inside the studio app it carries the workspace links, the
 * "New session" action and the account menu. Below 900px the links move into a
 * drawer (and the studio app adds the bottom dock).
 */
export function SiteHeader({
  variant = 'public',
  me,
  onNewSession,
}: {
  variant?: 'public' | 'studio' | 'minimal';
  me?: Me;
  onNewSession?: () => void;
}) {
  const { data: session, isPending } = useSession();
  const signedIn = Boolean(session?.user) || Boolean(me);
  const [drawer, setDrawer] = useState(false);
  const location = useLocation();
  const leave = useSignOut();

  // Close the drawer when the route changes or the window grows past it.
  useEffect(() => setDrawer(false), [location.pathname, location.hash]);
  useEffect(() => {
    if (!drawer) return;
    const wide = window.matchMedia('(min-width: 900px)');
    const onChange = () => wide.matches && setDrawer(false);
    wide.addEventListener('change', onChange);
    return () => wide.removeEventListener('change', onChange);
  }, [drawer]);

  const firstName = (me?.user.name ?? session?.user.name ?? '').split(' ')[0] || 'Account';

  return (
    <header className="site-header">
      <div className="site-header__inner">
        <Link
          to={variant === 'studio' ? '/studio' : '/'}
          className="site-header__brand"
          aria-label="Selfroll home"
        >
          <Wordmark />
        </Link>

        {variant === 'studio' ? (
          <nav className="site-header__links" aria-label="Studio">
            {STUDIO_LINKS.map(({ to, label, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) => cn('site-header__link', isActive && 'is-active')}
              >
                {label}
              </NavLink>
            ))}
          </nav>
        ) : variant === 'public' ? (
          <nav className="site-header__links" aria-label="Main">
            {PUBLIC_LINKS.map(({ to, label }) => (
              <Link
                key={to}
                to={to}
                className={cn('site-header__link', location.pathname === to && 'is-active')}
                aria-current={location.pathname === to ? 'page' : undefined}
              >
                {label}
              </Link>
            ))}
          </nav>
        ) : (
          <span className="site-header__spacer" />
        )}

        <div className="site-header__actions">
          {variant === 'studio' ? (
            <>
              <button
                type="button"
                className={button({ variant: 'primary', size: 'sm', class: 'site-header__new' })}
                onClick={onNewSession}
              >
                <PlusIcon size={16} />
                New session
              </button>
              <Menu
                label="Account"
                className="site-header__account-wrap"
                trigger={(props) => (
                  <button type="button" className="site-header__account" {...props}>
                    <span className="avatar" aria-hidden="true">
                      {firstName.slice(0, 1).toUpperCase()}
                    </span>
                    <span className="site-header__account-name">{firstName}</span>
                    <ChevronDownIcon size={14} />
                    <span className="sr-only">Account menu</span>
                  </button>
                )}
                items={[
                  { kind: 'label', label: me?.studio?.name ?? me?.user.email ?? '' },
                  { label: 'Billing', icon: <CardIcon size={20} />, to: '/studio/billing' },
                  ...(me?.studio
                    ? [
                        {
                          label: 'Booking page',
                          icon: <ExternalIcon size={20} />,
                          to: `/b/${me.studio.slug}`,
                        },
                      ]
                    : []),
                  { kind: 'separator' },
                  {
                    label: 'Log out',
                    icon: <LogOutIcon size={20} />,
                    onSelect: () => void leave(),
                  },
                ]}
              />
            </>
          ) : variant === 'public' && !isPending ? (
            signedIn ? (
              <Link
                to="/studio"
                className={button({
                  variant: 'primary',
                  size: 'sm',
                  shape: 'pill',
                  class: 'site-header__cta',
                })}
              >
                Open studio
              </Link>
            ) : (
              <>
                <Link to="/login" className="site-header__link site-header__signin">
                  Log in
                </Link>
                <Link
                  to="/signup"
                  className={button({
                    variant: 'primary',
                    size: 'sm',
                    shape: 'pill',
                    class: 'site-header__cta',
                  })}
                >
                  Start free trial
                </Link>
              </>
            )
          ) : variant === 'minimal' && signedIn ? (
            <button type="button" className="site-header__link" onClick={() => void leave()}>
              Log out
            </button>
          ) : null}

          <ThemeToggle className="site-header__theme" />

          {variant !== 'minimal' ? (
            <button
              type="button"
              className="icon-button site-header__menu"
              aria-label="Open menu"
              aria-expanded={drawer}
              onClick={() => setDrawer(true)}
            >
              <MenuIcon size={22} />
            </button>
          ) : null}
        </div>
      </div>

      <Dialog
        open={drawer}
        onOpenChange={setDrawer}
        title={<Wordmark />}
        variant="drawer"
        closeLabel="Close menu"
      >
        <nav className="drawer-links" aria-label="Menu">
          {variant === 'studio'
            ? [
                ...STUDIO_LINKS,
                { to: '/studio/billing', label: 'Billing', short: 'Billing', Icon: CardIcon },
              ].map(({ to, label, Icon, end }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  className={({ isActive }) => cn('drawer-link', isActive && 'is-active')}
                >
                  <Icon size={20} />
                  <span>{label}</span>
                </NavLink>
              ))
            : PUBLIC_LINKS.map(({ to, label }) => (
                <Link key={to} to={to} className="drawer-link">
                  <span>{label}</span>
                </Link>
              ))}
        </nav>
        <div className="drawer-actions">
          {variant === 'studio' ? (
            <>
              {me?.studio ? (
                <Link
                  to={`/b/${me.studio.slug}`}
                  className={button({ variant: 'outline', block: true })}
                >
                  <ImageIcon size={18} />
                  Booking page
                </Link>
              ) : null}
              <button
                type="button"
                className={button({ variant: 'ghost', block: true })}
                onClick={() => void leave()}
              >
                <LogOutIcon size={18} />
                Log out
              </button>
            </>
          ) : signedIn ? (
            <Link to="/studio" className={button({ variant: 'primary', block: true })}>
              Open studio
            </Link>
          ) : (
            <>
              <Link to="/signup" className={button({ variant: 'primary', block: true })}>
                <PlusIcon size={18} />
                Start your 14-day trial
              </Link>
              <Link to="/login" className={button({ variant: 'outline', block: true })}>
                <UserIcon size={18} />
                Log in
              </Link>
            </>
          )}
        </div>
      </Dialog>
    </header>
  );
}
