const ALLOWED_HOSTS = new Set([
  'image.tmdb.org',
  'upload.wikimedia.org',
  'm.media-amazon.com',
  'ia.media-imdb.com',
  'is1-ssl.mzstatic.com',
  'is2-ssl.mzstatic.com',
  'is3-ssl.mzstatic.com',
  'is4-ssl.mzstatic.com',
  'is5-ssl.mzstatic.com',
]);

export async function onRequestGet(context) {
  const reqUrl = new URL(context.request.url);
  const rawTarget = reqUrl.searchParams.get('url') || '';
  let target;
  try {
    target = new URL(rawTarget);
  } catch {
    return new Response('Invalid URL', { status: 400 });
  }

  if (target.protocol !== 'https:' || !ALLOWED_HOSTS.has(target.hostname)) {
    return new Response('Host not allowed', { status: 403 });
  }

  const upstream = await fetch(target.toString(), {
    headers: { Accept: 'image/*' },
  });
  if (!upstream.ok) {
    return new Response('Upstream image fetch failed', { status: upstream.status });
  }

  const contentType = upstream.headers.get('content-type') || 'image/jpeg';
  return new Response(upstream.body, {
    status: 200,
    headers: {
      'Content-Type': contentType,
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'public, max-age=86400',
    },
  });
}
