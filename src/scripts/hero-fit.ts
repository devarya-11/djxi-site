// Size each line of the hero name so it exactly fills the content column,
// capped so a line is never taller than 30% of the viewport. Font size and
// rendered width scale together, so a read pass then a write pass is nearly
// exact; a second pass corrects hinting drift. With JS off, the CSS clamp() sizes apply.

import { reduceMotion } from './motion';

const hero = document.querySelector<HTMLElement>('.hero');
const name = hero?.querySelector<HTMLElement>('.name');

if (hero && name) {
  const lines = [...name.querySelectorAll<HTMLElement>('.line')];
  const spans = lines.map((line) => line.querySelector<HTMLElement>('.fit'));
  const LINE_HEIGHT = 0.86;

  const fit = () => {
    // Read
    const column = name.clientWidth;
    if (!column) return;
    const cap = Math.min((window.innerHeight * 0.3) / LINE_HEIGHT, 340);
    const now = lines.map((line, i) => ({
      size: parseFloat(getComputedStyle(line).fontSize),
      width: spans[i]?.getBoundingClientRect().width ?? 0,
    }));
    // Write
    const write = (sizes: { size: number; width: number }[]) =>
      lines.forEach((line, i) => {
        const { size, width } = sizes[i]!;
        if (width > 0) line.style.fontSize = `${Math.min((size * column) / width, cap)}px`;
      });
    write(now);
    // Hinting can make width drift a few pixels from linear on some systems
    // (Linux CI does). One more read and write brings it back within a pixel.
    const again = lines.map((line, i) => ({
      size: parseFloat(getComputedStyle(line).fontSize),
      width: spans[i]?.getBoundingClientRect().width ?? 0,
    }));
    if (again.some((a) => a.width > 0 && a.size < cap - 0.5 && Math.abs(a.width - column) > 1)) write(again);
  };

  // Start the entrance straight away, as the reference does. The first fit
  // runs inside the first frame, when layout is already clean, rather than
  // forcing a layout of the whole page at startup; the name is hidden in its
  // masks until .ready, so nothing visible jumps. If Archivo arrives later the
  // lines refit, and the per-line fallback metrics keep that to a few pixels.
  // While the tunnel walk-out plays, the lede and buttons still fade in
  // underneath (they're the LCP element), but the name holds in its masks
  // and rises as the floodlight flare clears.
  const walkOut = document.documentElement.classList.contains('walkout-on');
  if (walkOut) hero.classList.add('hold');
  const rise = () => {
    if (walkOut && !hero.classList.contains('hold')) return;
    hero.classList.remove('hold');
    // The rise lasts about a second; after that the masks can come off.
    setTimeout(() => hero.classList.add('done'), reduceMotion() ? 0 : 1200);
  };
  if (walkOut) {
    // Fired by walkout.ts as the flare clears.
    addEventListener('djxi:intro-done', rise, { once: true });
    setTimeout(rise, 8000);
  }

  requestAnimationFrame(() => {
    fit();
    hero.classList.add('ready');
    if (!walkOut) rise();
  });

  document.fonts?.ready.then(fit);
  if (typeof ResizeObserver === 'function') new ResizeObserver(fit).observe(name);
  else addEventListener('resize', fit);
}
