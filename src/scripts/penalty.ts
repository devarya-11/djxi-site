// Penalty shootout, ported from the v3 reference. Drag back from the ball and
// let go, or use the arrow keys and Space. Outcomes: goal, save, wide, over.
// Goals, the current streak and the best streak persist in localStorage.

import { reduceMotion } from './motion';
import { Sound } from './sound';

type Kind = 'goal' | 'save' | 'wide' | 'over';
type Store = { goals: number; streak: number; best: number };

const KEY = 'djxi_game';
const canvas = document.getElementById('pk') as HTMLCanvasElement | null;
const ctx = canvas?.getContext('2d');

if (canvas && ctx) {
  const W = 640;
  const H = 460;
  const DPR = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = W * DPR;
  canvas.height = H * DPR;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const elGoals = document.getElementById('pkGoals')!;
  const elStreak = document.getElementById('pkStreak')!;
  const elBest = document.getElementById('pkBest')!;
  const call = document.getElementById('pkCall')!;
  const soundBtn = document.getElementById('pkSound') as HTMLButtonElement | null;

  let store: Store = { goals: 0, streak: 0, best: 0 };
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (s && Number.isFinite(s.goals) && Number.isFinite(s.best)) {
      store = { goals: s.goals, best: s.best, streak: Number.isFinite(s.streak) ? s.streak : 0 };
    }
  } catch {
    /* storage blocked or corrupt: start fresh */
  }

  const goal = { x: 120, y: 60, w: 400, h: 130 };
  const spot = { x: W / 2, y: H - 70 };
  const ball = { x: spot.x, y: spot.y, vx: 0, vy: 0, r: 15, spin: 0, climb: 0, lift: 0, squash: 0 };
  const keeper = { x: W / 2, w: 78, h: 60, target: W / 2, guess: false };
  const aim = { drag: false, kb: false, angle: -Math.PI / 2, power: 0.6 };
  let state: 'aim' | 'shoot' | 'result' = 'aim';
  let kind: Kind | '' = '';
  let timer = 0;
  let flash = 0;
  let shake = 0;
  let ripple = 0;
  let confetti: { x: number; y: number; vx: number; vy: number; c: string; life: number; r: number }[] = [];

  const lines: Record<Kind, string[]> = {
    goal: [
      'DJXI buries it!',
      'Top corner. Unstoppable.',
      'The keeper had no chance.',
      'Sent the wrong way!',
      'Cool as you like.',
      "That's a worldie.",
      'Bedlam in the Bernabéu!',
    ],
    save: [
      'Huge hands. Saved!',
      'Denied at the death.',
      'Right where the keeper stood.',
      'Read it all the way.',
    ],
    wide: ['Off the frame!', 'Just wide. Agony.', 'Wrong side of the post.'],
    over: ['Skied it over the bar.', 'Into row Z.', 'Too much on it. Over.'],
  };
  const big: Record<Kind, [string, string]> = {
    goal: ['GOAL', '#FEBE10'],
    save: ['SAVED', '#7FB2FF'],
    wide: ['WIDE', '#FF8FA0'],
    over: ['OVER', '#FF8FA0'],
  };
  const pick = (a: string[]) => a[Math.floor(Math.random() * a.length)]!;
  const paint = () => {
    elGoals.textContent = String(store.goals);
    elStreak.textContent = String(store.streak);
    elBest.textContent = String(store.best);
  };
  const persist = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(store));
    } catch {
      /* ignore */
    }
  };
  // Keep the aim on the upward arc.
  const clampA = (a: number) => Math.max(-Math.PI + 0.15, Math.min(-0.15, a));

  function reset() {
    Object.assign(ball, { x: spot.x, y: spot.y, vx: 0, vy: 0, spin: 0, climb: 0, lift: 0 });
    keeper.target = goal.x + keeper.w / 2 + Math.random() * (goal.w - keeper.w);
    // The keeper reads the shot about a third of the time.
    keeper.guess = Math.random() < 0.32;
    state = 'aim';
    canvas!.dataset.state = state;
    kind = '';
  }

  function shoot() {
    if (state !== 'aim' || aim.power < 0.08) return;
    const speed = 8 + aim.power * 12;
    ball.vx = Math.cos(aim.angle) * speed;
    ball.vy = Math.sin(aim.angle) * speed;
    ball.spin = (Math.random() - 0.5) * 0.4;
    // Above 85% power the shot can fly over, up to a 75% chance at full power.
    ball.climb = aim.power > 0.85 && Math.random() < ((aim.power - 0.85) / 0.15) * 0.75 ? 2.4 : 0;
    state = 'shoot';
    canvas!.dataset.state = state;
    Sound.kick();
    if (keeper.guess) {
      const tt = (goal.y + goal.h - ball.y) / Math.max(1, Math.abs(ball.vy));
      keeper.target = Math.max(
        goal.x + keeper.w / 2,
        Math.min(goal.x + goal.w - keeper.w / 2, ball.x + ball.vx * tt),
      );
    }
    wake();
  }

  function settle(k: Kind) {
    const still = reduceMotion();
    state = 'result';
    canvas!.dataset.state = state;
    kind = k;
    timer = still ? 45 : 70;
    if (k === 'goal') {
      store.goals++;
      store.streak++;
      if (store.streak > store.best) store.best = store.streak;
      flash = 18;
      shake = still ? 0 : 12;
      ripple = 20;
      Sound.goal();
      if (!still) {
        const colours = ['#FEBE10', '#00529F', '#FFFFFF', '#E4C375'];
        for (let i = 0; i < 90; i++) {
          confetti.push({
            x: ball.x,
            y: ball.y,
            vx: (Math.random() - 0.5) * 9,
            vy: -Math.random() * 9 - 2,
            c: colours[i % 4]!,
            life: 60,
            r: 2 + Math.random() * 3,
          });
        }
      }
    } else {
      store.streak = 0;
      if (k === 'save') {
        shake = still ? 0 : 7;
        Sound.save();
      } else Sound.miss();
    }
    call.textContent = pick(lines[k]);
    paint();
    persist();
  }

  function update() {
    const flying = state === 'shoot' || (state === 'result' && (kind === 'wide' || kind === 'over'));
    if (flying) {
      ball.x += ball.vx;
      ball.y += ball.vy;
      ball.vx += ball.spin * 0.12;
      ball.vy *= 0.998;
      ball.lift += ball.climb;
      if (state === 'result') {
        ball.vx *= 0.97;
        ball.vy *= 0.97;
      }
    }
    if (state === 'shoot') {
      keeper.x += (keeper.target - keeper.x) * 0.18;
      if (ball.y <= goal.y + goal.h) {
        if (ball.climb) settle('over');
        else if (ball.x < goal.x + 8 || ball.x > goal.x + goal.w - 8) settle('wide');
        else settle(Math.abs(ball.x - keeper.x) < keeper.w / 2 + ball.r ? 'save' : 'goal');
      } else if (ball.x < -40 || ball.x > W + 40) settle('wide');
    } else if (state === 'aim') keeper.x += (W / 2 - keeper.x) * 0.08;
    if (state === 'result' && --timer <= 0) reset();
    if (flash > 0) flash--;
    if (shake > 0) shake--;
    if (ripple > 0) ripple--;
    ball.squash *= 0.85;
    for (const p of confetti) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.3;
      p.life--;
    }
    confetti = confetti.filter((p) => p.life > 0);
  }

  function roundRect(x: number, y: number, w: number, h: number, r: number) {
    ctx!.beginPath();
    ctx!.moveTo(x + r, y);
    ctx!.arcTo(x + w, y, x + w, y + h, r);
    ctx!.arcTo(x + w, y + h, x, y + h, r);
    ctx!.arcTo(x, y + h, x, y, r);
    ctx!.arcTo(x, y, x + w, y, r);
    ctx!.closePath();
  }

  function draw() {
    const c = ctx!;
    c.save();
    c.clearRect(0, 0, W, H);
    if (shake > 0) c.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#0F1D16');
    g.addColorStop(1, '#15281D');
    c.fillStyle = g;
    c.fillRect(-20, -20, W + 40, H + 40);
    c.fillStyle = 'rgba(255,255,255,.022)';
    for (let i = 1; i < 8; i += 2) c.fillRect(0, (i * H) / 8, W, H / 8);
    c.strokeStyle = 'rgba(255,255,255,.14)';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(0, goal.y + goal.h);
    c.lineTo(W, goal.y + goal.h);
    c.stroke();
    c.strokeRect(60, goal.y + goal.h, W - 120, 236);
    c.beginPath();
    c.arc(spot.x, spot.y, 3, 0, Math.PI * 2);
    c.fillStyle = 'rgba(255,255,255,.5)';
    c.fill();

    // net
    c.save();
    c.strokeStyle = 'rgba(255,255,255,.14)';
    c.lineWidth = 1;
    const rip = ripple > 0 ? Math.sin(ripple) * 3 : 0;
    for (let x = goal.x; x <= goal.x + goal.w; x += 14) {
      c.beginPath();
      c.moveTo(x, goal.y);
      c.lineTo(x + rip, goal.y + goal.h);
      c.stroke();
    }
    for (let y = goal.y; y <= goal.y + goal.h; y += 14) {
      c.beginPath();
      c.moveTo(goal.x, y);
      c.lineTo(goal.x + goal.w, y + rip);
      c.stroke();
    }
    c.restore();

    // posts
    c.strokeStyle = '#fff';
    c.lineWidth = 6;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(goal.x, goal.y + goal.h);
    c.lineTo(goal.x, goal.y);
    c.lineTo(goal.x + goal.w, goal.y);
    c.lineTo(goal.x + goal.w, goal.y + goal.h);
    c.stroke();

    // keeper
    const ky = goal.y + goal.h - keeper.h;
    c.fillStyle = '#2B6FD4';
    roundRect(keeper.x - keeper.w / 2, ky, keeper.w, keeper.h, 8);
    c.fill();
    c.fillStyle = '#FEBE10';
    c.fillRect(keeper.x - keeper.w / 2, ky, keeper.w, 6);
    c.fillStyle = 'rgba(255,255,255,.88)';
    c.beginPath();
    c.arc(keeper.x, ky - 9, 9, 0, Math.PI * 2);
    c.fill();

    // aim guide and power bar
    if (state === 'aim' && (aim.drag || aim.kb)) {
      c.save();
      c.setLineDash([6, 7]);
      c.strokeStyle = 'rgba(254,190,16,.9)';
      c.lineWidth = 2;
      const len = 40 + aim.power * 150;
      c.beginPath();
      c.moveTo(ball.x, ball.y);
      c.lineTo(ball.x + Math.cos(aim.angle) * len, ball.y + Math.sin(aim.angle) * len);
      c.stroke();
      c.restore();
      c.fillStyle = 'rgba(255,255,255,.16)';
      c.fillRect(ball.x - 40, ball.y + 26, 80, 6);
      c.fillStyle = aim.power > 0.85 ? '#EE324E' : '#FEBE10';
      c.fillRect(ball.x - 40, ball.y + 26, 80 * aim.power, 6);
    }

    // ball: shadow stays on the grass, the ball climbs above it
    const depth = Math.max(0.62, Math.min(1, 0.62 + (0.38 * (ball.y - goal.y)) / (spot.y - goal.y)));
    const r = ball.r * depth;
    c.fillStyle = 'rgba(0,0,0,.35)';
    c.beginPath();
    c.ellipse(ball.x, ball.y + r * 0.7, r * Math.max(0.4, 1 - ball.lift / 160), r * 0.35, 0, 0, Math.PI * 2);
    c.fill();
    c.save();
    c.translate(ball.x, ball.y - ball.lift);
    c.scale(1 + ball.squash * 0.18, 1 - ball.squash * 0.18);
    c.beginPath();
    c.arc(0, 0, r, 0, Math.PI * 2);
    c.fillStyle = '#fff';
    c.fill();
    c.fillStyle = '#1B232A';
    c.beginPath();
    c.arc(0, 0, r / 3, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#1B232A';
    c.lineWidth = 1.3;
    for (let a = 0; a < 5; a++) {
      const an = (a / 5) * Math.PI * 2 - Math.PI / 2;
      c.beginPath();
      c.moveTo((Math.cos(an) * r) / 3, (Math.sin(an) * r) / 3);
      c.lineTo(Math.cos(an) * r, Math.sin(an) * r);
      c.stroke();
    }
    c.restore();

    for (const p of confetti) {
      c.globalAlpha = Math.max(0, p.life / 60);
      c.fillStyle = p.c;
      c.fillRect(p.x, p.y, p.r, p.r);
    }
    c.globalAlpha = 1;
    if (flash > 0) {
      c.fillStyle = `rgba(254,190,16,${flash / 60})`;
      c.fillRect(0, 0, W, H);
    }
    if (state === 'result' && kind) {
      const [txt, col] = big[kind];
      c.save();
      c.textAlign = 'center';
      c.fillStyle = col;
      c.font = `900 ${kind === 'goal' ? 64 : 44}px Archivo, Arial, sans-serif`;
      c.shadowColor = 'rgba(0,0,0,.6)';
      c.shadowBlur = 12;
      c.fillText(txt, W / 2, H / 2 + 10);
      c.restore();
    }
    c.restore();
  }

  // The render loop only runs while the canvas is on screen.
  let raf = 0;
  let onscreen = false;
  function frame() {
    update();
    draw();
    raf = onscreen && !document.hidden ? requestAnimationFrame(frame) : 0;
  }
  function wake() {
    if (!raf && onscreen && !document.hidden) raf = requestAnimationFrame(frame);
  }
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      onscreen = !!entry?.isIntersecting;
      wake();
    }).observe(canvas);
  } else {
    onscreen = true;
    wake();
  }
  document.addEventListener('visibilitychange', wake);

  // Pointer: press near the ball, drag back, let go.
  const pos = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) * W) / r.width, y: ((e.clientY - r.top) * H) / r.height };
  };
  function setAim(p: { x: number; y: number }) {
    const dx = ball.x - p.x;
    const dy = ball.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d < 4) {
      aim.power = 0;
      return;
    }
    aim.angle = clampA(Math.atan2(dy, dx));
    aim.power = Math.min(1, d / 150);
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (state !== 'aim') return;
    const p = pos(e);
    if (Math.hypot(p.x - ball.x, p.y - ball.y) > 80) return;
    aim.drag = true;
    aim.kb = false;
    aim.power = 0;
    ball.squash = 1;
    canvas.setPointerCapture(e.pointerId);
    canvas.style.cursor = 'grabbing';
    e.preventDefault();
    wake();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (aim.drag) setAim(pos(e));
  });
  canvas.addEventListener('pointerup', () => {
    if (!aim.drag) return;
    aim.drag = false;
    canvas.style.cursor = '';
    shoot();
  });
  canvas.addEventListener('pointercancel', () => {
    aim.drag = false;
    canvas.style.cursor = '';
  });
  canvas.addEventListener('keydown', (e) => {
    if (state !== 'aim') return;
    let used = true;
    switch (e.key) {
      case 'ArrowLeft':
        aim.angle = clampA(aim.angle - 0.06);
        break;
      case 'ArrowRight':
        aim.angle = clampA(aim.angle + 0.06);
        break;
      case 'ArrowUp':
        aim.power = Math.min(1, aim.power + 0.05);
        break;
      case 'ArrowDown':
        aim.power = Math.max(0.1, aim.power - 0.05);
        break;
      case ' ':
      case 'Enter':
        if (aim.power < 0.1) aim.power = 0.6;
        shoot();
        break;
      default:
        used = false;
    }
    if (used) {
      aim.kb = true;
      e.preventDefault();
      wake();
    }
  });
  canvas.addEventListener('focus', () => {
    aim.kb = true;
    wake();
  });
  canvas.addEventListener('blur', () => {
    aim.kb = false;
  });

  soundBtn?.addEventListener('click', () => {
    soundBtn.setAttribute('aria-pressed', String(Sound.toggle()));
  });

  paint();
  reset();
  draw();
  canvas.dataset.ready = 'true';
}
