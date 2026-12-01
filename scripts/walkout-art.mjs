// Generates candidate stills for the tunnel walk-out with Replicate, for DJ
// to pick from. Runs only in the "Walk-out art" GitHub workflow, which reads
// the key from the REPLICATE_API_TOKEN repository secret; the key never
// enters the repo or the site. Images land in previews/walkout/ on the
// walkout-previews branch, not on the live site.
//
// Prompts stay generic: no club, crest, kit, stadium name, text or people.

import { mkdir, writeFile } from 'node:fs/promises';

const token = process.env.REPLICATE_API_TOKEN?.trim();
if (!token) throw new Error('REPLICATE_API_TOKEN is not set.');

const MODEL = process.env.MODEL || 'black-forest-labs/flux-1.1-pro';
const SET = process.env.SET || 'realistic';
const sets = {
  // First pass: moody, stylised tunnels.
  mood: {
    base:
      'cinematic photograph, wide angle, no people, no text, no logos, no crests, no signage, ' +
      'deep royal blue shadows, warm metallic gold floodlight glow, light haze, 16:9',
    seeds: [11, 29],
    prompts: {
      'tunnel-classic':
        "an empty concrete players' tunnel under a football stadium at night, looking out to a brightly floodlit pitch at the end",
      'tunnel-steps':
        'low angle up a short flight of concrete steps at the end of a stadium tunnel, floodlight pouring in from above, fine mist',
      'tunnel-gunmetal':
        'a minimal architectural tunnel with brushed gunmetal walls and recessed strip lights, a bright opening of floodlit green grass at the far end',
      'stands-from-tunnel':
        'view from the mouth of a stadium tunnel onto a floodlit pitch, tiered stands blurred and dark beyond, glowing floodlight towers',
    },
  },
  // Second pass: a realistic walk-out into a huge modern Madrid-style
  // stadium at night, as three shots that follow the camera's path.
  realistic: {
    base:
      'photorealistic photograph, shot on a full-frame camera with a 24mm lens at eye height, natural night lighting, ' +
      'high detail, realistic materials, deep royal blue night sky, no text, no logos, no crests, no badges, ' +
      'no advertising boards with words, no recognisable people, 16:9',
    seeds: [7, 23, 41],
    prompts: {
      '1-tunnel':
        "inside the players' tunnel of a huge modern football stadium, clean white walls with dark royal blue padded panels, " +
        'polished floor, looking straight ahead down the tunnel to a bright opening where the floodlit green pitch and packed stands are visible',
      '2-mouth':
        'standing at the mouth of a stadium tunnel about to step onto the pitch, the vast steep four-sided stadium bowl rising ahead, ' +
        'tens of thousands of fans dressed in white, bright white floodlights along the roof edge, slight haze in the air',
      '3-pitch':
        'standing on the touchline at the centre of a vast modern football stadium at night, steep stands packed with fans in white on all four sides, ' +
        'a sweeping curved steel roof with a continuous ring of white LED floodlights, perfectly striped green grass, the sky deep royal blue',
    },
  },
  // Third pass: a matched pair for the walk-out. Both look straight ahead
  // from eye height, so the tunnel's opening lines up with the pitch shot.
  // Modelled on a huge modern Madrid stadium (steep white-seated stands,
  // retractable roof, a 360-degree video ring), with nothing identifying.
  pair: {
    base:
      'ultra realistic photograph, full-frame camera, 24mm lens, eye height, symmetrical one-point perspective, ' +
      'looking straight ahead, night match atmosphere, deep royal blue night tones with white floodlight, ' +
      'realistic materials and crowd, no text, no logos, no crests, no badges, no words on any screen or board, 16:9',
    seeds: [3, 17, 52, 88],
    prompts: {
      tunnel:
        "the players' tunnel of an enormous modern football stadium seen from inside, empty, clean white walls with " +
        'dark royal blue padded panels and a thin gold trim line, glossy floor reflecting the light, ' +
        'at the far end a bright rectangular opening framing the floodlit green pitch and the steep packed stand opposite',
      pitch:
        'standing on the touchline at the halfway line of an enormous modern football stadium, looking straight across the ' +
        'completely empty pitch at the far stand, nobody on the grass, very steep four-tier stands full of fans, white seats, ' +
        'a closed retractable roof with a continuous ring of white floodlights and a 360-degree video ring glowing plain royal blue, ' +
        'striped grass, faint haze in the floodlights',
    },
  },
};
const { base, seeds, prompts } = sets[SET];

const dir = `previews/walkout/${SET}`;
await mkdir(dir, { recursive: true });
for (const [name, prompt] of Object.entries(prompts)) {
  for (const seed of seeds) {
    const res = await fetch(`https://api.replicate.com/v1/models/${MODEL}/predictions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', Prefer: 'wait' },
      body: JSON.stringify({
        input: {
          prompt: `${prompt}, ${base}`,
          aspect_ratio: '16:9',
          output_format: 'webp',
          output_quality: 90,
          seed,
        },
      }),
    });
    let p = await res.json();
    while (p.status && !['succeeded', 'failed', 'canceled'].includes(p.status)) {
      await new Promise((r) => setTimeout(r, 2000));
      p = await (await fetch(p.urls.get, { headers: { Authorization: `Bearer ${token}` } })).json();
    }
    if (p.status !== 'succeeded') {
      console.log(`::warning::${name} seed ${seed}: ${p.status ?? res.status} ${p.error ?? p.detail ?? ''}`);
      continue;
    }
    const url = Array.isArray(p.output) ? p.output[0] : p.output;
    const img = Buffer.from(await (await fetch(url)).arrayBuffer());
    await writeFile(`${dir}/${name}-${seed}.webp`, img);
    console.log(`Saved ${name}-${seed}.webp (${Math.round(img.length / 1024)} KB)`);
  }
}
