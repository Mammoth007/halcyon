import { defineConfig } from 'vite';

// Strict Content-Security-Policy, injected for production builds only (dev server needs inline HMR).
const csp = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'", // Leaflet positions elements with inline styles
  "img-src 'self' data: blob: https://server.arcgisonline.com https://tilecache.rainviewer.com",
  "font-src 'self' data:",
  "connect-src 'self' https://api.open-meteo.com https://geocoding-api.open-meteo.com https://api.rainviewer.com",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

const cspPlugin = {
  name: 'inject-csp',
  apply: 'build',
  transformIndexHtml: (html) => html.replace('<head>', `<head>\n  <meta http-equiv="Content-Security-Policy" content="${csp}" />`),
};

export default defineConfig({ base: './', build: { outDir: 'dist' }, plugins: [cspPlugin] });
