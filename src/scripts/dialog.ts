// Shared <dialog> behaviour: backdrop click and Close buttons dismiss, focus
// goes back to whatever opened the dialog, and the game sheet empties itself
// on close so the iframe stops running.

const opener = new WeakMap<HTMLDialogElement, HTMLElement | null>();

export function showDialog(dialog: HTMLDialogElement, from?: HTMLElement | null) {
  opener.set(dialog, from ?? (document.activeElement as HTMLElement | null));
  dialog.showModal();
}

document.querySelectorAll('dialog').forEach((dialog) => {
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) dialog.close();
  });
  dialog.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => dialog.close()));
  dialog.addEventListener('close', () => {
    const from = opener.get(dialog);
    if (from?.isConnected) from.focus();
  });
});

const sheet = document.getElementById('sheet') as HTMLDialogElement | null;
const sheetBody = document.getElementById('sheetBody');
sheet?.addEventListener('close', () => {
  sheetBody?.replaceChildren();
  sheetBody?.classList.remove('ready');
});

/**
 * Open a page in the full-screen sheet. Our own games are same-origin and
 * need localStorage, so they are not sandboxed; third-party embeds are.
 * Returns false when <dialog> isn't supported, so the caller can fall back.
 */
export function openSheet(opts: { title: string; src: string; own: boolean; from?: HTMLElement | null }) {
  if (!sheet || !sheetBody || typeof sheet.showModal !== 'function') return false;
  document.getElementById('sheetTitle')!.textContent = opts.title;
  (document.getElementById('sheetTab') as HTMLAnchorElement).href = opts.src;
  const frame = document.createElement('iframe');
  frame.src = opts.src;
  frame.title = opts.title;
  frame.setAttribute('allow', 'fullscreen; clipboard-write; web-share');
  if (!opts.own) frame.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-popups');
  frame.addEventListener('load', () => sheetBody.classList.add('ready'), { once: true });
  sheetBody.classList.remove('ready');
  sheetBody.replaceChildren(frame);
  showDialog(sheet, opts.from);
  return true;
}

// Project rows with an embedUrl open in the sheet, sandboxed.
document.addEventListener('click', (e) => {
  const button = (e.target as Element).closest<HTMLButtonElement>('button[data-embed]');
  if (!button) return;
  const src = button.dataset.embed!;
  if (!openSheet({ title: button.dataset.title ?? 'Project', src, own: false, from: button })) {
    window.open(src, '_blank', 'noopener');
  }
});
