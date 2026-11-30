import { z } from 'astro/zod';
import raw from '../content/site.json';

// Empty string means "not set yet": the matching button stays hidden.
const optionalUrl = z.union([z.literal(''), z.url()]);
const optionalLink = z.union([
  z.literal(''),
  z.url(),
  z.string().regex(/^\/\S*$/, 'Use a full URL or a /path'),
]);

const hostedGame = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/, 'Game ids are lowercase words joined by hyphens'),
  kind: z.literal('hosted'),
  title: z.string().min(1),
  src: z.string().regex(/^\/games\/[a-z0-9-]+\/$/, 'Hosted games live at /games/<id>/'),
  meta: z.string().min(1),
});
const nativeGame = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  kind: z.literal('native'),
  title: z.string().min(1),
  meta: z.string().min(1),
});

const percent = z.number().min(0).max(100);

export const siteSchema = z.object({
  _confirm: z.array(z.string()).optional(),
  siteUrl: z.url(),
  contact: z.object({
    email: z.union([z.literal(''), z.email()]),
    linkedin: optionalUrl,
    cv: optionalLink,
  }),
  games: z
    .array(z.discriminatedUnion('kind', [hostedGame, nativeGame]))
    .min(1)
    .refine((games) => new Set(games.map((g) => g.id)).size === games.length, 'Each game needs a unique id')
    .refine(
      (games) => games.every((g) => g.kind !== 'hosted' || g.src === `/games/${g.id}/`),
      "A hosted game's src must be /games/<its id>/",
    ),
  bestXI: z.object({
    title: z.string().min(1).default('My XI'),
    formation: z.string().regex(/^\d(-\d){2,4}$/, 'Formation looks like 4-3-3'),
    players: z
      .array(z.object({ pos: z.string().min(1).max(3), x: percent, y: percent, name: z.string() }))
      .length(11, 'The XI needs exactly 11 players'),
    // The dugout and the bench. Each shows under the pitch once it's set.
    coach: z.string().default(''),
    assistant: z.string().default(''),
    subs: z.array(z.string().min(1)).default([]),
  }),
  channel: z.object({ name: z.string().min(1), blurb: z.string().min(1), url: optionalUrl }),
});

export type Site = z.infer<typeof siteSchema>;
export type Game = Site['games'][number];
export type HostedGame = Extract<Game, { kind: 'hosted' }>;

const parsed = siteSchema.safeParse(raw);
if (!parsed.success) {
  throw new Error(`src/content/site.json is invalid:\n${z.prettifyError(parsed.error)}`);
}
export const site: Site = parsed.data;

// Profiles for the Person JSON-LD: the professional contact links only. The
// fan channel stays out, keeping the personal side apart from the profile.
export const sameAs = [site.contact.linkedin].filter(Boolean);
