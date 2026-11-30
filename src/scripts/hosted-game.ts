// Hosted games (single-file builds in /games/<id>/). Nothing downloads until
// Play is pressed. Wide screens mount an iframe in the stage with a toolbar;
// at 720px and below the game opens in the full-screen sheet instead.

import { openSheet } from './dialog';

const small = matchMedia('(max-width: 720px)');
const doc = document as Document & { webkitFullscreenEnabled?: boolean };
const canFull = !!(doc.fullscreenEnabled || doc.webkitFullscreenEnabled);

async function reachable(src: string) {
  // Opened from disk there's nothing to check against.
  if (!/^https?:$/.test(location.protocol)) return true;
  try {
    const res = await fetch(src, { method: 'HEAD', cache: 'no-store' });
    return res.ok;
  } catch {
    return false;
  }
}

document.querySelectorAll<HTMLElement>('[data-hosted]').forEach((panel) => {
  const src = panel.dataset.src!;
  const title = panel.dataset.title!;
  const poster = panel.querySelector<HTMLElement>('[data-poster]');
  const live = panel.querySelector<HTMLElement>('[data-live]');
  const frame = panel.querySelector<HTMLElement>('[data-frame]');
  const status = panel.querySelector<HTMLElement>('[data-status]');
  const play = panel.querySelector<HTMLButtonElement>('[data-play]');
  const err = panel.querySelector<HTMLElement>('[data-err]');
  const full = panel.querySelector<HTMLButtonElement>('[data-full]');
  const stop = panel.querySelector<HTMLButtonElement>('[data-stop]');
  if (!poster || !live || !frame || !status || !play || !err || !full || !stop) return;

  const label = play.textContent;

  play.addEventListener('click', async () => {
    err.hidden = true;
    play.disabled = true;
    play.textContent = 'Loading…';
    const ok = await reachable(src);
    play.disabled = false;
    play.textContent = label;
    if (!ok) {
      err.textContent = `${title} didn't load. Try again, or open it in a new tab.`;
      err.hidden = false;
      return;
    }
    if (small.matches && openSheet({ title, src, own: true, from: play })) return;

    poster.hidden = true;
    live.hidden = false;
    frame.classList.remove('ready');
    status.textContent = 'Loading…';
    const iframe = document.createElement('iframe');
    iframe.src = src;
    iframe.title = title;
    // Same-origin and needs localStorage, so no sandbox.
    iframe.setAttribute('allow', 'fullscreen; clipboard-write; web-share');
    iframe.addEventListener(
      'load',
      () => {
        frame.classList.add('ready');
        status.textContent = 'Playing. Progress saves on this device.';
        iframe.focus();
      },
      { once: true },
    );
    frame.replaceChildren(iframe);
  });

  stop.addEventListener('click', () => {
    frame.replaceChildren();
    live.hidden = true;
    poster.hidden = false;
    status.textContent = '';
    play.focus();
  });

  full.hidden = !canFull;
  full.addEventListener('click', () => {
    const el = frame as HTMLElement & { webkitRequestFullscreen?: () => void };
    if (el.requestFullscreen) el.requestFullscreen().catch(() => undefined);
    else el.webkitRequestFullscreen?.();
  });
});
