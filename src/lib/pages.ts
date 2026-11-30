// The site's pages, in reading order. Nav, the homepage index, the footer and
// the "next page" link at the foot of each page all read this list.

export const pages = [
  { id: 'about', href: '/about/', label: 'About' },
  { id: 'work', href: '/work/', label: 'Work' },
  { id: 'cv', href: '/cv/', label: 'CV' },
  { id: 'projects', href: '/projects/', label: 'Projects' },
  // Not /games/: that path holds the hosted game builds and their own headers.
  { id: 'games', href: '/play/', label: 'Games' },
  { id: 'room', href: '/room/', label: 'Real Madrid Room' },
  { id: 'contact', href: '/contact/', label: 'Contact' },
] as const;

export type PageId = (typeof pages)[number]['id'];

export const pageNumber = (id: PageId) => String(pages.findIndex((p) => p.id === id) + 1).padStart(2, '0');

/** The page after this one, wrapping round to the first. */
export const nextPage = (id: PageId) => pages[(pages.findIndex((p) => p.id === id) + 1) % pages.length]!;
