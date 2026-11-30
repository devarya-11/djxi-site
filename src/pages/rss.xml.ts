import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { getPublishedPosts } from '../lib/posts';

export async function GET(context: APIContext) {
  const posts = await getPublishedPosts();
  return rss({
    title: 'Real Madrid Room, Devarya Jhunjhunwala',
    description: "Writing on Real Madrid: the XI I'd pick, the tactics, the match takes.",
    site: context.site!,
    items: posts.map((post) => ({
      title: post.data.title,
      description: post.data.excerpt,
      pubDate: post.data.date,
      link: `/room/${post.id}/`,
      categories: [post.data.category],
    })),
    customData: '<language>en-in</language>',
  });
}
