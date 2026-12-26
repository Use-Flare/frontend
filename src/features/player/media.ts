import axios from 'axios';
import { z } from 'zod';
import { withSession } from '@/features/auth/session';
import { apiClient } from '@/shared/api/apiClient';
import { getApiErrorKey } from '@/shared/api/apiError';

export type Mode = 'preview' | 'full';
export const trackId = z.uuid();
export const validFile = (file: File) =>
  /\.(wav|mp3)$/i.test(file.name) && file.size > 0 && file.size <= 20 * 1024 * 1024;

export function mediaError(error: unknown) {
  if (axios.isAxiosError(error)) {
    switch (error.response?.status) {
      case 413:
        return 'player.invalidFile';
      case 416:
        return 'player.rangeFailed';
      case 422:
        return 'player.decode';
      case 404:
        return 'player.missing';
    }
  }
  return getApiErrorKey(error);
}

export async function upload(file: File, signal: AbortSignal) {
  const form = new FormData();
  form.append('file', file);
  const response = await withSession((token) =>
    apiClient.post('/audio', form, {
      signal,
      timeout: 210000,
      headers: { Authorization: 'Bearer ' + token },
    }),
  );
  return z.object({ id: trackId }).parse(response.data).id;
}

export async function prepareWorker() {
  if (!navigator.serviceWorker || !window.isSecureContext) throw new Error('Unsupported');
  const sw = navigator.serviceWorker;
  const script = new URL('/flare-media.js', location.origin).href;
  await sw.register(script, { scope: '/player' });
  if (sw.controller?.scriptURL === script) return;
  await new Promise<void>((resolve, reject) => {
    function finish() {
      sw.removeEventListener('controllerchange', check);
      clearTimeout(timer);
      if (sw.controller?.scriptURL === script) resolve();
      else reject(new Error('Media worker unavailable'));
    }
    function check() {
      if (sw.controller?.scriptURL === script) finish();
    }
    const timer = window.setTimeout(finish, 10000);
    sw.addEventListener('controllerchange', check);
    check();
  });
}

export function sourceUrl(id: string, mode: Mode) {
  return new URL('/player/stream/' + id + '/' + mode, location.origin).href;
}

// Only service the current audio element. Never use a URL supplied by a message as an API target.
export function connectMedia(
  id: string,
  mode: Mode,
  report: (range: string) => void,
  fail: (key: string) => void,
) {
  const controller = new AbortController();
  const url = sourceUrl(id, mode);
  const path = '/audio/' + trackId.parse(id) + (mode === 'preview' ? '?preview=true' : '');
  async function receive(event: MessageEvent) {
    const port = event.ports[0];
    if (
      event.source !== navigator.serviceWorker.controller ||
      event.data?.type !== 'flare:range' ||
      !port ||
      event.data.url !== url
    )
      return;
    const range = event.data.range ?? 'bytes=0-';
    try {
      if (!/^bytes=\d+-\d*$/.test(range)) {
        port.postMessage({ status: 416 });
        fail('player.rangeFailed');
        return;
      }
      const response = await withSession((token) =>
        apiClient.get<ReadableStream<Uint8Array>>(path, {
          signal: controller.signal,
          adapter: 'fetch',
          responseType: 'stream',
          timeout: 0,
          headers: { Authorization: 'Bearer ' + token, Range: range, Accept: 'audio/mpeg' },
        }),
      );
      if (controller.signal.aborted) {
        port.postMessage({ status: 410 });
        return;
      }
      const contentRange = String(response.headers['content-range']);
      const match = /^bytes (\d+)-(\d+)\/(\d+)$/.exec(contentRange);
      const [start, end] = range.slice(6).split('-');
      if (
        response.status !== 206 ||
        !match ||
        Number(match[1]) !== Number(start) ||
        Number(match[2]) !== Math.min(end ? Number(end) : Infinity, Number(match[3]) - 1) ||
        Number(match[2]) < Number(start) ||
        !/^audio\/mpeg/i.test(String(response.headers['content-type'] ?? ''))
      ) {
        void response.data.cancel().catch(() => undefined);
        port.postMessage({ status: 502 });
        fail('player.rangeFailed');
        return;
      }
      report(contentRange);
      const meta = { status: 206, contentRange, length: Number(match[2]) - Number(start) + 1 };
      // Transfer the stream directly where supported. Older engines buffer the requested range.
      try {
        port.postMessage({ ...meta, body: response.data }, [response.data]);
      } catch {
        const body = await new Response(response.data).arrayBuffer();
        port.postMessage({ ...meta, body }, [body]);
      }
    } catch (error) {
      port.postMessage({
        status: axios.isAxiosError(error) ? (error.response?.status ?? 502) : 502,
      });
      if (!controller.signal.aborted) fail(mediaError(error));
    } finally {
      port.close();
    }
  }
  navigator.serviceWorker.addEventListener('message', receive);
  return () => {
    navigator.serviceWorker.removeEventListener('message', receive);
    controller.abort();
  };
}
