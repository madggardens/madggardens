import { defineConfig } from 'nitro';

const scriptSource =
  process.env.NODE_ENV === 'production'
    ? "script-src 'self' 'sha256-FjKx7xr1rv+tugSdM0OIXvHuPlFZcom81GN8I6ZYq0w=' https://www.googletagmanager.com"
    : "script-src 'self' 'unsafe-inline' https://www.googletagmanager.com";

export default defineConfig({
  serverDir: './server',
  routeRules: {
    '/api/**': {
      headers: {
        'x-robots-tag': 'noindex, nofollow',
      },
    },
    '/admin/**': {
      headers: {
        'x-robots-tag': 'noindex, nofollow',
      },
    },
    '/cuenta': {
      headers: {
        'x-robots-tag': 'noindex, nofollow',
      },
    },
    '/gardens/**': {
      headers: {
        'x-robots-tag': 'noindex, nofollow',
      },
    },
    '/suggestions/**': {
      headers: {
        'x-robots-tag': 'noindex, nofollow',
      },
    },
    '/sugerencias': {
      headers: {
        'x-robots-tag': 'noindex, nofollow',
      },
    },
    '/**': {
      headers: {
        'content-security-policy': `default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; ${scriptSource}; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https: http:; connect-src 'self' https: http://127.0.0.1:* ws://127.0.0.1:*; font-src 'self' data:`,
        'cross-origin-opener-policy': 'same-origin',
        'permissions-policy': 'camera=(self), microphone=(), geolocation=(self)',
        'referrer-policy': 'strict-origin-when-cross-origin',
        'x-content-type-options': 'nosniff',
        'x-frame-options': 'DENY',
      },
    },
  },
});
