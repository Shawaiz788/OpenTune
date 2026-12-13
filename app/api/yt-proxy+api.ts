/**
 * Official Expo Router API Proxy Route (`/api/yt-proxy`)
 *
 * Allows Expo Web (`localhost:8081` & `expo serve`) to reach YouTube Music InnerTube
 * and Spotify public embed endpoints without browser CORS blocks.
 * Native Android/iOS builds call endpoints directly and do not need this route.
 */

const ALLOWED_PROXY_HOSTS = new Set([
  'music.youtube.com',
  'www.youtube.com',
  'suggestqueries-clients6.youtube.com',
  'open.spotify.com',
  'clients5.google.com',
]);

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function POST(request: Request) {
  try {
    const payload = await request.json();
    const targetUrl = payload?.url;
    const method = payload?.method || 'GET';
    const headers = payload?.headers || {};
    const body = payload?.body;

    if (!targetUrl || typeof targetUrl !== 'string') {
      return Response.json(
        { error: 'Missing target url' },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const parsed = new URL(targetUrl);
    if (!ALLOWED_PROXY_HOSTS.has(parsed.hostname)) {
      return Response.json(
        { error: 'Host not allowed' },
        { status: 403, headers: CORS_HEADERS }
      );
    }

    const upstream = await fetch(targetUrl, {
      method,
      headers,
      body:
        body !== undefined
          ? typeof body === 'string'
            ? body
            : JSON.stringify(body)
          : undefined,
    });

    const text = await upstream.text();
    const contentType =
      upstream.headers.get('content-type') || 'application/json; charset=utf-8';

    return new Response(text, {
      status: upstream.status,
      headers: {
        ...CORS_HEADERS,
        'Content-Type': contentType,
      },
    });
  } catch (err: any) {
    return Response.json(
      { error: String(err?.message || err) },
      { status: 502, headers: CORS_HEADERS }
    );
  }
}
