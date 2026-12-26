import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '@/app/App';
import type { PlaybackEvent } from '@/features/player/events';
import { connectMedia, prepareWorker, upload } from '@/features/player/media';
import { i18n } from '@/shared/config/i18n';
import { renderWithProviders } from '@/tests/renderWithProviders';
import { PlayerPage } from './PlayerPage';

vi.mock('@/features/player/media', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/player/media')>()),
  prepareWorker: vi.fn(),
  connectMedia: vi.fn(),
  upload: vi.fn(),
}));

const id = '550e8400-e29b-41d4-a716-446655440000';
const disconnect = vi.fn();
const received: PlaybackEvent[] = [];
function collect(event: Event) {
  received.push((event as CustomEvent<PlaybackEvent>).detail);
}

beforeEach(async () => {
  await i18n.changeLanguage('en');
  received.length = 0;
  window.addEventListener('flare:playback', collect);
  vi.mocked(prepareWorker).mockResolvedValue(undefined);
  vi.mocked(connectMedia).mockReturnValue(disconnect);
  vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => {});
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
});

afterEach(() => {
  cleanup();
  window.removeEventListener('flare:playback', collect);
  vi.restoreAllMocks();
  vi.resetAllMocks();
});

function openId(value: string) {
  fireEvent.change(screen.getByRole('textbox'), { target: { value } });
  fireEvent.click(screen.getByRole('button', { name: 'Open' }));
}

async function setupPlayer() {
  const view = renderWithProviders(<PlayerPage />);
  openId(id);
  const full = screen.getByRole('button', { name: 'Play full track' });
  const preview = screen.getByRole('button', { name: 'Play preview' });
  const jump = screen.getByRole('button', { name: 'Jump to 50%' });
  const audio = view.container.querySelector('audio')!;
  await waitFor(() => expect(full).toBeEnabled());
  return { ...view, audio, full, preview, jump };
}

// jsdom has no media decoder. Model the browser's timeline independently of HTTP responses.
function timeline(
  audio: HTMLAudioElement,
  duration: number,
  intervals: number[][],
  source = audio.src,
) {
  Object.defineProperties(audio, {
    currentSrc: { configurable: true, value: source },
    duration: { configurable: true, value: duration },
    seekable: {
      configurable: true,
      value: {
        length: intervals.length,
        start: (i: number) => intervals[i]![0],
        end: (i: number) => intervals[i]![1],
      },
    },
  });
  fireEvent.loadedMetadata(audio);
}

describe('Player access and input', () => {
  it('redirects a guest before mounting the player', async () => {
    renderWithProviders(<App />, { route: '/player' });
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeVisible();
    expect(prepareWorker).not.toHaveBeenCalled();
  });

  it('rejects invalid IDs before creating an audio source', () => {
    renderWithProviders(<PlayerPage />);
    openId('../auth/me');
    expect(screen.getByRole('alert')).toHaveTextContent('valid track UUID');
    expect(prepareWorker).not.toHaveBeenCalled();
  });

  it('validates input, prevents double submission and opens the returned track without autoplay', async () => {
    const { container } = renderWithProviders(<PlayerPage />);
    const input = container.querySelector<HTMLInputElement>('input[type=file]')!;
    fireEvent.change(input, { target: { files: [new File(['x'], 'bad.txt')] } });
    expect(screen.getByRole('alert')).toHaveTextContent('MP3 or WAV');
    expect(upload).not.toHaveBeenCalled();
    let resolveUpload!: (id: string) => void;
    const pending = new Promise<string>((resolve) => {
      resolveUpload = resolve;
    });
    vi.mocked(upload).mockReturnValueOnce(pending);
    fireEvent.change(input, { target: { files: [new File(['wav'], 'recording.WAV')] } });
    expect(input).toBeDisabled();
    expect(screen.getByRole('progressbar')).toBeVisible();
    await act(async () => resolveUpload(id));
    expect(screen.getByText('recording.WAV')).toBeVisible();
    expect(screen.getByRole('textbox')).toHaveValue(id);
    expect(input).toBeEnabled();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(HTMLMediaElement.prototype.play).not.toHaveBeenCalled();
  });

  it('aborts an unfinished upload when leaving the page', () => {
    vi.mocked(upload).mockReturnValueOnce(new Promise(() => {}));
    const { container, unmount } = renderWithProviders(<PlayerPage />);
    fireEvent.change(container.querySelector('input[type=file]')!, {
      target: { files: [new File(['x'], 'x.mp3')] },
    });
    const signal = vi.mocked(upload).mock.calls[0]![1];
    unmount();
    expect(signal.aborted).toBe(true);
  });

  it('allows another file after a failed upload', async () => {
    vi.mocked(upload).mockRejectedValueOnce({ isAxiosError: true, response: { status: 422 } });
    const { container } = renderWithProviders(<PlayerPage />);
    const input = container.querySelector('input[type=file]')!;
    fireEvent.change(input, { target: { files: [new File(['x'], 'bad.mp3')] } });
    expect(await screen.findByRole('alert')).toHaveTextContent('Unable to decode');
    expect(input).toBeEnabled();
  });

  it('explains unavailable service workers and keeps both modes disabled', async () => {
    vi.mocked(prepareWorker).mockRejectedValueOnce(new Error('unsupported'));
    renderWithProviders(<PlayerPage />);
    openId(id);
    expect(await screen.findByRole('alert')).toHaveTextContent('HTTPS');
    expect(screen.getByText('Play preview')).toBeDisabled();
    expect(screen.getByText('Play full track')).toBeDisabled();
  });
});

describe('Seek and mode changes', () => {
  it('never enables a jump just because an HTTP 206 was reported', async () => {
    const { full, audio, jump } = await setupPlayer();
    fireEvent.click(full);
    act(() => vi.mocked(connectMedia).mock.calls[0]![2]('bytes 0-19/20'));
    expect(screen.getByRole('status')).toHaveTextContent('HTTP 206');
    for (const duration of [NaN, Infinity, 0, 60]) {
      timeline(audio, duration, [
        [0, 15],
        [40, 60],
      ]);
      expect(jump).toBeDisabled();
    }
    timeline(audio, 60, [
      [0, 10],
      [25, 45],
    ]);
    expect(jump).toBeEnabled();
    fireEvent.click(jump);
    expect(audio.currentTime).toBe(30);
  });

  it('keeps the midpoint available on repeated Full clicks without another 206', async () => {
    const { full, audio, jump } = await setupPlayer();
    fireEvent.click(full);
    timeline(audio, 60, [[0, 60]]);
    Object.defineProperty(audio, 'paused', { value: false, configurable: true });
    audio.currentTime = 12;
    fireEvent.playing(audio);
    fireEvent.click(full);
    fireEvent.click(full);
    expect(connectMedia).toHaveBeenCalledTimes(1);
    expect(audio.play).toHaveBeenCalledTimes(1);
    expect(audio.currentTime).toBe(12);
    expect(jump).toBeEnabled();
    fireEvent.click(jump);
    expect(audio.currentTime).toBe(30);
  });

  it('resumes the paused mode without reloading it or losing the selected time', async () => {
    const { preview, audio, jump } = await setupPlayer();
    fireEvent.click(preview);
    timeline(audio, 15, [[0, 15]]);
    fireEvent.pause(audio);
    fireEvent.click(jump);
    fireEvent.click(preview);
    expect(audio.play).toHaveBeenCalledTimes(2);
    expect(audio.currentTime).toBe(7.5);
    expect(disconnect).not.toHaveBeenCalled();
  });

  it('ignores stale metadata and a rejected play promise after a rapid switch', async () => {
    const { full, preview, audio, jump } = await setupPlayer();
    let rejectPlay!: (reason: Error) => void;
    const first = new Promise<void>((_, reject) => {
      rejectPlay = reject;
    });
    vi.mocked(audio.play).mockReturnValueOnce(first);
    fireEvent.click(preview);
    const old = audio.src;
    timeline(audio, 15, [[0, 15]]);
    fireEvent.click(full);
    expect(disconnect).toHaveBeenCalledTimes(1);
    timeline(audio, 15, [[0, 15]], old);
    expect(jump).toBeDisabled();
    await act(async () => rejectPlay(new DOMException('old', 'NotAllowedError')));
    expect(screen.queryByRole('alert')).toBeNull();
    timeline(audio, 100, [[0, 100]]);
    fireEvent.click(jump);
    expect(audio.currentTime).toBe(50);
  });

  it('rechecks seekable at click time if the browser evicts the target', async () => {
    const { full, audio, jump } = await setupPlayer();
    const intervals = [[0, 60]];
    fireEvent.click(full);
    timeline(audio, 60, intervals);
    intervals[0] = [0, 10];
    fireEvent.click(jump);
    expect(audio.currentTime).toBe(0);
    expect(jump).toBeDisabled();
    intervals[0] = [0, 60];
    fireEvent.progress(audio);
    expect(jump).toBeEnabled();
  });
});

describe('Playback events and recovery', () => {
  it('emits local, serializable events in seconds and stops on unmount', async () => {
    const { preview, audio, unmount } = await setupPlayer();
    fireEvent.click(preview);
    fireEvent.waiting(audio);
    expect(received[0]?.durationSec).toBeNull();
    timeline(audio, 15, [[0, 15]]);
    fireEvent.canPlay(audio);
    fireEvent.playing(audio);
    audio.currentTime = 7.5;
    fireEvent.seeked(audio);
    fireEvent.pause(audio);
    fireEvent.ended(audio);
    unmount();
    expect(received.map((e) => e.type)).toEqual([
      'waiting',
      'playing',
      'seeked',
      'pause',
      'ended',
      'stop',
    ]);
    expect(received[2]).toEqual({
      type: 'seeked',
      trackId: id,
      mode: 'preview',
      positionSec: 7.5,
      durationSec: 15,
      occurredAt: expect.any(String),
    });
    expect(new Date(received[2]!.occurredAt).toISOString()).toBe(received[2]!.occurredAt);
    expect(disconnect).toHaveBeenCalledTimes(1);
    expect(audio.hasAttribute('src')).toBe(false);
  });

  it('shows a manual play hint when autoplay is denied and clears it on playback', async () => {
    const { full, audio } = await setupPlayer();
    vi.mocked(audio.play).mockRejectedValueOnce(new DOMException('blocked', 'NotAllowedError'));
    fireEvent.click(full);
    expect(await screen.findByRole('alert')).toHaveTextContent('Press Play');
    expect(received[0]?.type).toBe('blocked');
    fireEvent.playing(audio);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('preserves the specific Media error and can retry the failed mode', async () => {
    const { full, audio, jump } = await setupPlayer();
    fireEvent.click(full);
    timeline(audio, 60, [[0, 60]]);
    act(() => vi.mocked(connectMedia).mock.calls[0]![3]('player.missing'));
    fireEvent.error(audio);
    expect(screen.getByRole('alert')).toHaveTextContent('Track not found');
    expect(jump).toBeDisabled();
    expect(received.at(-1)?.type).toBe('error');
    fireEvent.click(full);
    expect(connectMedia).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('reports an unsupported audio source even when play rejects before an error event', async () => {
    const { preview, audio } = await setupPlayer();
    vi.mocked(audio.play).mockRejectedValueOnce(
      new DOMException('unsupported', 'NotSupportedError'),
    );
    fireEvent.click(preview);
    expect(await screen.findByRole('alert')).toHaveTextContent('Playback failed');
  });
});
