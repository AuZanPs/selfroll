import { QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from 'react-router';
import { IconContext } from './components/icons';
import { queryClient } from './lib/query-client';
import { router } from './routes';

// Motion is left out of the shell on purpose: only the landing page and the
// theme switch animate, and each checks reduced motion itself, so a customer
// opening a gallery never downloads the animation library.
export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <IconContext.Provider value={{ size: '1.25em', strokeWidth: 1.75 }}>
        <RouterProvider router={router} />
      </IconContext.Provider>
    </QueryClientProvider>
  );
}
