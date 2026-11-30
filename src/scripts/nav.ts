// Mobile menu (native popover with a fallback) and the footer year. The
// current page is marked in the HTML, so there's nothing to track here.

const menu = document.getElementById('menu');
const button = document.querySelector<HTMLButtonElement>('.menu-btn');

if (menu && button) {
  const links = [...menu.querySelectorAll('a')];
  if ('popover' in HTMLElement.prototype) {
    links.forEach((a) => a.addEventListener('click', () => menu.hidePopover()));
  } else {
    // No popover support: toggle a class instead and handle Escape ourselves.
    button.removeAttribute('popovertarget');
    button.setAttribute('aria-expanded', 'false');
    const setOpen = (open: boolean) => {
      menu.classList.toggle('is-open', open);
      button.setAttribute('aria-expanded', String(open));
    };
    button.addEventListener('click', () => setOpen(!menu.classList.contains('is-open')));
    links.forEach((a) => a.addEventListener('click', () => setOpen(false)));
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && menu.classList.contains('is-open')) {
        setOpen(false);
        button.focus();
      }
    });
  }
}

const year = String(new Date().getFullYear());
document.querySelectorAll('[data-year]').forEach((el) => {
  el.textContent = year;
});

export {};
