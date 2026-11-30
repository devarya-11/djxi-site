// Measures how wide Archivo sets the hero lines and body copy compared with
// the local fallback fonts, and prints size-adjust values for fonts.css.
// Run after a build, with the preview server up:
//   node scripts/measure-fallbacks.ts http://localhost:4321
// Ascent and descent overrides are the font's metrics divided by size-adjust
// (Archivo: 878 and 210 per 1000; Newsreader: 1470 and 530 per 2000).
import { chromium } from '@playwright/test';
import { readdirSync } from 'node:fs';

const base = process.argv[2] ?? 'http://localhost:4321';
const files = readdirSync('dist/_astro');
const font = files.find((f) => f.startsWith('archivo-latin-wdth'));
const serif = files.find((f) => f.startsWith('newsreader-latin-wght-normal'));
const body =
  'At Netcore Cloud I lead AMP for Email: interactive emails people can browse, book and pay in without leaving the inbox. Product and growth lead in Mumbai.';

const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto(`${base}/robots.txt`);
const result = await page.evaluate(
  async ({ url, serifUrl, body }) => {
    const archivo = new FontFace('Probe', `url(${url})`, { weight: '100 900', stretch: '62% 125%' });
    const newsreader = new FontFace('ProbeSerif', `url(${serifUrl})`, { weight: '200 800' });
    await Promise.all([archivo.load(), newsreader.load()]);
    document.fonts.add(archivo);
    document.fonts.add(newsreader);
    const width = (family: string, text: string, css: string) => {
      const s = document.createElement('span');
      s.style.cssText = `position:absolute;white-space:nowrap;font-size:100px;font-family:${family};${css}`;
      s.textContent = text;
      document.body.append(s);
      const w = s.getBoundingClientRect().width;
      s.remove();
      return w;
    };
    const cases = {
      l1: ['Devarya', 'font-weight:900;font-stretch:125%;letter-spacing:-.035em', "'Arial Black', Arial"],
      l2: [
        'Jhunjhunwala',
        'font-weight:800;font-stretch:72%;letter-spacing:-.015em',
        "'Arial Narrow', Arial",
      ],
      body: [body, 'font-weight:400', 'Arial'],
      serif: [body, 'font-weight:400', 'Georgia'],
    } as const;
    const out: Record<string, number> = {};
    for (const [key, [text, css, local]] of Object.entries(cases)) {
      out[key] = width(key === 'serif' ? 'ProbeSerif' : 'Probe', text, css) / width(local, text, css);
    }
    return out;
  },
  { url: `/_astro/${font}`, serifUrl: `/_astro/${serif}`, body },
);
await browser.close();
for (const [k, v] of Object.entries(result)) console.log(`${k}: size-adjust ${(v * 100).toFixed(2)}%`);
