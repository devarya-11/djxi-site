// The hidden ball and goal in the hero. Kick the ball and it arcs into the
// goal; the tally lives in localStorage. Both only appear in the open space
// between the nav and the top of the name, and stay hidden when there isn't
// room for them.

import { reduceMotion } from './motion';

const layer = document.getElementById('egg');
const ball = document.getElementById('eggBall') as HTMLButtonElement | null;
const goal = document.getElementById('eggGoal');
const tally = document.getElementById('eggTally');
const name = document.querySelector<HTMLElement>('.hero .name');

const KEY = 'djxi_egg';
const NAV_CLEARANCE = 84;
const BALL = 44;
const GOAL = { w: 58, h: 42 };
const GAP_ABOVE_NAME = 12;

if (layer && ball && goal && tally && name) {
  let count = 0;
  try {
    count = parseInt(localStorage.getItem(KEY) || '0', 10) || 0;
  } catch {
    /* storage blocked: the tally just won't persist */
  }
  if (count > 0) {
    tally.textContent = String(count);
    tally.classList.add('show');
  }

  type Point = { x: number; y: number };
  let gp: Point = { x: 0, y: 0 };
  let bp: Point = { x: 0, y: 0 };
  let busy = false;

  // The band both pieces may sit in, or null when there's no room.
  const band = () => {
    const r = layer.getBoundingClientRect();
    const nameTop = name.getBoundingClientRect().top - r.top;
    const top = NAV_CLEARANCE;
    const bottom = nameTop - GAP_ABOVE_NAME - Math.max(BALL, GOAL.h);
    if (bottom - top < 24) return null;
    const narrow = r.width < 700;
    return { x0: narrow ? 24 : r.width * 0.5, x1: r.width - 90, top, bottom };
  };
  const spot = (b: NonNullable<ReturnType<typeof band>>): Point => ({
    x: b.x0 + Math.random() * Math.max(10, b.x1 - b.x0),
    y: b.top + Math.random() * (b.bottom - b.top),
  });
  const place = (el: HTMLElement, p: Point) => {
    el.style.left = `${p.x}px`;
    el.style.top = `${p.y}px`;
    return p;
  };
  const hide = () => {
    ball.classList.remove('show');
    goal.classList.remove('show');
    ball.hidden = true;
    goal.hidden = true;
  };

  const spawn = () => {
    const b = band();
    if (!b) return hide();
    gp = place(goal, spot(b));
    let p: Point;
    let tries = 0;
    do {
      p = spot(b);
      tries++;
    } while (Math.hypot(p.x - gp.x, p.y - gp.y) < 140 && tries < 20);
    bp = place(ball, p);
    ball.style.transform = '';
    ball.hidden = false;
    goal.hidden = false;
    requestAnimationFrame(() => {
      ball.classList.add('show');
      goal.classList.add('show');
    });
  };

  const score = (gx: number, gy: number) => {
    count++;
    try {
      localStorage.setItem(KEY, String(count));
    } catch {
      /* ignore */
    }
    tally.textContent = String(count);
    tally.classList.add('show');
    if (!reduceMotion()) {
      for (let i = 0; i < 14; i++) {
        const s = document.createElement('span');
        s.className = 'spark';
        s.style.left = `${gx}px`;
        s.style.top = `${gy}px`;
        layer.appendChild(s);
        const a = Math.random() * Math.PI * 2;
        const d = 20 + Math.random() * 40;
        const t0 = performance.now();
        const step = (now: number) => {
          const k = Math.min(1, (now - t0) / 520);
          s.style.transform = `translate(${Math.cos(a) * d * k}px,${Math.sin(a) * d * k + k * k * 30}px)`;
          s.style.opacity = String(1 - k);
          if (k < 1) requestAnimationFrame(step);
          else s.remove();
        };
        requestAnimationFrame(step);
      }
    }
    const quick = reduceMotion();
    setTimeout(
      () => {
        ball.classList.remove('show');
        setTimeout(
          () => {
            busy = false;
            const hadFocus = document.activeElement === ball;
            spawn();
            if (hadFocus && !ball.hidden) ball.focus({ preventScroll: true });
          },
          quick ? 100 : 500,
        );
      },
      quick ? 80 : 260,
    );
  };

  const kick = () => {
    if (busy) return;
    busy = true;
    const gx = gp.x + GOAL.w / 2;
    const gy = gp.y + GOAL.h / 2;
    if (reduceMotion()) return score(gx, gy);
    const sx = bp.x + BALL / 2;
    const sy = bp.y + BALL / 2;
    const dur = 560;
    const t0 = performance.now();
    const arc = -Math.min(120, Math.abs(gx - sx) * 0.4) - 30;
    const anim = (now: number) => {
      const p = Math.min(1, (now - t0) / dur);
      const e = 1 - Math.pow(1 - p, 2);
      const cx = sx + (gx - sx) * e;
      const cy = sy + (gy - sy) * e + Math.sin(p * Math.PI) * arc;
      ball.style.left = `${cx - BALL / 2}px`;
      ball.style.top = `${cy - BALL / 2}px`;
      ball.style.transform = `scale(${1 + Math.sin(p * Math.PI) * 0.12}) rotate(${p * 540}deg)`;
      if (p < 1) requestAnimationFrame(anim);
      else score(gx, gy);
    };
    requestAnimationFrame(anim);
  };

  ball.addEventListener('click', kick);

  // Wait for the hero entrance to settle before the pieces appear.
  setTimeout(
    () => {
      spawn();
      if (!reduceMotion()) {
        setInterval(() => {
          const b = band();
          if (!busy && b && !goal.hidden && Math.random() < 0.5) gp = place(goal, spot(b));
        }, 6000);
      }
    },
    reduceMotion() ? 0 : 1200,
  );

  let resizeTimer = 0;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      if (!busy) spawn();
    }, 200);
  });
}
