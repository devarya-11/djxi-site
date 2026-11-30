import { z } from 'astro/zod';
import raw from '../content/lab.json';

const text = z.string().min(1);

const labSchema = z.strictObject({
  title: text,
  intro: text,
  ideas: z
    .array(
      z.strictObject({
        id: z.string().regex(/^[a-z0-9-]+$/, 'Ids are lowercase words joined by hyphens'),
        title: text,
        tags: z.array(text),
        status: z.enum(['Idea', 'Building', 'Demo']),
        summary: text,
        how: z.string(),
        // Prompts for the write-up: what the idea would change. Optional.
        questions: z.array(text),
        // A video file in public/, like /lab/rule-lab.mp4. Empty shows the "coming soon" frame.
        video: z.union([
          z.literal(''),
          z.string().regex(/^\/\S+\.(mp4|webm)$/, 'Use a /path to an .mp4 or .webm'),
        ]),
        // A link out, for example a YouTube video or a live demo. Optional.
        link: z.union([z.literal(''), z.url({ protocol: /^https$/ })]),
      }),
    )
    .min(1),
});

const parsed = labSchema.safeParse(raw);
if (!parsed.success) {
  throw new Error(`src/content/lab.json is invalid:\n${z.prettifyError(parsed.error)}`);
}
export const lab = parsed.data;
