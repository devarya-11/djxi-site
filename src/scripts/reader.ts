// Published Real Madrid Room posts are real links to /room/<slug>/. A plain
// click opens the post in the reader dialog instead; modified clicks (new
// tab, new window), no-JS and sharing all use the real URL.

import { showDialog } from './dialog';

const reader = document.getElementById('reader') as HTMLDialogElement | null;
const body = document.getElementById('readerBody');
const pageLink = document.getElementById('readerPage') as HTMLAnchorElement | null;

const note = (text: string, href?: string) => {
  const p = document.createElement('p');
  p.className = 'reader-note';
  p.textContent = text;
  if (href) {
    const a = document.createElement('a');
    a.href = href;
    a.textContent = 'Open it as a page instead.';
    p.append(' ', a);
  }
  return p;
};

if (reader && body && pageLink && typeof reader.showModal === 'function') {
  document.addEventListener('click', async (e) => {
    const link = (e.target as Element).closest<HTMLAnchorElement>('a[data-reader]');
    if (!link || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)
      return;
    e.preventDefault();

    const href = link.href;
    pageLink.href = href;
    pageLink.hidden = false; // GEV posts hide it
    reader.setAttribute('aria-label', link.textContent?.trim() || 'Real Madrid Room post');
    body.replaceChildren(note('Loading…'));
    body.setAttribute('aria-busy', 'true');
    showDialog(reader, link);
    reader.scrollTop = 0;

    try {
      const res = await fetch(href);
      if (!res.ok) throw new Error(String(res.status));
      const doc = new DOMParser().parseFromString(await res.text(), 'text/html');
      const article = doc.querySelector('.post-article');
      if (!article) throw new Error('no article');
      body.replaceChildren(document.importNode(article, true));
    } catch {
      body.replaceChildren(note("This post didn't load.", href));
    } finally {
      body.removeAttribute('aria-busy');
    }
  });
}
