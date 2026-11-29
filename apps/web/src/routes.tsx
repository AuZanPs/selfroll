import { createBrowserRouter, Navigate, useLocation } from 'react-router';
import { Root } from './components/Root';
import { PageLoading } from './components/Spinner';
import { RouteError } from './components/RouteError';

/** Midtrans returns to /studio/billing?order=…; the page lives at /studio/langganan. */
function BillingRedirect() {
  const { search } = useLocation();
  return <Navigate to={`/studio/langganan${search}`} replace />;
}

// Every screen is its own chunk: a customer opening a gallery downloads the
// gallery, not the studio app.
export const router = createBrowserRouter([
  {
    element: <Root />,
    errorElement: <RouteError />,
    HydrateFallback: PageLoading,
    children: [
      {
        lazy: () => import('./components/Layouts').then((m) => ({ Component: m.PublicLayout })),
        children: [
          {
            index: true,
            lazy: () => import('./screens/Landing').then((m) => ({ Component: m.Landing })),
          },
          {
            path: 'masuk',
            lazy: () => import('./screens/Auth').then((m) => ({ Component: m.SignIn })),
          },
          {
            path: 'daftar',
            lazy: () => import('./screens/Auth').then((m) => ({ Component: m.SignUp })),
          },
          {
            path: '*',
            lazy: () => import('./screens/NotFound').then((m) => ({ Component: m.NotFound })),
          },
        ],
      },
      {
        path: 'mulai',
        lazy: () => import('./components/Layouts').then((m) => ({ Component: m.OnboardingLayout })),
        children: [
          {
            index: true,
            lazy: () => import('./screens/Onboarding').then((m) => ({ Component: m.Onboarding })),
          },
        ],
      },
      {
        path: 'studio',
        lazy: () => import('./components/Layouts').then((m) => ({ Component: m.StudioLayout })),
        children: [
          {
            index: true,
            lazy: () =>
              import('./screens/studio/Dashboard').then((m) => ({ Component: m.Dashboard })),
          },
          {
            path: 'sesi',
            lazy: () =>
              import('./screens/studio/Sessions').then((m) => ({ Component: m.Sessions })),
          },
          {
            path: 'sesi/:id',
            lazy: () =>
              import('./screens/studio/SessionDetail').then((m) => ({
                Component: m.SessionDetailScreen,
              })),
          },
          {
            path: 'paket',
            lazy: () =>
              import('./screens/studio/Packages').then((m) => ({ Component: m.Packages })),
          },
          {
            path: 'pengaturan',
            lazy: () =>
              import('./screens/studio/Settings').then((m) => ({ Component: m.Settings })),
          },
          {
            path: 'langganan',
            lazy: () => import('./screens/studio/Billing').then((m) => ({ Component: m.Billing })),
          },
          { path: 'billing', element: <BillingRedirect /> },
          {
            path: '*',
            lazy: () => import('./screens/NotFound').then((m) => ({ Component: m.StudioNotFound })),
          },
        ],
      },
      {
        path: 'b/:slug',
        lazy: () => import('./screens/Booking').then((m) => ({ Component: m.Booking })),
      },
      {
        path: 'g/:code',
        lazy: () => import('./screens/Gallery').then((m) => ({ Component: m.GalleryScreen })),
      },
      {
        path: 'contoh',
        lazy: () => import('./screens/Demo').then((m) => ({ Component: m.Demo })),
      },
    ],
  },
]);
