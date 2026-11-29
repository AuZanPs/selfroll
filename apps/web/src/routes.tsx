import { createBrowserRouter } from 'react-router';
import { Root } from './components/Root';
import { PageLoading } from './components/Spinner';
import { RouteError } from './components/RouteError';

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
            path: 'login',
            lazy: () => import('./screens/Auth').then((m) => ({ Component: m.SignIn })),
          },
          {
            path: 'signup',
            lazy: () => import('./screens/Auth').then((m) => ({ Component: m.SignUp })),
          },
          {
            path: 'forgot-password',
            lazy: () => import('./screens/Auth').then((m) => ({ Component: m.ForgotPassword })),
          },
          {
            path: 'reset-password',
            lazy: () => import('./screens/Auth').then((m) => ({ Component: m.ResetPassword })),
          },
          {
            path: 'terms',
            lazy: () => import('./screens/Legal').then((m) => ({ Component: m.Terms })),
          },
          {
            path: 'privacy',
            lazy: () => import('./screens/Legal').then((m) => ({ Component: m.Privacy })),
          },
          {
            path: 'refunds',
            lazy: () => import('./screens/Legal').then((m) => ({ Component: m.Refunds })),
          },
          {
            path: '*',
            lazy: () => import('./screens/NotFound').then((m) => ({ Component: m.NotFound })),
          },
        ],
      },
      {
        path: 'start',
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
            path: 'sessions',
            lazy: () =>
              import('./screens/studio/Sessions').then((m) => ({ Component: m.Sessions })),
          },
          {
            path: 'sessions/:id',
            lazy: () =>
              import('./screens/studio/SessionDetail').then((m) => ({
                Component: m.SessionDetailScreen,
              })),
          },
          {
            path: 'packages',
            lazy: () =>
              import('./screens/studio/Packages').then((m) => ({ Component: m.Packages })),
          },
          {
            path: 'settings',
            lazy: () =>
              import('./screens/studio/Settings').then((m) => ({ Component: m.Settings })),
          },
          {
            path: 'billing',
            lazy: () => import('./screens/studio/Billing').then((m) => ({ Component: m.Billing })),
          },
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
        path: 'example',
        lazy: () => import('./screens/Demo').then((m) => ({ Component: m.Demo })),
      },
    ],
  },
]);
