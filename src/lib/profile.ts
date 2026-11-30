import { z } from 'astro/zod';
import raw from '../content/profile.json';

const month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Use YYYY-MM, like 2026-02');

const profileSchema = z.strictObject({
  about: z.strictObject({
    lead: z.string().min(1),
    paragraphs: z.array(z.string().min(1)).min(1),
    card: z.strictObject({
      role: z.string().min(1),
      facts: z.array(z.strictObject({ label: z.string().min(1), value: z.string().min(1) })).min(1),
    }),
  }),
  work: z.strictObject({
    roles: z
      .array(
        z.strictObject({
          title: z.string().min(1),
          org: z.string().min(1),
          start: month,
          end: month.nullable(),
          desc: z.string().min(1),
        }),
      )
      .min(1),
    before: z.string().min(1),
    education: z.array(z.strictObject({ school: z.string().min(1), detail: z.string() })),
  }),
});

const parsed = profileSchema.safeParse(raw);
if (!parsed.success) {
  throw new Error(`src/content/profile.json is invalid:\n${z.prettifyError(parsed.error)}`);
}
export const profile = parsed.data;

const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** "2026-02" becomes "Feb 2026". */
export function formatMonth(ym: string): string {
  const [y, m] = ym.split('-');
  return `${months[Number(m) - 1]} ${y}`;
}
