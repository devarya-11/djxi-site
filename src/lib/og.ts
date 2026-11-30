// Share images (1200×630 PNG), rendered at build time with Satori and resvg.
// Satori can't drive variable-font axes, so the Fontsource Archivo file is
// pinned to static instances (width and weight) with HarfBuzz first.

import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import subsetFont from 'subset-font';

type Node = { type: string; props: { style?: Record<string, unknown>; children?: Child | Child[] } };
type Child = Node | string;

const W = 1200;
const H = 630;
const PAD = 72;
const GOLD = '#D4AF37';

// Printable ASCII plus the typographic marks the copy uses.
const GLYPHS = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join('') + '‘’“”–—…₹éáíóúñ';

let source: Promise<Buffer> | undefined;
const archivo = () =>
  (source ??= Promise.all(
    ['archivo-latin-wdth-normal.woff2', 'archivo-latin-ext-wdth-normal.woff2'].map((f) =>
      readFile(resolve('node_modules/@fontsource-variable/archivo/files', f)),
    ),
  ).then(([latin]) => latin!));

const instances = new Map<string, Promise<Buffer>>();
function instance(wght: number, wdth: number) {
  const key = `${wght}/${wdth}`;
  if (!instances.has(key)) {
    instances.set(
      key,
      archivo().then((buf) =>
        subsetFont(buf, GLYPHS, { targetFormat: 'truetype', variationAxes: { wght, wdth } }),
      ),
    );
  }
  return instances.get(key)!;
}

async function fonts() {
  const [expanded, condensed, title, body, bodyBold] = await Promise.all([
    instance(900, 125),
    instance(800, 72),
    instance(800, 110),
    instance(500, 100),
    instance(700, 100),
  ]);
  return [
    { name: 'Expanded', data: expanded, weight: 900 as const, style: 'normal' as const },
    { name: 'Condensed', data: condensed, weight: 800 as const, style: 'normal' as const },
    { name: 'Title', data: title, weight: 800 as const, style: 'normal' as const },
    { name: 'Body', data: body, weight: 500 as const, style: 'normal' as const },
    { name: 'Body', data: bodyBold, weight: 700 as const, style: 'normal' as const },
  ];
}

const el = (style: Record<string, unknown>, children?: Child | Child[]): Node => ({
  type: 'div',
  props: { style: { display: 'flex', ...style }, children },
});

// Satori sizes a padded box as content-box, so the background sits on the
// root and the margins come from an inner box of explicit size.
const frame = (background: Record<string, unknown>, children: Child[]) =>
  el({ width: W, height: H, color: '#fff', ...background }, [
    el(
      {
        width: W - PAD * 2,
        height: H - PAD * 2,
        margin: PAD,
        flexDirection: 'column',
        justifyContent: 'space-between',
      },
      children,
    ),
  ]);

const mark = (size: number) =>
  el(
    { fontFamily: 'Expanded', fontWeight: 900, fontSize: size, color: GOLD, letterSpacing: -0.02 * size },
    'DJXI',
  );

async function render(tree: Node) {
  const svg = await satori(tree as unknown as Parameters<typeof satori>[0], {
    width: W,
    height: H,
    fonts: await fonts(),
  });
  return new Resvg(svg, { fitTo: { mode: 'width', value: W } }).render().asPng();
}

// Width-to-size ratios of each name line, measured in the browser at the
// hero's tracking (-0.035em and -0.015em).
const NAME_RATIO = { first: 5.12, last: 5.21 };

export function homeImage() {
  const width = W - PAD * 2;
  const first = width / NAME_RATIO.first;
  const last = width / NAME_RATIO.last;
  return render(
    frame(
      {
        backgroundColor: '#28323A',
        backgroundImage:
          'radial-gradient(circle at 85% 0%, rgba(142,146,150,0.45) 0%, rgba(142,146,150,0) 55%), linear-gradient(180deg, #36424B 0%, #1B232A 100%)',
        color: '#8F9396',
      },
      [
        mark(44),
        el({ flexDirection: 'column' }, [
          el(
            {
              fontFamily: 'Expanded',
              fontWeight: 900,
              fontSize: first,
              lineHeight: 0.86,
              letterSpacing: -0.035 * first,
            },
            'Devarya',
          ),
          el(
            {
              fontFamily: 'Condensed',
              fontWeight: 800,
              fontSize: last,
              lineHeight: 0.86,
              letterSpacing: -0.015 * last,
            },
            'Jhunjhunwala',
          ),
        ]),
      ],
    ),
  );
}

export function postImage(post: { title: string; category: string }) {
  const size = post.title.length > 44 ? 64 : 80;
  return render(
    frame(
      {
        backgroundColor: '#1B232A',
        backgroundImage:
          'radial-gradient(circle at 50% 0%, rgba(110,113,116,0.5) 0%, rgba(110,113,116,0) 60%)',
      },
      [
        el({ justifyContent: 'space-between', alignItems: 'center', width: '100%' }, [
          el({ fontFamily: 'Body', fontWeight: 700, fontSize: 30, color: '#CBCED0' }, 'Real Madrid Room'),
          mark(36),
        ]),
        el({ flexDirection: 'column' }, [
          el(
            { fontFamily: 'Body', fontWeight: 700, fontSize: 32, color: GOLD, marginBottom: 18 },
            post.category,
          ),
          el(
            {
              fontFamily: 'Title',
              fontWeight: 800,
              fontSize: size,
              lineHeight: 1.02,
              letterSpacing: -0.025 * size,
            },
            post.title,
          ),
          el(
            { fontFamily: 'Body', fontWeight: 500, fontSize: 30, color: '#CBCED0', marginTop: 28 },
            'Devarya Jhunjhunwala',
          ),
        ]),
      ],
    ),
  );
}
