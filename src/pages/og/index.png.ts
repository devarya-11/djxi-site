import { homeImage } from '../../lib/og';

export async function GET() {
  return new Response(new Uint8Array(await homeImage()), { headers: { 'Content-Type': 'image/png' } });
}
