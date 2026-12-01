// The walk-out. First-person, out of the players' tunnel and onto a floodlit
// pitch, then a floodlight flare that clears to the hero. Plain canvas 2D with
// a tiny perspective projection, no libraries. The head script in Base.astro
// decides whether it plays (first visit in a day, motion allowed, no #hash)
// and adds html.walkout-on before first paint; this module runs the show and hands
// over with a `djxi:intro-done` event, which hero-fit.ts waits for.

// No imports on purpose: a module shared with the hero's script would be
// split into its own chunk, adding a request before the hero can start.
const INTRO_DONE = 'djxi:intro-done';
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

const root = document.documentElement;
const wrap = document.getElementById('walkout');
const canvas = wrap?.querySelector('canvas');
const flare = wrap?.querySelector<HTMLElement>('.walkout-flare');
const skipBtn = document.getElementById('walkoutSkip');
const ctx = canvas?.getContext('2d', { alpha: false });

type RGB = readonly [number, number, number];

// World, in metres. The camera looks down +z; y is up, eye height 1.7 m.
const EYE = 1.7;
const FLOOR = -EYE;
const CEIL = 3 - EYE;
const HALF_W = 2.2;
const TUNNEL = 11; // the mouth is at z = TUNNEL
const TOUCHLINE = TUNNEL + 4;
const FAR_TOUCH = TOUCHLINE + 68;
const FAR_STAND = FAR_TOUCH + 6;
const SIDE_STAND = 64;
const NEAR = 0.2;

// Timeline, in seconds.
const WALK = 3.9;
const Z_START = 0.2;
const Z_END = TUNNEL + 7;
const FLARE_IN = 3.3;
const FLARE_PEAK = 3.9;

const smooth = (a: number, b: number, t: number) => {
  const x = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return x * x * (3 - 2 * x);
};
const easeInOut = (x: number) => 0.5 - Math.cos(Math.PI * Math.min(1, Math.max(0, x))) / 2;
const rgb = (c: RGB, k = 1, tint: RGB = [0, 0, 0], tk = 0) =>
  `rgb(${Math.min(255, c[0] * k + tint[0] * tk) | 0},${Math.min(255, c[1] * k + tint[1] * tk) | 0},${
    Math.min(255, c[2] * k + tint[2] * tk) | 0
  })`;

// A fixed crowd, so the stands don't shimmer between frames. Fans are
// bucketed by colour and brightness so each bucket is one fill per frame.
const CROWD_COLOURS = ['#e9edf2', '#9fb3c8', '#d4af37', '#00529f', '#cbced0', '#5c6670'];
const CROWD_ALPHAS = [0.2, 0.35, 0.5];
type Fan = { x: number; y: number; z: number };
const makeCrowd = () => {
  let seed = 11;
  const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const buckets: Fan[][] = CROWD_COLOURS.flatMap(() => CROWD_ALPHAS.map(() => []));
  const add = (fan: Fan) =>
    buckets[
      ((rand() * CROWD_COLOURS.length) | 0) * CROWD_ALPHAS.length + ((rand() * CROWD_ALPHAS.length) | 0)
    ]!.push(fan);
  // Far stand: lower tier, then upper tier, facing us.
  for (let i = 0; i < 2600; i++) {
    const upper = rand() < 0.45;
    add({
      x: -95 + rand() * 190,
      y: FLOOR + (upper ? 13 + rand() * 11 : 1.5 + rand() * 9),
      z: FAR_STAND + (upper ? 6 : 0),
    });
  }
  // Side stands, along the length of the view.
  for (let i = 0; i < 1400; i++) {
    add({
      x: (rand() < 0.5 ? -1 : 1) * (SIDE_STAND + rand() * 2),
      y: FLOOR + 1.5 + rand() * 16,
      z: TOUCHLINE + rand() * (FAR_STAND - TOUCHLINE),
    });
  }
  return { buckets, all: buckets.flat() };
};

// Dust in the tunnel air, fixed in the world so it drifts past as you walk.
const makeDust = () => {
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  return Array.from({ length: 70 }, () => ({
    x: (rand() - 0.5) * 3.6,
    y: -1.5 + rand() * 2.6,
    z: 0.6 + rand() * 10,
    p: rand() * 6.28,
  }));
};

if (wrap && canvas && ctx && flare && root.classList.contains('walkout-on') && !reduceMotion()) {
  root.classList.add('walkout-lock');
  wrap.classList.add('live');

  let W = 0;
  let H = 0;
  let dpr = 1;
  let f = 1;
  let cx = 0;
  let cy = 0;
  let camX = 0;
  let camY = 0;
  let camZ = Z_START;
  let crowd: ReturnType<typeof makeCrowd>;
  const dust = makeDust();

  // Render scale. Canvas raster is most of the cost, so on a device that
  // can't keep up the stadium drops to fewer pixels; the scene is soft and
  // dark enough that it still reads the same.
  let quality = 0.5;
  const size = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 1.5) * quality;
    W = innerWidth;
    H = innerHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // Wide enough that the tunnel feels close on a phone held upright.
    f = Math.max(W * 0.55, H * 0.62);
  };
  addEventListener('resize', size);

  // The lens vignette, rebuilt only when the size changes.
  let vig: CanvasGradient | null = null;
  let vigFor = '';
  const vignette = () => {
    const key = `${W}x${H}`;
    if (!vig || vigFor !== key) {
      vigFor = key;
      vig = ctx.createRadialGradient(
        W / 2,
        H / 2,
        Math.min(W, H) * 0.35,
        W / 2,
        H / 2,
        Math.hypot(W, H) * 0.6,
      );
      vig.addColorStop(0, 'rgba(2,6,23,0)');
      vig.addColorStop(1, 'rgba(2,6,23,.55)');
    }
    return vig;
  };

  const px = (x: number, z: number) => cx + (f * (x - camX)) / (z - camZ);
  const py = (y: number, z: number) => cy - (f * (y - camY)) / (z - camZ);

  // A horizontal patch of floor, ceiling or pitch: x0..x1, z0..z1 at height y.
  const flat = (y: number, x0: number, x1: number, z0: number, z1: number, fill: string) => {
    z0 = Math.max(z0, camZ + NEAR);
    if (z1 <= z0) return;
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(px(x0, z0), py(y, z0));
    ctx.lineTo(px(x1, z0), py(y, z0));
    ctx.lineTo(px(x1, z1), py(y, z1));
    ctx.lineTo(px(x0, z1), py(y, z1));
    ctx.fill();
  };
  // A vertical wall along z at x: y0..y1, z0..z1.
  const side = (x: number, y0: number, y1: number, z0: number, z1: number, fill: string | CanvasGradient) => {
    z0 = Math.max(z0, camZ + NEAR);
    if (z1 <= z0) return;
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(px(x, z0), py(y0, z0));
    ctx.lineTo(px(x, z1), py(y0, z1));
    ctx.lineTo(px(x, z1), py(y1, z1));
    ctx.lineTo(px(x, z0), py(y1, z0));
    ctx.fill();
  };
  const line = (x0: number, z0: number, x1: number, z1: number) => {
    // Clip the near end so a line running past the camera stays sane.
    const zc = camZ + NEAR;
    if (z0 < zc && z1 < zc) return;
    if (z0 < zc) {
      x0 = x0 + ((x1 - x0) * (zc - z0)) / (z1 - z0);
      z0 = zc;
    } else if (z1 < zc) {
      x1 = x1 + ((x0 - x1) * (zc - z1)) / (z0 - z1);
      z1 = zc;
    }
    ctx.lineWidth = Math.min(5, Math.max(1, (f * 0.12) / (Math.min(z0, z1) - camZ)));
    ctx.beginPath();
    ctx.moveTo(px(x0, z0), py(FLOOR, z0));
    ctx.lineTo(px(x1, z1), py(FLOOR, z1));
    ctx.stroke();
  };
  const glow = (x: number, y: number, r: number, colour: string, a: number) => {
    if (r < 1 || a <= 0) return;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, colour.replace('A', String(a)));
    g.addColorStop(1, colour.replace('A', '0'));
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  };

  const GRASS_A: RGB = [52, 128, 62];
  const GRASS_B: RGB = [44, 112, 54];
  const STAND: RGB = [8, 16, 48];

  const stadium = (t: number, out: number) => {
    // Night sky, warming towards the floodlit bowl.
    const sky = ctx.createLinearGradient(0, 0, 0, Math.max(1, cy));
    sky.addColorStop(0, '#020617');
    sky.addColorStop(1, '#0e1c54');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // Stands: far tiers and the two sides.
    const roof = FLOOR + 27;
    flat(FLOOR, -200, 200, TUNNEL, FAR_STAND + 40, '#0b1a10');
    side(-SIDE_STAND, FLOOR, FLOOR + 19, TOUCHLINE - 2, FAR_STAND, rgb(STAND, 1.1));
    side(SIDE_STAND, FLOOR, FLOOR + 19, TOUCHLINE - 2, FAR_STAND, rgb(STAND, 1.1));
    if (FAR_STAND > camZ) {
      const l = px(-110, FAR_STAND);
      const r = px(110, FAR_STAND);
      const top = py(roof, FAR_STAND);
      const bot = py(FLOOR, FAR_STAND);
      const tiers = ctx.createLinearGradient(0, top, 0, bot);
      tiers.addColorStop(0, rgb(STAND, 0.9));
      tiers.addColorStop(0.5, rgb(STAND, 1.5));
      tiers.addColorStop(0.56, rgb(STAND, 1));
      tiers.addColorStop(1, rgb(STAND, 1.9));
      ctx.fillStyle = tiers;
      ctx.fillRect(l, top, r - l, bot - top);
      // Concourse band between the tiers, and the roof edge.
      ctx.fillStyle = '#050a24';
      ctx.fillRect(
        l,
        py(FLOOR + 12.5, FAR_STAND),
        r - l,
        py(FLOOR + 10.5, FAR_STAND) - py(FLOOR + 12.5, FAR_STAND),
      );
      ctx.fillRect(l, py(roof + 1.5, FAR_STAND), r - l, py(roof, FAR_STAND) - py(roof + 1.5, FAR_STAND));
    }

    // Crowd, with camera flashes that pick up once we're out.
    crowd.buckets.forEach((fans, b) => {
      ctx.fillStyle = CROWD_COLOURS[(b / CROWD_ALPHAS.length) | 0]!;
      ctx.globalAlpha = CROWD_ALPHAS[b % CROWD_ALPHAS.length]!;
      ctx.beginPath();
      for (const p of fans) {
        const dz = p.z - camZ;
        if (dz < 1) continue;
        const x = px(p.x, p.z);
        const y = py(p.y, p.z);
        if (x < -4 || x > W + 4 || y < -4 || y > H + 4) continue;
        const sz = Math.max(1, (f * 0.24) / dz);
        ctx.rect(x, y, sz, sz);
      }
      ctx.fill();
    });
    ctx.globalAlpha = 1;
    const flashes = Math.round(crowd.all.length * (0.0015 + out * 0.008));
    for (let i = 0; i < flashes; i++) {
      const p = crowd.all[(Math.random() * crowd.all.length) | 0]!;
      const dz = p.z - camZ;
      if (dz < 1) continue;
      glow(px(p.x, p.z), py(p.y, p.z), Math.max(1, (f * 0.24) / dz) * 3.5, 'rgba(255,255,255,A)', 0.95);
    }

    // Pitch: mown stripes run across the halfway line, so they converge.
    flat(FLOOR, -70, 70, TUNNEL, FAR_STAND, rgb(GRASS_B, 0.75));
    for (let i = 0, x = -52.5; x < 52.5; i++, x += 105 / 18) {
      flat(FLOOR, x, x + 105 / 18, TOUCHLINE, FAR_TOUCH, rgb(i % 2 ? GRASS_A : GRASS_B, 1.05));
    }
    ctx.strokeStyle = 'rgba(255,255,255,.82)';
    line(-52.5, TOUCHLINE, 52.5, TOUCHLINE);
    line(-52.5, FAR_TOUCH, 52.5, FAR_TOUCH);
    line(0, TOUCHLINE, 0, FAR_TOUCH);
    line(-52.5, TOUCHLINE, -52.5, FAR_TOUCH);
    line(52.5, TOUCHLINE, 52.5, FAR_TOUCH);
    const mid = (TOUCHLINE + FAR_TOUCH) / 2;
    for (const end of [-1, 1]) {
      const gl = end * 52.5;
      const edge = end * (52.5 - 16.5);
      line(gl, mid - 20.16, edge, mid - 20.16);
      line(edge, mid - 20.16, edge, mid + 20.16);
      line(edge, mid + 20.16, gl, mid + 20.16);
    }
    // Centre circle.
    ctx.lineWidth = Math.max(1, (f * 0.1) / (mid - camZ));
    ctx.beginPath();
    for (let a = 0; a <= 48; a++) {
      const th = (a / 48) * Math.PI * 2;
      const x = Math.cos(th) * 9.15;
      const z = mid + Math.sin(th) * 9.15;
      if (a) ctx.lineTo(px(x, z), py(FLOOR, z));
      else ctx.moveTo(px(x, z), py(FLOOR, z));
    }
    ctx.stroke();

    // Floodlights along the far roof, and the haze they throw.
    ctx.globalCompositeOperation = 'lighter';
    const hazeY = py(FLOOR + 6, FAR_STAND);
    glow(W / 2, hazeY, Math.max(W, H) * 0.7, 'rgba(70,100,220,A)', 0.16 + out * 0.08);
    for (let i = -4; i <= 4; i++) {
      const x = px(i * 22, FAR_STAND);
      const y = py(roof + 0.8, FAR_STAND);
      const dz = FAR_STAND - camZ;
      const pulse = 0.9 + 0.1 * Math.sin(t * 9 + i);
      glow(x, y, (f * 9) / dz, 'rgba(235,242,255,A)', 0.5 * pulse);
      // A faint beam down onto the grass.
      const gy = py(FLOOR, TOUCHLINE + 30);
      const beam = ctx.createLinearGradient(0, y, 0, gy);
      beam.addColorStop(0, 'rgba(220,232,255,.10)');
      beam.addColorStop(1, 'rgba(220,232,255,0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(x - 2, y);
      ctx.lineTo(x + 2, y);
      ctx.lineTo(px(i * 16 + 9, TOUCHLINE + 30), gy);
      ctx.lineTo(px(i * 16 - 9, TOUCHLINE + 30), gy);
      ctx.fill();
      // An anamorphic streak through each lamp, like a camera lens sees it.
      const sw = (f * 13) / dz;
      const streak = ctx.createLinearGradient(x - sw, 0, x + sw, 0);
      streak.addColorStop(0, 'rgba(150,180,255,0)');
      streak.addColorStop(0.5, `rgba(200,215,255,${0.32 * pulse})`);
      streak.addColorStop(1, 'rgba(150,180,255,0)');
      ctx.fillStyle = streak;
      ctx.fillRect(x - sw, y - 1, sw * 2, 2);
      ctx.fillStyle = '#ffffff';
      const s = Math.max(2, (f * 1.4) / dz);
      ctx.fillRect(x - s, y - s / 3, s * 2, s / 1.5);
    }
    ctx.globalCompositeOperation = 'source-over';
  };

  const CONCRETE: RGB = [34, 48, 96];
  const FLOOR_C: RGB = [16, 24, 60];
  const LIGHT: RGB = [200, 215, 255];
  const ROYAL: RGB = [212, 175, 55];

  const tunnel = (walking: number) => {
    // How much of the pitch's light reaches a wall at depth z.
    const lit = (z: number) => 0.22 + 0.8 * Math.exp(-(TUNNEL - z) / 1.8);
    const segment = 1;
    for (let z = Math.floor(camZ); z < TUNNEL; z += segment) {
      const z1 = Math.min(TUNNEL, z + segment);
      const k = lit((z + z1) / 2);
      const tk = Math.max(0, k - 0.45) * 0.22;
      flat(FLOOR, -HALF_W, HALF_W, z, z1, rgb(FLOOR_C, k, LIGHT, tk));
      flat(CEIL, -HALF_W, HALF_W, z, z1, rgb(CONCRETE, k * 0.55));
      side(-HALF_W, FLOOR, CEIL, z, z1, rgb(CONCRETE, k * 0.8, LIGHT, tk));
      side(HALF_W, FLOOR, CEIL, z, z1, rgb(CONCRETE, k * 0.8, LIGHT, tk));
      // A royal band at hand height, and a darker skirting.
      side(-HALF_W + 0.01, FLOOR + 0.95, FLOOR + 1.25, z, z1, rgb(ROYAL, k * 1.1, LIGHT, tk));
      side(HALF_W - 0.01, FLOOR + 0.95, FLOOR + 1.25, z, z1, rgb(ROYAL, k * 1.1, LIGHT, tk));
      side(-HALF_W + 0.01, FLOOR, FLOOR + 0.18, z, z1, rgb(FLOOR_C, k * 0.6));
      side(HALF_W - 0.01, FLOOR, FLOOR + 0.18, z, z1, rgb(FLOOR_C, k * 0.6));
    }
    // Ribs every 2.5 m: the strongest cue that you're moving.
    ctx.strokeStyle = 'rgba(4,8,30,.75)';
    for (let z = 2.5; z < TUNNEL; z += 2.5) {
      const dz = z - camZ;
      if (dz < NEAR) continue;
      ctx.lineWidth = (f * 0.14) / dz;
      ctx.strokeRect(px(-HALF_W, z), py(CEIL, z), px(HALF_W, z) - px(-HALF_W, z), py(FLOOR, z) - py(CEIL, z));
    }
    // Strip lights in the ceiling, with a pool of light on the floor under each.
    ctx.globalCompositeOperation = 'lighter';
    for (let z = 1.25; z < TUNNEL - 0.5; z += 2.5) {
      const dz = z - camZ;
      if (dz < NEAR + 0.4) continue;
      flat(CEIL - 0.02, -0.45, 0.45, z - 0.5, z + 0.5, 'rgba(225,238,255,.95)');
      glow(px(0, z), py(CEIL, z), (f * 1.1) / dz, 'rgba(200,220,255,A)', 0.22);
      glow(px(0, z), py(FLOOR, z), (f * 1.6) / dz, 'rgba(190,210,240,A)', 0.07);
    }
    // The mouth: overexposed while your eyes are still in the dark.
    const mz = TUNNEL - camZ;
    if (mz > NEAR) {
      const l = px(-HALF_W, TUNNEL);
      const r = px(HALF_W, TUNNEL);
      const top = py(CEIL, TUNNEL);
      const bot = py(FLOOR, TUNNEL);
      glow((l + r) / 2, (top + bot) / 2, (r - l) * 1.3, 'rgba(205,218,255,A)', 0.35);
      // The polished floor mirrors the bright mouth back towards you.
      const shine = ctx.createLinearGradient(0, bot, 0, H);
      shine.addColorStop(0, 'rgba(205,218,255,.28)');
      shine.addColorStop(1, 'rgba(205,218,255,0)');
      ctx.fillStyle = shine;
      ctx.beginPath();
      ctx.moveTo(l + (r - l) * 0.18, bot);
      ctx.lineTo(r - (r - l) * 0.18, bot);
      ctx.lineTo(W / 2 + (r - l) * 1.6, H);
      ctx.lineTo(W / 2 - (r - l) * 1.6, H);
      ctx.fill();
      const over = 0.28 * (1 - smooth(0.2, 0.8, walking));
      ctx.fillStyle = `rgba(230,236,255,${over})`;
      ctx.fillRect(l, top, r - l, bot - top);
    }
    // Dust motes catching the light, brighter nearer the mouth.
    ctx.fillStyle = 'rgba(215,225,255,1)';
    for (const d of dust) {
      const dz = d.z - camZ;
      if (dz < NEAR + 0.2 || d.z > TUNNEL) continue;
      const x = px(d.x + Math.sin(d.p + camZ * 0.7) * 0.05, d.z);
      const y = py(d.y + Math.sin(d.p * 2 + camZ) * 0.04, d.z);
      const sz = Math.min(3, (f * 0.012) / dz);
      ctx.globalAlpha = Math.min(0.7, 0.15 + 0.6 * lit(d.z) - 0.3);
      ctx.fillRect(x, y, sz, sz);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  };

  let start = 0;
  let raf = 0;
  let ended = false;

  const end = (fast: boolean) => {
    if (ended) return;
    ended = true;
    if (fast) wrap.classList.add('fast');
    wrap.classList.add('out');
    window.dispatchEvent(new Event(INTRO_DONE));
    const clear = () => {
      cancelAnimationFrame(raf);
      removeEventListener('resize', size);
      for (const [type, fn] of listeners) removeEventListener(type, fn, true);
      root.classList.remove('walkout-on', 'walkout-lock');
    };
    wrap.addEventListener('transitionend', clear, { once: true });
    setTimeout(clear, fast ? 500 : 1000);
  };

  // Frame pacing: start at half scale (the dark tunnel mouth hides it), and
  // step up to full once frames show the device keeps up easily. Slow
  // devices never pay for full-size frames.
  let last = 0;
  let fast = 0;
  const pace = (now: number) => {
    if (last && quality < 1) {
      fast = now - last < 20 ? fast + 1 : 0;
      if (fast >= 8) {
        quality = quality < 0.75 ? 0.75 : 1;
        fast = 0;
        size();
      }
    }
    last = now;
  };

  const frame = (now: number) => {
    pace(now);
    if (!start) start = now;
    const t = (now - start) / 1000;
    const walking = easeInOut(t / WALK);
    camZ = Z_START + (Z_END - Z_START) * walking;
    // Footsteps: a small bob and sway that settles once you're out.
    const step = 1 - smooth(TUNNEL - 1, TUNNEL + 4, camZ);
    camY = Math.abs(Math.sin(t * Math.PI * 2.1)) * 0.06 * step;
    camX = Math.sin(t * Math.PI * 1.05) * 0.05 * step;
    const out = smooth(TUNNEL - 0.5, TUNNEL + 5, camZ);
    // Look up a little at the stands once you're on the grass.
    // Once out, a slow look round the stands.
    cx = W / 2 + Math.sin(out * Math.PI * 0.85) * W * 0.05;
    cy = H * (0.5 + 0.12 * out);

    // A slight handheld roll with each step, about a pivot below the eyes.
    const roll = Math.sin(t * Math.PI * 1.05) * 0.006 * step;
    ctx.save();
    ctx.translate(W / 2, H * 0.8);
    ctx.rotate(roll);
    ctx.scale(1.03, 1.03);
    ctx.translate(-W / 2, -H * 0.8);
    stadium(t, out);
    if (camZ < TUNNEL - NEAR) tunnel(walking);
    ctx.restore();

    // Your eyes adjusting: a soft bloom as you cross from the dark tunnel
    // into the floodlights, then the lens vignette.
    const bloom = Math.exp(-Math.pow((camZ - TUNNEL) / 1.4, 2)) * 0.2;
    if (bloom > 0.01) {
      ctx.fillStyle = `rgba(205,218,255,${bloom})`;
      ctx.fillRect(0, 0, W, H);
    }
    ctx.fillStyle = vignette();
    ctx.fillRect(0, 0, W, H);

    // The floodlight flare at the end.
    flare.style.opacity = String(smooth(FLARE_IN, FLARE_PEAK, t));

    if (t >= FLARE_PEAK) end(false);
    if (!ended || t < FLARE_PEAK + 1) raf = requestAnimationFrame(frame);
  };

  // Any key, click, tap or scroll skips it. Clicks and taps end it on
  // release, so the release can't land on a hero button underneath.
  const skip = (e: Event) => {
    if (e.type === 'wheel' || e.type === 'touchmove') e.preventDefault();
    end(true);
  };
  const listeners: [string, (e: Event) => void][] = [
    ['keydown', skip],
    ['wheel', skip],
    ['touchmove', skip],
  ];
  for (const [type, fn] of listeners) addEventListener(type, fn, { capture: true, passive: false });
  wrap.addEventListener('click', () => end(true));
  skipBtn?.addEventListener('click', () => end(true));

  // Hold the first frame back until the page has loaded and the fonts are
  // in, so drawing the stadium never competes with the first paint. Until
  // then the overlay shows a still CSS glow at the end of the tunnel.
  let started = false;
  const go = () => {
    if (started) return;
    started = true;
    size();
    crowd = makeCrowd();
    wrap.classList.add('drawing');
    if (!ended) raf = requestAnimationFrame(frame);
  };
  const loaded = new Promise<void>((resolve) => {
    if (document.readyState === 'complete') resolve();
    else addEventListener('load', () => resolve(), { once: true });
  });
  void Promise.all([loaded, document.fonts?.ready]).then(() =>
    requestAnimationFrame(() => requestAnimationFrame(go)),
  );
  setTimeout(go, 2000);
} else if (root.classList.contains('walkout-on')) {
  // Nothing to draw with: get out of the way at once.
  root.classList.remove('walkout-on');
  window.dispatchEvent(new Event(INTRO_DONE));
}
