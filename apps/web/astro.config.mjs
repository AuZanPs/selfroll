import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';

/**
 * The app shell mounts React from a plain module script rather than an
 * island, because an island's inline loader would break `script-src 'self'`.
 * In dev that means two things Astro does not do for us:
 * - install React Fast Refresh's preamble (Astro only adds it for islands);
 * - mirror the Worker's SPA fallback (`not_found_handling =
 *   "single-page-application"`): a page navigation that matches no file gets
 *   the shell, and React Router takes it from there.
 */
const spaShell = {
  name: 'selfroll:spa-shell',
  hooks: {
    'astro:config:setup': ({ command, injectScript }) => {
      if (command !== 'dev') return;
      injectScript(
        'page',
        `import { injectIntoGlobalHook } from "/@react-refresh";
injectIntoGlobalHook(window);
window.$RefreshReg$ = () => {};
window.$RefreshSig$ = () => (type) => type;`,
      );
    },
    'astro:server:setup': ({ server }) => {
      server.middlewares.use((req, _res, next) => {
        const path = (req.url ?? '/').split('?')[0] ?? '/';
        const isPage =
          req.headers.accept?.includes('text/html') &&
          !path.includes('.') &&
          !path.startsWith('/api/');
        if (isPage && path !== '/') req.url = '/';
        next();
      });
    },
  },
};

// Static output into dist/, which the API Worker serves as assets
// (apps/api/wrangler.toml). No adapter.
export default defineConfig({
  output: 'static',
  integrations: [react(), spaShell],
  devToolbar: { enabled: false },
  server: { port: Number(process.env.PORT ?? 5173) },
  build: {
    // Keep every stylesheet a file, so the CSP never needs inline <style>.
    inlineStylesheets: 'never',
  },
  vite: {
    plugins: [tailwindcss()],
    envPrefix: ['PUBLIC_', 'VITE_'],
    resolve: {
      alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
    // Pre-bundle at startup; discovered lazily, these make the dev server
    // reload the page in the middle of a visit.
    optimizeDeps: {
      include: [
        'react',
        'react-dom/client',
        'react-router',
        '@tanstack/react-query',
        'better-auth/react',
        'motion/react',
        '@hugeicons/react',
        '@hugeicons/core-free-icons',
        'tailwind-merge',
        'tailwind-variants',
        'client-zip',
        'uqr',
      ],
    },
    server: {
      strictPort: true,
      // The Worker (apps/api, `wrangler dev`) answers the API in development.
      proxy: {
        '/api': { target: 'http://localhost:8787', changeOrigin: false },
      },
    },
    // Never inline scripts: public/_headers allows only `script-src 'self'`.
    build: { assetsInlineLimit: 0 },
  },
});
