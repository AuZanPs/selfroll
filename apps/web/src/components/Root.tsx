import { Outlet, ScrollRestoration } from 'react-router';
import { Toaster } from './ui/Toast';

/** Every route: scroll memory and the toast region. */
export function Root() {
  return (
    <>
      <ScrollRestoration />
      <Outlet />
      <Toaster />
    </>
  );
}
