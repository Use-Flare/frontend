import type { Mode } from './media';

export interface PlaybackEvent {
  type: 'playing' | 'pause' | 'seeked' | 'waiting' | 'ended' | 'error' | 'blocked' | 'stop';
  trackId: string;
  mode: Mode;
  positionSec: number;
  durationSec: number | null;
  occurredAt: string;
}

export function emitPlayback(
  audio: HTMLAudioElement,
  trackId: string,
  mode: Mode,
  type: PlaybackEvent['type'],
) {
  const detail: PlaybackEvent = {
    type,
    trackId,
    mode,
    positionSec: audio.currentTime,
    durationSec: Number.isFinite(audio.duration) ? audio.duration : null,
    occurredAt: new Date().toISOString(),
  };
  window.dispatchEvent(new CustomEvent('flare:playback', { detail }));
}
