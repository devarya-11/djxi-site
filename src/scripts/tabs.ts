// WAI-ARIA tabs for the games shelf: roving tabindex, arrow keys in both
// orientations, Home and End, automatic activation. Native games load their
// script the first time their tab opens.

import { reduceMotion } from './motion';

const shelf = document.querySelector<HTMLElement>('.shelf[role="tablist"]');
const loaders: Record<string, () => Promise<unknown>> = {
  penalty: () => import('./penalty'),
};
const loaded = new Set<string>();

if (shelf) {
  const tabs = [...shelf.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
  const panelOf = (tab: HTMLElement) => document.getElementById(tab.getAttribute('aria-controls') ?? '');

  const boot = (panel: HTMLElement | null) => {
    const id = panel?.dataset.native;
    if (!id || loaded.has(id) || !loaders[id]) return;
    loaded.add(id);
    loaders[id]!().catch(() => loaded.delete(id));
  };

  const select = (tab: HTMLButtonElement, focus = false) => {
    if (tab.getAttribute('aria-selected') === 'true') {
      if (focus) tab.focus();
      return;
    }
    const apply = () => {
      for (const t of tabs) {
        const on = t === tab;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        const panel = panelOf(t);
        if (panel) panel.hidden = !on;
      }
      boot(panelOf(tab));
    };
    if ('startViewTransition' in document && !reduceMotion()) document.startViewTransition(apply);
    else apply();
    if (focus) tab.focus();
    tab.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: reduceMotion() ? 'auto' : 'smooth' });
  };

  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => select(tab));
    tab.addEventListener('keydown', (e) => {
      let j = -1;
      if (e.key === 'ArrowDown' || e.key === 'ArrowRight') j = (i + 1) % tabs.length;
      else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') j = (i - 1 + tabs.length) % tabs.length;
      else if (e.key === 'Home') j = 0;
      else if (e.key === 'End') j = tabs.length - 1;
      if (j > -1) {
        e.preventDefault();
        select(tabs[j]!, true);
      }
    });
  });

  // The shelf is a column on wide screens and a scrolling row on narrow ones.
  const narrow = matchMedia('(max-width: 980px)');
  const orient = () => shelf.setAttribute('aria-orientation', narrow.matches ? 'horizontal' : 'vertical');
  orient();
  narrow.addEventListener('change', orient);

  boot(panelOf(tabs.find((t) => t.getAttribute('aria-selected') === 'true') ?? tabs[0]!));
}
