// Lighthouse CI against the production build (pnpm build, no fixtures),
// mobile preset with simulated slow 4G and a mid-tier CPU. LHCI serves
// dist/ itself, with compression, like the CDN will.

const median = { aggregationMethod: 'median-run' };
const budgets = {
  'categories:performance': ['error', { minScore: 0.98, ...median }],
  'categories:accessibility': ['error', { minScore: 0.98, ...median }],
  'categories:best-practices': ['error', { minScore: 0.98, ...median }],
  'largest-contentful-paint': ['error', { maxNumericValue: 1800, ...median }],
  'cumulative-layout-shift': ['error', { maxNumericValue: 0.02, ...median }],
  // Lab stand-in for INP: a page can't respond in under 150ms while the
  // main thread is blocked. Navigation runs don't measure INP itself.
  'total-blocking-time': ['error', { maxNumericValue: 100, ...median }],
  'resource-summary:total:size': ['error', { maxNumericValue: 250 * 1024 }],
  'resource-summary:script:size': ['error', { maxNumericValue: 25 * 1024 }],
  'resource-summary:stylesheet:size': ['error', { maxNumericValue: 20 * 1024 }],
};

module.exports = {
  ci: {
    collect: {
      staticDistDir: './dist',
      url: ['http://localhost/', 'http://localhost/cv/', 'http://localhost/404.html'],
      numberOfRuns: 3,
      settings: {
        chromeFlags: '--no-sandbox',
        // The full-page screenshot resizes the viewport to the whole page,
        // which renders content-visibility sections that a visitor's first
        // load skips, and counts their fonts against the budget.
        disableFullPageScreenshot: true,
      },
    },
    assert: {
      assertMatrix: [
        {
          matchingUrlPattern: '^http://[^/]+/$',
          assertions: { ...budgets, 'categories:seo': ['error', { minScore: 0.98, ...median }] },
        },
        {
          // The 404 page is noindex on purpose, which Lighthouse's SEO score
          // counts against it.
          matchingUrlPattern: '404\\.html$',
          assertions: budgets,
        },
      ],
    },
    // Reports stay local (and become a CI artifact); nothing is published.
    upload: { target: 'filesystem', outputDir: '.lighthouseci/reports' },
  },
};
