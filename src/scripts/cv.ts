// CV page: reveal blocks as they scroll in, and count the highlight numbers up once.
// Everything is already in the HTML, so without JS (or with reduced motion) nothing moves.

const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const blocks = document.querySelectorAll<HTMLElement>('[data-reveal]');

if (still || !('IntersectionObserver' in window)) {
  blocks.forEach((b) => b.classList.add('in'));
} else {
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        e.target.classList.add('in');
        io.unobserve(e.target);
      }
    },
    { rootMargin: '0px 0px -8% 0px' },
  );
  blocks.forEach((b) => io.observe(b));

  // "1,200+" counts 0 → 1,200 and keeps its "+"; "300%" keeps its "%".
  for (const el of document.querySelectorAll<HTMLElement>('.stat-v [data-count]')) {
    const final = el.dataset.count!;
    const m = final.match(/^(\D*)([\d,]+)(\D*)$/);
    if (!m) continue;
    const [, pre, digits, post] = m;
    const target = Number(digits!.replace(/,/g, ''));
    const fmt = (n: number) => pre + (digits!.includes(',') ? n.toLocaleString('en-GB') : String(n)) + post;
    const t0 = performance.now() + 250;
    const dur = 1100;
    const tick = (t: number) => {
      const p = Math.min(Math.max((t - t0) / dur, 0), 1);
      el.textContent = fmt(Math.round(target * (1 - (1 - p) ** 3)));
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
}
