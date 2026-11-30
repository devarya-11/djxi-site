// @ts-check
import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import site from './src/content/site.json' with { type: 'json' };

export default defineConfig({
  site: site.siteUrl,
  output: 'static',
  build: { format: 'directory', inlineStylesheets: 'always' },
  prefetch: false,
  markdown: { syntaxHighlight: false },
  devToolbar: { enabled: false },
  // Never inline fonts as data: URLs; the CSP only allows fonts from 'self'.
  vite: { build: { assetsInlineLimit: (file) => (file.endsWith('.woff2') ? false : undefined) } },
  integrations: [mdx(), sitemap({ filter: (page) => !/\/404\/?$/.test(page) })],
  security: {
    // The main site's CSP. Astro adds script and style hashes to these and
    // writes a <meta> tag into every page. frame-ancestors can't live in a
    // meta tag, so public/_headers sets it.
    csp: {
      directives: [
        "default-src 'self'",
        "img-src 'self' data:",
        "font-src 'self'",
        "connect-src 'self'",
        "frame-src 'self' https:",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
      ],
      styleDirective: {
        // Inline style attributes only (card offsets, pitch positions). Style
        // elements stay hash-locked.
        resources: [
          { resource: "'self'", kind: 'element' },
          { resource: "'unsafe-inline'", kind: 'attribute' },
        ],
      },
    },
  },
});
