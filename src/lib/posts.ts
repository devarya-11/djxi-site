import { getCollection, type CollectionEntry } from 'astro:content';

export type Post = CollectionEntry<'posts'>;

/** Published posts newest first, then drafts by `order` and title. */
export async function getPosts(): Promise<Post[]> {
  const posts = await getCollection('posts');
  return posts.sort((a, b) => {
    if (a.data.draft !== b.data.draft) return a.data.draft ? 1 : -1;
    if (!a.data.draft) return (b.data.date?.getTime() ?? 0) - (a.data.date?.getTime() ?? 0);
    return (a.data.order ?? 999) - (b.data.order ?? 999) || a.data.title.localeCompare(b.data.title);
  });
}

export async function getPublishedPosts(): Promise<Post[]> {
  return (await getPosts()).filter((p) => !p.data.draft);
}

export const formatDate = (d: Date) =>
  d.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
