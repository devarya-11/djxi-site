import type { APIContext } from 'astro';
import { postImage } from '../../../lib/og';
import { getPublishedPosts, type Post } from '../../../lib/posts';

export async function getStaticPaths() {
  const posts = await getPublishedPosts();
  return posts.map((post) => ({ params: { slug: post.id }, props: { post } }));
}

export async function GET({ props }: APIContext<{ post: Post }>) {
  const png = await postImage({ title: props.post.data.title, category: props.post.data.category });
  return new Response(new Uint8Array(png), { headers: { 'Content-Type': 'image/png' } });
}
