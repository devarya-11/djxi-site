import { z } from 'astro/zod';
import raw from '../content/cv.json';

const month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Use YYYY-MM, like 2026-02');
const text = z.string().min(1);

const cvSchema = z.strictObject({
  name: text,
  headline: text,
  location: text,
  updated: month,
  summary: text,
  highlights: z.array(z.strictObject({ value: text, label: text })).max(4),
  roles: z
    .array(
      z.strictObject({
        title: text,
        org: text,
        place: text,
        start: month,
        end: month.nullable(),
        bullets: z.array(text).min(1),
      }),
    )
    .min(1),
  skills: z.array(z.strictObject({ group: text, items: z.array(text).min(1) })),
  education: z.array(z.strictObject({ award: text, school: text, years: text })),
  languages: z.array(z.strictObject({ name: text, level: z.enum(['Fluent', 'Basic']) })),
  interests: z.string(),
});

const parsed = cvSchema.safeParse(raw);
if (!parsed.success) {
  throw new Error(`src/content/cv.json is invalid:\n${z.prettifyError(parsed.error)}`);
}
export const cv = parsed.data;
export type Role = (typeof cv.roles)[number];

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** Escapes the text, then turns **this** into <b>this</b>. The only markup cv.json allows. */
export const inline = (s: string) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');

const toMonths = (ym: string) => {
  const [y, m] = ym.split('-').map(Number);
  return y! * 12 + (m! - 1);
};

/** Where each role sits on the career strip, as fractions of the whole span. */
export function strip(roles: Role[], now: string) {
  const first = Math.min(...roles.map((r) => toMonths(r.start)));
  const startYear = Math.floor(first / 12);
  const endMonths = toMonths(now) + 1;
  const endYear = Math.ceil(endMonths / 12);
  const span = endYear * 12 - startYear * 12;
  const years = Array.from({ length: endYear - startYear + 1 }, (_, i) => startYear + i);
  const bars = roles.map((r) => {
    const s = toMonths(r.start) - startYear * 12;
    const e = (r.end ? toMonths(r.end) + 1 : endMonths) - startYear * 12;
    return { left: s / span, width: Math.max(e - s, 1) / span };
  });
  return { years, bars, yearStep: 12 / span };
}
