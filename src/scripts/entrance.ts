// Runs the counter, lets any key or tap skip the entrance, and removes the
// overlay when it's done. html.enter is set (or not) by the head script.

const root = document.documentElement;
const el = document.getElementById('entrance');

if (el && root.classList.contains('enter')) {
  const count = document.getElementById('entCount');
  const start = performance.now();
  const FILL = { from: 150, to: 950 }; // ms, matches the gold line in entrance.css
  let raf = 0;
  const tick = (now: number) => {
    const t = Math.min(Math.max((now - start - FILL.from) / (FILL.to - FILL.from), 0), 1);
    if (count) count.textContent = String(Math.round(t * 11)).padStart(2, '0');
    if (t < 1) raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);

  let finished = false;
  const finish = (skipped: boolean) => {
    if (finished) return;
    finished = true;
    cancelAnimationFrame(raf);
    removeEventListener('pointerdown', skip, true);
    removeEventListener('keydown', skip, true);
    removeEventListener('wheel', skip, true);
    const remove = () => {
      el.remove();
      root.classList.remove('enter');
    };
    if (skipped) {
      // Show the hero name now rather than after its curtain delay, and fade
      // the overlay out quickly.
      root.classList.add('ent-skip');
      el.classList.add('out');
      setTimeout(remove, 260);
    } else remove();
  };
  const skip = () => finish(true);

  addEventListener('pointerdown', skip, true);
  addEventListener('keydown', skip, true);
  addEventListener('wheel', skip, { capture: true, passive: true });
  el.querySelector('.ent-bot')?.addEventListener('animationend', () => finish(false), { once: true });
  // Belt and braces, in case animationend never fires (a hidden tab, say).
  setTimeout(() => finish(false), 2400);
}

export {};
