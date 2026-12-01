# DJXI

The personal site of Devarya Jhunjhunwala: work, projects, three playable games and the Real Madrid Room. A static Astro build with no UI framework and about 14 KB of JavaScript (gzipped).

To change words, projects, posts or links, see [CONTENT.md](CONTENT.md). You won't need to touch layout code.

## Run it

You need Node 26 (the current LTS) and pnpm 12.

```bash
nvm use
```

```bash
npm install -g pnpm@12.18.0
```

```bash
pnpm install
```

```bash
pnpm dev
```

Then open http://localhost:4321.

| Command                      | What it does                                                |
| ---------------------------- | ----------------------------------------------------------- |
| `pnpm dev`                   | Local server with live reload                               |
| `pnpm build`                 | Production build into `dist/`                               |
| `pnpm preview`               | Serves `dist/` as it will run in production                 |
| `pnpm check`                 | TypeScript and Astro type check                             |
| `pnpm lint`                  | ESLint and the Prettier check                               |
| `pnpm format`                | Rewrites files in house style                               |
| `pnpm test`                  | Builds a test version and runs every Playwright test        |
| `pnpm test:update-snapshots` | Re-renders the visual baselines for this machine's platform |
| `pnpm lighthouse`            | Builds and runs Lighthouse CI against the budgets           |

The CSP and the security headers only apply to a production build, so check them with `pnpm build` and `pnpm preview`, not `pnpm dev`.

## How it's put together

- `src/content/` holds everything editable. Each file is validated with a zod schema at build time.
- `src/pages/` has one page per nav tab: `/about/`, `/work/`, `/projects/`, `/play/` (Games), `/room/` and `/contact/`. The homepage is the entrance, the hero and a contents list linking to each page. `src/lib/pages.ts` sets the order, which the nav, the contents list, the footer and each page's "Next" link all follow. Games live at `/play/` because `/games/` holds the game builds and their own headers.
- The homepage entrance is the tunnel walk-out: about four seconds, first person, out of the players' tunnel onto a floodlit pitch, ending in a floodlight flare that clears to the hero. `src/scripts/walkout.ts` draws it on a canvas, with no images or libraries.
  - It plays on every visit to the homepage, including a click on the DJXI mark. Add `?nointro` to the address to skip it.
  - It never plays with reduced motion, when arriving on a `#section` link, or on any page but the homepage.
  - Any key, click, tap or scroll skips it, and so does the Skip intro button.
  - It doesn't move the LCP: the canvas only starts drawing once the page has loaded and the fonts are ready.
  - It's photographic: two generated stills (`public/walkout/tunnel*.avif` and `pitch*.avif`, about 80 KB for the big pair, 30 KB for the small) zoom and cross-fade along the same camera path. They come from `scripts/walkout-art.mjs`, run by the manual **Walk-out art** workflow with the `REPLICATE_API_TOKEN` secret. Without AVIF, or if the photos aren't in by the start, the drawn stadium plays instead. Until then the overlay shows a still CSS glow at the end of the tunnel. The name waits in its masks and rises as the flare clears.
- `src/components/` holds one Astro component per section. Games live in `src/components/games/<id>/`.
- `src/scripts/` holds the small client modules: name fit, ball and goal, shader (in a Web Worker), tabs, hosted games, penalty game, dialogs, project filter and nav.
- `src/styles/` holds the design tokens, fonts and base styles.
- `public/games/<id>/index.html` holds the two game builds, served unchanged. Nothing downloads until someone presses Play.
- `src/pages/og/` renders the share images at build time.

## Tests

`pnpm test` builds with `DJXI_FIXTURES=1`, which adds one placeholder post so the article page and reader can be tested. Production builds never include it, and CI checks that.

The suite covers:

- the walk-out (every homepage visit, skipping, reduced motion, section links), each page and its nav marker, and the next-page links
- hero fit
- the ball and goal
- nav and the mobile menu
- the project filter
- dead links
- games and tabs, including the network check that no game loads before Play
- the penalty game
- the Real Madrid Room and RSS
- identity rules
- axe at four widths with and without reduced motion
- the size budgets
- the real `_headers` rules replayed with zero CSP violations

Visual baselines are kept per platform, because macOS and Linux render text differently. The repo has the macOS set. To add the Linux set that CI compares against:

1. In GitHub, open Actions, then CI, then Run workflow, and tick "Render Linux visual baselines".
2. Download the `linux-visual-baselines` artifact from that run.
3. Put the PNG files in `tests/__snapshots__/visual.spec.ts/` and commit them.

Until then, CI skips the visual tests and says why.

## Budgets

Measured with Lighthouse on the mobile preset (simulated slow 4G, mid-tier CPU) and enforced in CI by `lighthouserc.cjs`. The JS, CSS and first-load limits are also checked by `tests/budgets.spec.ts`.

| Budget                                          | Target        | Last local run (median of 3) |
| ----------------------------------------------- | ------------- | ---------------------------- |
| Performance, Accessibility, Best Practices, SEO | 98 or more    | 100, 100, 100, 100           |
| Largest Contentful Paint                        | under 1.8 s   | 1.66 s                       |
| Cumulative Layout Shift                         | under 0.02    | 0.017                        |
| Total Blocking Time                             | under 100 ms  | 60 ms                        |
| JS (gzipped)                                    | 25 KB or less | about 14 KB                  |
| CSS (gzipped)                                   | 20 KB or less | about 7 KB                   |
| First load                                      | under 250 KB  | about 81 KB                  |

What keeps these numbers down:

- **The hero is the name alone**, in nardo grey on royal blue. The contour-field shader (shader-core.ts) draws hairline contour lines around a gold eclipse ring, and the pointer pulls them into rings. The CSS behind it draws the same ring as the fallback. It renders at 0.75 of CSS pixels and pauses off screen.
- **First load fetches two small Archivo files:** a 52 KB core subset with the characters the copy uses, and a 1.7 KB file holding only ₹. `pnpm fonts` rebuilds both from the Fontsource files. The full Fontsource files stay declared as fallbacks, so any other character still renders in Archivo; it just costs the bigger download when it first appears.
- **Newsreader waits:** the poster card labels switch to it once the card fan nears the viewport.
- **The shader runs in a Web Worker** and starts after the page has loaded.

Local Lighthouse numbers swing when the machine is busy. Another heavy process running alongside can push TBT and LCP well past the budget. CI asserts the median of three runs.

INP can't be measured in a lab page load; Total Blocking Time is the lab stand-in.

## Security headers

`public/_headers` uses Cloudflare Pages syntax, which Netlify also reads.

- **Main site:** Astro writes a hash-based CSP `<meta>` into every page, so no inline script runs unless its hash matches. `_headers` adds what a meta tag can't carry (`frame-ancestors 'self'`), plus `Referrer-Policy`, `X-Content-Type-Options` and `Permissions-Policy`.
- **`/games/*`:** a looser policy of its own, because the game builds use inline module scripts, Google Fonts, `data:` and `blob:` images, and Going Once fetches the Google Fonts CSS for its share cards. The game files aren't edited.
- **Caching:** hashed assets in `/_astro/` are cached for a year. Games are cached for an hour, so an update reaches people within that time.

## The CV

`src/content/cv.json` is the one source for the CV. The `/cv/` page renders it, and `pnpm cv` prints it to `public/cv.pdf` (no phone number or referees). For a private copy, run `pnpm cv --private me.json --out full.pdf`, where `me.json` holds `phone` and `referees` and stays out of the repo. Rebuild the PDF after every edit to `cv.json`.

## Deploy to Cloudflare Pages

Deploys run from GitHub Actions, after type-check, lint, build, Playwright and Lighthouse all pass. Nothing deploys until the two secrets below exist.

1. Push this repo to GitHub.
2. The first deploy creates a Pages project called `djxi` (live at `djxi.pages.dev`, or a suffixed name if that's taken). To use another name, add it as a GitHub Actions variable called `CLOUDFLARE_PROJECT`.
3. Create an API token under My Profile, then API Tokens, with the "Cloudflare Pages: Edit" permission.
4. In GitHub, open Settings, then Secrets and variables, then Actions, and add two secrets:
   - `CLOUDFLARE_API_TOKEN`: the token from step 3
   - `CLOUDFLARE_ACCOUNT_ID`: shown on the right of your Cloudflare dashboard home
5. From then on, every pull request gets its own preview URL (listed in the run summary), and every push to `main` deploys production. Manual runs from the Actions tab test only and never deploy, so to redeploy, push a commit.

## Connect your domain

1. In Cloudflare, open Workers & Pages, then `djxi`, then Custom domains, then "Set up a custom domain".
2. Enter the domain, for example `djxi.in` or `www.djxi.in`.
   - If the domain's DNS is already on Cloudflare, it adds the record for you.
   - If it's somewhere else, add a `CNAME` from `www` to `djxi-1z7.pages.dev` at your DNS provider. A bare domain (no `www`) needs its nameservers moved to Cloudflare first; Cloudflare shows the two nameservers to use.
3. Wait for the domain to show as Active. The certificate is issued automatically.
4. Set `siteUrl` in `src/content/site.json` to the domain, with `https://`, and push. Canonical URLs, share links, the sitemap, robots.txt and the RSS feed all read it.

## Before launch

Still open (also marked `[CONFIRM]` in the content files):

- Bodies for the three draft posts (the welcome post is published).
- A custom domain, later. The site runs on `https://djxi-1z7.pages.dev` for now (Cloudflare added the suffix because `djxi.pages.dev` was taken). If you buy djxi.in (Cloudflare doesn't sell .in, so use another registrar), connect it as above and change `siteUrl`.

Decided in November 2026:

- LinkedIn links to the profile from your CV.
- The Real Madrid Masala card links to the YouTube channel.
- Project descriptions stay general: no client, partner or product codenames.
- Netcore client names stay off the site.
- Analytics stay off.
- Email me buttons go to devaryaxi@gmail.com.
- World Twins is left off: it's now part of an Atrium project.
- The public CV at `public/cv.pdf` leaves out the phone number and the referees' names. The full version is in `CV's/`.

## Known issues

- **Back button in Going Once.** Once a game starts, Going Once re-adds its history entry when you press Back, to stop people leaving mid-auction. Inside the site's iframe that means Back doesn't leave the site while a game is open. Closing the game ends it. A proper fix belongs in the Going Once source.
- **Card art resolution.** The Going Once card art is 160 px, taken from the v3 reference. That's sharp at 1x and a little soft on 3x phones. The game's 256 px versions are a different, posterised style.
