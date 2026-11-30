// Builds the CV PDF from src/content/cv.json, the same data the /cv/ page renders.
//
//   pnpm cv                                  -> public/cv.pdf (public: no phone, no referees)
//   pnpm cv --private me.json --out full.pdf -> adds { "phone": "...", "referees": "..." } from me.json
//   pnpm cv --html out.html                  -> also writes the HTML (handy for Word: pandoc out.html -o cv.docx)
//
// Keep me.json out of the repo: it holds the phone number.
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const arg = (name) => {
  const i = process.argv.indexOf(name);
  return i > -1 ? process.argv[i + 1] : undefined;
};
const cv = JSON.parse(readFileSync(new URL('../src/content/cv.json', import.meta.url), 'utf8'));
const site = JSON.parse(readFileSync(new URL('../src/content/site.json', import.meta.url), 'utf8'));
const priv = arg('--private') ? JSON.parse(readFileSync(arg('--private'), 'utf8')) : {};
const out = arg('--out') ?? new URL('../public/cv.pdf', import.meta.url).pathname;

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const inline = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
const months = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
const fm = (ym) => `${months[Number(ym.slice(5)) - 1]} ${ym.slice(0, 4)}`;
const { email, linkedin } = site.contact;

const contact = [
  esc(cv.location),
  priv.phone && esc(priv.phone),
  email && `<a href="mailto:${email}">${email}</a>`,
  linkedin && `<a href="${linkedin}">LinkedIn</a>`,
  `<a href="${site.siteUrl}/cv/">${site.siteUrl.replace(/^https?:\/\//, '')}/cv</a>`,
].filter(Boolean);

const role = (r) => `<div class="role${r.end ? '' : ' now'}">
  <div class="rh"><h3>${esc(r.title)}</h3><p class="date">${fm(r.start)} – ${r.end ? fm(r.end) : 'Present'}</p></div>
  <p class="org">${esc(r.org)} · ${esc(r.place)}</p>
  <ul>${r.bullets.map((b) => `<li>${inline(b)}</li>`).join('')}</ul></div>`;

const html = `<!doctype html><html lang="en-GB"><head><meta charset="utf-8">
<title>${esc(cv.name)} CV</title><style>
@page { size: A4; margin: 13mm 14mm 12mm; }
* { box-sizing: border-box; }
body { font-family: Arial, Helvetica, sans-serif; color: #1b2127; font-size: 9.5pt; line-height: 1.42; margin: 0; }
a { color: #00529f; text-decoration: none; }
header { border-left: 4pt solid #febe10; padding-left: 10pt; }
h1 { font-size: 22pt; letter-spacing: .02em; margin: 0; color: #1b232a; text-transform: uppercase; }
.head { margin: 2pt 0 3pt; font-size: 11pt; font-weight: 700; color: #00529f; }
.contact { margin: 0; color: #3a434a; } .contact span + span::before { content: "  ·  "; color: #9aa1a7; white-space: pre; }
.stats { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6pt; margin: 11pt 0 2pt; }
.stats div { background: #f2f3f4; border-radius: 4pt; padding: 6pt 8pt; }
.stats b { display: block; font-size: 15pt; color: #1b232a; line-height: 1.1; }
.stats div:first-child b { color: #00529f; }
.stats span { font-size: 8pt; color: #3a434a; }
h2 { font-size: 9.5pt; text-transform: uppercase; letter-spacing: .12em; color: #00529f; border-bottom: 1px solid #c9ced3; padding-bottom: 2pt; margin: 11pt 0 6pt; }
p { margin: 0 0 3pt; }
.role { margin-bottom: 7pt; break-inside: avoid; }
.rh { display: flex; justify-content: space-between; gap: 12pt; align-items: baseline; }
h3 { font-size: 10.2pt; margin: 0; }
.org { margin: 0; color: #3a434a; font-style: italic; }
.date { margin: 0; white-space: nowrap; color: #3a434a; font-weight: 700; }
.now .date { color: #00529f; }
ul { margin: 2pt 0 0; padding-left: 12pt; } li { margin: 1.2pt 0; }
.grid { display: grid; grid-template-columns: 1fr 1fr; gap: 2pt 18pt; }
.edu p { display: flex; justify-content: space-between; gap: 10pt; }
</style></head><body>
<header><h1>${esc(cv.name)}</h1><p class="head">${esc(cv.headline)}</p>
<p class="contact">${contact.map((c) => `<span>${c}</span>`).join('')}</p></header>
<div class="stats">${cv.highlights.map((h) => `<div><b>${esc(h.value)}</b><span>${esc(h.label)}</span></div>`).join('')}</div>
<h2>Profile</h2><p>${inline(cv.summary)}</p>
<h2>Experience</h2>${cv.roles.map(role).join('')}
<h2>Skills</h2><div class="grid">${cv.skills.map((s) => `<p><b>${esc(s.group)}:</b> ${s.items.map(esc).join(', ')}</p>`).join('')}</div>
<h2>Education</h2><div class="edu">${cv.education.map((e) => `<p><span><b>${esc(e.award)}</b>, ${esc(e.school)}</span><span>${esc(e.years)}</span></p>`).join('')}</div>
<h2>Languages &amp; interests</h2><div class="grid">
<p><b>Languages:</b> ${['Fluent', 'Basic']
  .map(
    (l) =>
      cv.languages
        .filter((x) => x.level === l)
        .map((x) => x.name)
        .join(', ') + ` (${l.toLowerCase()})`,
  )
  .join('; ')}</p>
<p><b>Interests:</b> ${esc(cv.interests)}</p></div>
<h2>References</h2><p>${priv.referees ? esc(priv.referees) : 'Available on request.'}</p>
</body></html>`;

if (arg('--html')) writeFileSync(arg('--html'), html);
const browser = await chromium.launch(
  process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {},
);
const page = await browser.newPage();
await page.setContent(html, { waitUntil: 'load' });
await page.pdf({ path: out, format: 'A4', preferCSSPageSize: true, printBackground: true });
await browser.close();
console.log(`Wrote ${out}`);
