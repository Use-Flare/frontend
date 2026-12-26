/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { afterEach, describe, expect, it, vi } from 'vitest';

// Vite serves public/ as-is. Exercise the actual classic worker script in its own global scope.
const script = readFileSync('public/flare-media.js', 'utf8');
const path = '/player/stream/550e8400-e29b-41d4-a716-446655440000/preview';
const url = location.origin + path;

type Incoming = {
  request: Request;
  clientId: string;
  respondWith: (response: Promise<Response>) => void;
};
function fetchAudio(
  range: string | null,
  options: {
    url?: string;
    method?: string;
    clientId?: string;
    status?: number;
    timeout?: boolean;
  } = {},
) {
  let onFetch!: (event: Incoming) => void;
  const close = vi.fn();
  const postMessage = vi.fn((_message: unknown, [port]: [{ send: (data: unknown) => void }]) => {
    if (!options.timeout)
      port.send({
        status: options.status ?? 206,
        contentRange: 'bytes 0-2/3',
        length: 3,
        body: new Uint8Array([10, 20, 30]),
      });
  });
  class Channel {
    port1 = { close, onmessage: (_event: { data: unknown }) => {} };
    port2 = { send: (data: unknown) => this.port1.onmessage({ data }) };
  }
  const get = vi.fn(async () => ({ postMessage }));
  runInNewContext(script, {
    self: {
      location: { origin: location.origin },
      clients: { get },
      addEventListener: (type: string, handler: typeof onFetch) => {
        if (type === 'fetch') onFetch = handler;
      },
    },
    URL,
    Headers,
    Response,
    MessageChannel: Channel,
    setTimeout,
    clearTimeout,
  });
  let response: Promise<Response> | undefined;
  onFetch({
    clientId: options.clientId ?? 'tab-1',
    request: new Request(options.url ?? url, {
      method: options.method ?? 'GET',
      headers: range ? { Range: range } : {},
    }),
    respondWith(result) {
      response = result;
    },
  });
  return { response, postMessage, get, close };
}

afterEach(() => vi.useRealTimers());

describe('HTML audio service worker', () => {
  it('passes a single range to the requesting tab and exposes private partial audio', async () => {
    const result = fetchAudio('bytes=0-2');
    const res = await result.response;
    expect(result.get).toHaveBeenCalledWith('tab-1');
    expect(result.postMessage).toHaveBeenCalledOnce();
    const [message, ports] = result.postMessage.mock.calls[0]!;
    expect(message).toEqual({ type: 'flare:range', url, range: 'bytes=0-2' });
    expect(ports).toHaveLength(1);
    expect(res?.status).toBe(206);
    expect(res?.headers.get('Content-Range')).toBe('bytes 0-2/3');
    expect(res?.headers.get('Accept-Ranges')).toBe('bytes');
    expect(res?.headers.get('Cache-Control')).toContain('no-store');
    expect(res?.headers.get('Content-Type')).toBe('audio/mpeg');
    expect(res?.headers.get('Content-Length')).toBe('3');
    expect(new Uint8Array(await res!.arrayBuffer())).toEqual(new Uint8Array([10, 20, 30]));
    expect(result.close).toHaveBeenCalledOnce();
  });

  it('returns 200 without Content-Range for a browser request without Range', async () => {
    const res = await fetchAudio(null).response;
    expect(res?.status).toBe(200);
    expect(res?.headers.has('Content-Range')).toBe(false);
  });

  it('does not intercept API calls, other origins or POST requests', () => {
    for (const options of [
      { url: location.origin + '/api/audio' },
      { url: 'https://example.org' + path },
      { method: 'POST' },
    ]) {
      const result = fetchAudio(null, options);
      expect(result.response).toBeUndefined();
      expect(result.get).not.toHaveBeenCalled();
    }
  });

  it('does not ask another tab for audio when clientId is absent', async () => {
    const result = fetchAudio(null, { clientId: '' });
    expect((await result.response)?.status).toBe(403);
    expect(result.postMessage).not.toHaveBeenCalled();
  });

  it('forwards a range rejection without returning audio bytes', async () => {
    const res = await fetchAudio('bytes=500-', { status: 416 }).response;
    expect(res?.status).toBe(416);
    expect(res?.body).toBeNull();
  });

  it('closes the message port on timeout', async () => {
    vi.useFakeTimers();
    const result = fetchAudio(null, { timeout: true });
    await vi.advanceTimersByTimeAsync(55000);
    expect((await result.response)?.status).toBe(504);
    expect(result.close).toHaveBeenCalledOnce();
  });
});
