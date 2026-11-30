import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const webUrl = z.url({ protocol: /^https?$/, error: 'Use a full http(s) URL' });

const projects = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/projects' }),
  schema: z.strictObject({
    title: z.string().min(1),
    // Netcore, Prashnam, Personal, or any other organisation name.
    org: z.string().min(1),
    status: z.enum(['live', 'building', 'internal']),
    desc: z.string().min(1).optional(),
    url: webUrl.optional(),
    embedUrl: webUrl.optional(),
    order: z.number().int(),
  }),
});

// Test builds (DJXI_FIXTURES=1) also load a published placeholder post so the
// article page and reader dialog can be tested. Production builds never do.
const withFixtures = process.env.DJXI_FIXTURES === '1';

const posts = defineCollection({
  loader: glob({
    base: '.',
    pattern: withFixtures
      ? ['src/content/posts/*.mdx', 'tests/fixtures/posts/*.mdx']
      : 'src/content/posts/*.mdx',
    generateId: ({ entry }) => entry.replace(/^.*\//, '').replace(/\.mdx$/, ''),
  }),
  schema: z
    .strictObject({
      title: z.string().min(1),
      category: z.string().min(1),
      excerpt: z.string().min(1),
      readMinutes: z.number().int().positive(),
      date: z.coerce.date().optional(),
      draft: z.boolean(),
      // Optional tiebreak for posts without a date, lowest first.
      order: z.number().int().optional(),
    })
    .refine((p) => p.draft || p.date, {
      message: 'A published post (draft: false) needs a date, like 2026-12-01',
      path: ['date'],
    }),
});

export const collections = { projects, posts };
