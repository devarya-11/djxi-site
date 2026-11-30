// Org filter for the project list. Rows are server-rendered; this only hides
// and shows them, and announces the new count.

const seg = document.getElementById('seg');
const list = document.getElementById('plist');
const status = document.getElementById('plistStatus');

if (seg && list && status) {
  const rows = [...list.querySelectorAll<HTMLElement>('.prow')];
  const empty = list.querySelector<HTMLElement>('.p-empty');
  const buttons = [...seg.querySelectorAll<HTMLButtonElement>('button[data-org]')];

  const render = (org: string) => {
    let shown = 0;
    for (const row of rows) {
      const show = org === 'All' || row.dataset.org === org;
      row.hidden = !show;
      if (show) shown++;
    }
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.org === org)));
    if (empty) empty.hidden = shown > 0;
    status.textContent =
      shown === 0
        ? 'No projects for this filter.'
        : org === 'All'
          ? `Showing all ${shown} projects.`
          : `Showing ${shown} ${org} project${shown === 1 ? '' : 's'}.`;
  };

  const onClick = (e: Event) => {
    const target = (e.target as Element).closest<HTMLElement>('[data-org]');
    if (target && target.tagName === 'BUTTON') render(target.dataset.org ?? 'All');
  };
  seg.addEventListener('click', onClick);
  empty?.addEventListener('click', onClick);
}

export {};
