// Only documents under /player use this worker. No tokens or audio are cached.
self.addEventListener('install', (event) => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (
    request.method !== 'GET' ||
    url.origin !== self.location.origin ||
    !/^\/player\/stream\/[0-9a-f-]{36}\/(preview|full)$/.test(url.pathname)
  )
    return;
  event.respondWith(stream(event));
});

async function stream({ request, clientId }) {
  const client = clientId && (await self.clients.get(clientId));
  if (!client) return new Response(null, { status: 403 });
  const { port1, port2 } = new MessageChannel();
  const range = request.headers.get('range');
  // The initiating tab owns the session and retries 401 through withSession.
  const reply = await new Promise((resolve) => {
    const timer = setTimeout(() => resolve({ status: 504 }), 55000);
    port1.onmessage = ({ data }) => {
      clearTimeout(timer);
      resolve(data);
    };
    client.postMessage({ type: 'flare:range', url: request.url, range }, [port2]);
  });
  port1.close();
  if (reply.status !== 206) return new Response(null, { status: reply.status });
  const headers = new Headers({
    'Content-Type': 'audio/mpeg',
    'Content-Length': String(reply.length),
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'private, no-store',
  });
  if (range) headers.set('Content-Range', reply.contentRange);
  return new Response(reply.body, { status: range ? 206 : 200, headers });
}
