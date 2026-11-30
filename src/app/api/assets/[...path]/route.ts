import { getBlobStorage } from '@/lib/storage';

export async function GET(
  _req: Request,
  context: { params: Promise<{ path: string[] }> }
) {
  const { path: segments } = await context.params;
  if (!segments || segments.length < 2) {
    return new Response('Not found', { status: 404 });
  }

  const blob = getBlobStorage();
  const result = await blob.readBuffer(segments.join('/'));
  if (!result) {
    return new Response('Not found', { status: 404 });
  }

  return new Response(new Uint8Array(result.buffer), {
    status: 200,
    headers: {
      'Content-Type': result.mimeType,
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  });
}
