import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { authApi } from '@/features/auth/authApi';
import { login, logout } from '@/features/auth/session';
import { apiClient } from '@/shared/api/apiClient';
import { connectMedia, mediaError, prepareWorker, sourceUrl, upload, validFile } from './media';
import type { Mode } from './media';

const id = '550e8400-e29b-41d4-a716-446655440000';
const credentials = { email: 'audio@example.org', password: 'test-only' };
const scriptURL = new URL('/flare-media.js', location.origin).href;
const httpError = (status: number) => ({ isAxiosError: true, response: { status } });
const report = vi.fn();
const fail = vi.fn();
const worker = Object.assign(new EventTarget(), {
  controller: { scriptURL },
  register: vi.fn(async () => undefined),
});
let detach: (() => void) | undefined;

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal('isSecureContext', true);
  vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { serviceWorker: worker }));
  worker.controller = { scriptURL };
});

afterEach(() => {
  detach?.();
  detach = undefined;
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('Service worker registration', () => {
  it('refuses insecure contexts before registering', async () => {
    vi.stubGlobal('isSecureContext', false);
    await expect(prepareWorker()).rejects.toThrow('Unsupported');
    expect(worker.register).not.toHaveBeenCalled();
  });

  it('accepts an already controlled player page', async () => {
    await prepareWorker();
    expect(worker.register).toHaveBeenCalledWith(scriptURL, { scope: '/player' });
  });

  it('waits for control by the media worker on first load', async () => {
    worker.controller = { scriptURL: 'about:blank' };
    const ready = prepareWorker();
    await Promise.resolve();
    worker.dispatchEvent(new Event('controllerchange'));
    worker.controller = { scriptURL };
    worker.dispatchEvent(new Event('controllerchange'));
    await expect(ready).resolves.toBeUndefined();
  });

  it('stops waiting if the wrong worker stays active', async () => {
    vi.useFakeTimers();
    worker.controller = { scriptURL: 'about:blank' };
    const result = expect(prepareWorker()).rejects.toThrow('unavailable');
    await vi.advanceTimersByTimeAsync(10000);
    await result;
  });
});

describe('BE-005 file limits and errors', () => {
  it.each([
    ['empty.wav', 0, false],
    ['voice.WAV', 1, true],
    ['recording.Mp3', 20971520, true],
    ['long.wav', 20971521, false],
    ['track.mp3.exe', 10, false],
    ['song.aac', 1024, false],
  ] as const)('checks %s (%i bytes)', (name, size, expected) => {
    const file = new File([], name);
    Object.defineProperty(file, 'size', { value: size });
    expect(validFile(file)).toBe(expected);
  });

  it.each([
    [404, 'player.missing'],
    [413, 'player.invalidFile'],
    [416, 'player.rangeFailed'],
    [422, 'player.decode'],
    [429, 'errors.tooManyRequests'],
    [503, 'errors.server'],
  ] as const)('maps HTTP %i to user feedback', (status, key) => {
    expect(mediaError(httpError(status))).toBe(key);
  });
});

// Simulate the tab side of MessageChannel. Keep the actual session/refresh implementation.
function request(
  mode: Mode,
  range: string | null,
  options: { foreign?: boolean; url?: string; fallback?: boolean } = {},
) {
  const postMessage = vi.fn();
  if (options.fallback)
    postMessage.mockImplementationOnce(() => {
      throw new DOMException('Cannot transfer', 'DataCloneError');
    });
  let finish!: () => void;
  const closed = new Promise<void>((resolve) => {
    finish = resolve;
  });
  worker.dispatchEvent(
    Object.assign(new Event('message'), {
      source: options.foreign ? {} : worker.controller,
      data: { type: 'flare:range', range, url: options.url ?? sourceUrl(id, mode) },
      ports: [{ postMessage, close: finish }],
    }),
  );
  return { postMessage, closed };
}

function response(contentRange = 'bytes 0-3/4', status = 206, type = 'audio/mpeg') {
  const data = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(new Uint8Array([5, 6, 7, 8]));
      controller.close();
    },
  });
  return { status, headers: { 'content-type': type, 'content-range': contentRange }, data };
}

describe('Authenticated Media transport', () => {
  beforeEach(async () => {
    vi.spyOn(authApi, 'login').mockResolvedValue({
      accessToken: 'first',
      refreshToken: 'a'.repeat(64),
      expiresIn: 900,
    });
    vi.spyOn(authApi, 'me').mockResolvedValue({
      ...credentials,
      id,
      role: 'Listener',
      blocked: false,
    });
    vi.spyOn(authApi, 'logout').mockResolvedValue(undefined);
    vi.spyOn(authApi, 'refresh').mockResolvedValue({
      accessToken: 'second',
      refreshToken: 'b'.repeat(64),
      expiresIn: 900,
    });
    await login(credentials);
  });
  afterEach(async () => {
    await logout();
  });

  it('uploads multipart file with Bearer authentication and uses only the returned UUID', async () => {
    const post = vi
      .spyOn(apiClient, 'post')
      .mockResolvedValue({ status: 201, data: { id, stream: 'https://invalid.example' } });
    const file = new File(['audio'], 'take.wav');
    const { signal } = new AbortController();
    expect(await upload(file, signal)).toBe(id);
    const [url, body, config] = post.mock.calls[0]!;
    expect(url).toBe('/audio');
    expect((body as FormData).get('file')).toBe(file);
    expect(config).toMatchObject({ signal, headers: { Authorization: 'Bearer first' } });
    post.mockResolvedValueOnce({ status: 201, data: { id: 'invalid' } });
    await expect(upload(file, signal)).rejects.toThrow();
  });

  it('forwards a bounded preview range, including the end byte, without exposing credentials', async () => {
    const media = response('bytes 4-7/20');
    const get = vi.spyOn(apiClient, 'get').mockResolvedValue(media);
    detach = connectMedia(id, 'preview', report, fail);
    const port = request('preview', 'bytes=4-7');
    await port.closed;
    expect(get).toHaveBeenCalledWith(
      '/audio/' + id + '?preview=true',
      expect.objectContaining({
        responseType: 'stream',
        headers: expect.objectContaining({ Range: 'bytes=4-7', Authorization: 'Bearer first' }),
      }),
    );
    expect(port.postMessage).toHaveBeenCalledWith(
      { status: 206, contentRange: 'bytes 4-7/20', length: 4, body: media.data },
      [media.data],
    );
    expect(report).toHaveBeenCalledWith('bytes 4-7/20');
    expect(fail).not.toHaveBeenCalled();
  });

  it('replays the same full-track range after a single token rotation on 401', async () => {
    const get = vi
      .spyOn(apiClient, 'get')
      .mockRejectedValueOnce(httpError(401))
      .mockResolvedValueOnce(response('bytes 12-15/16'));
    detach = connectMedia(id, 'full', report, fail);
    const port = request('full', 'bytes=12-');
    await port.closed;
    expect(authApi.refresh).toHaveBeenCalledTimes(1);
    expect(
      get.mock.calls.map(([url, config]) => [
        url,
        config?.headers?.Range,
        config?.headers?.Authorization,
      ]),
    ).toEqual([
      ['/audio/' + id, 'bytes=12-', 'Bearer first'],
      ['/audio/' + id, 'bytes=12-', 'Bearer second'],
    ]);
    expect(report).toHaveBeenCalledWith('bytes 12-15/16');
  });

  it('buffers only the requested response when the stream cannot be transferred', async () => {
    const get = vi.spyOn(apiClient, 'get').mockResolvedValue(response());
    detach = connectMedia(id, 'full', report, fail);
    const port = request('full', null, { fallback: true });
    await port.closed;
    expect(get.mock.calls[0]![1]?.headers?.Range).toBe('bytes=0-');
    const reply = port.postMessage.mock.calls[1]![0];
    expect(reply.status).toBe(206);
    expect(Array.from(new Uint8Array(reply.body))).toEqual([5, 6, 7, 8]);
  });

  it('ignores a foreign sender, a different track and the inactive mode', () => {
    const get = vi.spyOn(apiClient, 'get').mockResolvedValue(response());
    detach = connectMedia(id, 'full', report, fail);
    request('full', null, { foreign: true });
    request('full', null, { url: 'https://example.org/audio' });
    request('preview', null);
    expect(get).not.toHaveBeenCalled();
  });

  it('rejects multipart ranges before reaching the server', async () => {
    const get = vi.spyOn(apiClient, 'get').mockResolvedValue(response());
    detach = connectMedia(id, 'full', report, fail);
    const port = request('full', 'bytes=0-1,4-5');
    await port.closed;
    expect(get).not.toHaveBeenCalled();
    expect(port.postMessage).toHaveBeenCalledWith({ status: 416 });
    expect(fail).toHaveBeenCalledWith('player.rangeFailed');
  });

  it.each([
    [200, 'bytes 0-3/4', 'audio/mpeg'],
    [206, 'bytes 0-3/4', 'text/html'],
    [206, 'bytes 1-3/4', 'audio/mpeg'],
    [206, 'bytes 0-2/4', 'audio/mpeg'],
    [206, 'invalid', 'audio/mpeg'],
  ] as const)('rejects an inconsistent %i response (%s, %s)', async (status, header, type) => {
    vi.spyOn(apiClient, 'get').mockResolvedValue(response(header, status, type));
    detach = connectMedia(id, 'full', report, fail);
    const port = request('full', 'bytes=0-');
    await port.closed;
    expect(port.postMessage).toHaveBeenCalledWith({ status: 502 });
    expect(fail).toHaveBeenCalledWith('player.rangeFailed');
    expect(report).not.toHaveBeenCalled();
  });

  it('propagates a 403 without rotating the token', async () => {
    vi.spyOn(apiClient, 'get').mockRejectedValue(httpError(403));
    detach = connectMedia(id, 'full', report, fail);
    const port = request('full', 'bytes=0-');
    await port.closed;
    expect(port.postMessage).toHaveBeenCalledWith({ status: 403 });
    expect(fail).toHaveBeenCalledWith('errors.forbidden');
    expect(authApi.refresh).not.toHaveBeenCalled();
  });

  it('drops a late reply on mode change and detaches the old listener', async () => {
    const get = vi.spyOn(apiClient, 'get').mockResolvedValue(response());
    const stop = connectMedia(id, 'preview', report, fail);
    const port = request('preview', null);
    stop();
    await port.closed;
    expect(get.mock.calls[0]![1]?.signal?.aborted).toBe(true);
    expect(port.postMessage).toHaveBeenCalledWith({ status: 410 });
    request('preview', null);
    expect(get).toHaveBeenCalledTimes(1);
    expect(report).not.toHaveBeenCalled();
    expect(fail).not.toHaveBeenCalled();
  });
});
