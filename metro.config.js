const { getDefaultConfig } = require('expo/metro-config');

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

const ALLOWED_PROXY_HOSTS = new Set([
  'music.youtube.com',
  'www.youtube.com',
  'suggestqueries-clients6.youtube.com',
  'open.spotify.com',
  'clients5.google.com',
]);

/**
 * Lightweight dev-only CORS proxy for `expo start --web` so YouTube Music
 * InnerTube calls work seamlessly on localhost without browser CORS blocks.
 * Does not affect Android/iOS native builds.
 */
config.server = {
  ...config.server,
  enhanceMiddleware: (metroMiddleware) => {
    return async (req, res, next) => {
      if (req.url && req.url.startsWith('/api/yt-proxy')) {
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

        if (req.method === 'OPTIONS') {
          res.statusCode = 204;
          res.end();
          return;
        }

        try {
          const chunks = [];
          for await (const chunk of req) {
            chunks.push(chunk);
          }
          const rawBody = Buffer.concat(chunks).toString('utf8');
          const payload = rawBody ? JSON.parse(rawBody) : {};
          const targetUrl = payload.url;
          const method = payload.method || 'GET';
          const headers = payload.headers || {};
          const body = payload.body;

          if (!targetUrl || typeof targetUrl !== 'string') {
            res.statusCode = 400;
            res.end(JSON.stringify({ error: 'Missing target url' }));
            return;
          }

          const parsed = new URL(targetUrl);
          if (!ALLOWED_PROXY_HOSTS.has(parsed.hostname)) {
            res.statusCode = 403;
            res.end(JSON.stringify({ error: 'Host not allowed' }));
            return;
          }

          const upstream = await fetch(targetUrl, {
            method,
            headers,
            body: body !== undefined ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined,
          });

          const text = await upstream.text();
          res.statusCode = upstream.status;
          res.setHeader(
            'Content-Type',
            upstream.headers.get('content-type') || 'application/json; charset=utf-8'
          );
          res.end(text);
        } catch (err) {
          res.statusCode = 502;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: String(err && err.message ? err.message : err) }));
        }
        return;
      }

      return metroMiddleware(req, res, next);
    };
  },
};

module.exports = config;
