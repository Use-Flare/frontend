import { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Container,
  LinearProgress,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useTranslation } from 'react-i18next';
import {
  connectMedia,
  mediaError,
  prepareWorker,
  sourceUrl,
  trackId,
  upload,
  validFile,
} from '@/features/player/media';
import type { Mode } from '@/features/player/media';
import { emitPlayback } from '@/features/player/events';

interface Track {
  id: string;
  name: string;
}

function canJump(element: HTMLAudioElement) {
  const { duration, seekable } = element;
  if (element.error || !Number.isFinite(duration) || duration <= 0) return false;
  const target = duration / 2;
  for (let i = 0; i < seekable.length; i++) {
    if (seekable.start(i) <= target && target <= seekable.end(i)) return true;
  }
  return false;
}

function Player({ track }: { track: Track }) {
  const { t } = useTranslation();
  const audio = useRef<HTMLAudioElement>(null);
  const [mode, setMode] = useState<Mode>('preview');
  const [seekEnabled, setSeekEnabled] = useState(false);
  function syncSeek() {
    const element = audio.current;
    setSeekEnabled(!!element && element.currentSrc === element.src && canJump(element));
  }
  const [range, setRange] = useState('');
  const [error, setError] = useState('');
  const [waiting, setWaiting] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(false);
  const current = useRef<{ mode: Mode; disconnect: () => void } | null>(null);

  useEffect(() => {
    const element = audio.current!;
    let active = true;
    prepareWorker()
      .then(() => {
        if (active) setReady(true);
      })
      .catch(() => {
        if (active) setError('player.unsupported');
      });
    return () => {
      active = false;
      if (current.current) {
        emitPlayback(element, track.id, current.current.mode, 'stop');
        current.current.disconnect();
        current.current = null;
      }
      element.pause();
      element.removeAttribute('src');
      element.load();
    };
  }, [track.id]);

  function start(next: Mode) {
    const element = audio.current!;
    if (current.current?.mode !== next || element.error || error) {
      if (current.current) {
        emitPlayback(element, track.id, current.current.mode, 'stop');
        current.current.disconnect();
        element.pause();
      }
      setMode(next);
      setError('');
      setWaiting(true);
      setPlaying(false);
      setSeekEnabled(false);
      setRange('');
      current.current = {
        mode: next,
        disconnect: connectMedia(track.id, next, setRange, setError),
      };
      element.src = sourceUrl(track.id, next);
    } else {
      syncSeek();
      if (!element.paused) return;
    }
    const session = current.current;
    setBlocked(false);
    // Keep play() in the click handler so the browser sees user activation.
    void element.play().catch((reason: unknown) => {
      if (current.current !== session) return;
      setWaiting(false);
      if (reason instanceof DOMException && reason.name === 'NotAllowedError') {
        setBlocked(true);
        emitPlayback(element, track.id, next, 'blocked');
      } else if (!(reason instanceof DOMException && reason.name === 'AbortError')) {
        setError((previous) => previous || 'player.playFailed');
      }
    });
  }

  return (
    <Stack spacing={2}>
      <Box>
        <Typography variant="h5" sx={{ overflowWrap: 'anywhere' }}>
          {track.name}
        </Typography>
        <Typography variant="caption" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
          {track.id}
        </Typography>
      </Box>
      <Stack direction="row" spacing={1}>
        {(['preview', 'full'] as const).map((item) => (
          <Button
            key={item}
            disabled={!ready}
            variant={item === mode ? 'contained' : 'outlined'}
            onClick={() => start(item)}
          >
            {t('player.' + item)}
          </Button>
        ))}
      </Stack>
      <audio
        ref={audio}
        controls
        preload="metadata"
        style={{ width: '100%', colorScheme: 'dark' }}
        aria-label={t('player.title')}
        onLoadedMetadata={syncSeek}
        onDurationChange={syncSeek}
        onProgress={syncSeek}
        onTimeUpdate={syncSeek}
        onEmptied={syncSeek}
        onPlaying={(e) => {
          syncSeek();
          setPlaying(true);
          setBlocked(false);
          setWaiting(false);
          emitPlayback(e.currentTarget, track.id, mode, 'playing');
        }}
        onPause={(e) => {
          setPlaying(false);
          setWaiting(false);
          if (!e.currentTarget.ended) emitPlayback(e.currentTarget, track.id, mode, 'pause');
        }}
        onWaiting={(e) => {
          setWaiting(true);
          emitPlayback(e.currentTarget, track.id, mode, 'waiting');
        }}
        onCanPlay={() => {
          syncSeek();
          setWaiting(false);
        }}
        onSeeked={(e) => emitPlayback(e.currentTarget, track.id, mode, 'seeked')}
        onEnded={(e) => {
          setPlaying(false);
          setWaiting(false);
          emitPlayback(e.currentTarget, track.id, mode, 'ended');
        }}
        onError={(e) => {
          if (!current.current) return;
          setPlaying(false);
          setWaiting(false);
          setError((previous) => previous || 'player.playFailed');
          emitPlayback(e.currentTarget, track.id, mode, 'error');
        }}
      />
      {waiting && !error && <LinearProgress aria-label={t('common.loading')} />}
      {blocked && <Alert severity="info">{t('player.blocked')}</Alert>}
      {error && <Alert severity="error">{t(error)}</Alert>}
      {range && (
        <Typography variant="caption" color="text.secondary" role="status">
          {t('player.' + mode)} · HTTP 206 · {range}
        </Typography>
      )}
      <Stack
        direction="row"
        spacing={1}
        sx={{ alignItems: 'center', justifyContent: 'space-between' }}
      >
        <Button
          disabled={!seekEnabled || !!error}
          onClick={() => {
            const el = audio.current!;
            if (canJump(el)) el.currentTime = el.duration / 2;
            else syncSeek();
          }}
        >
          {t('player.half')}
        </Button>
        <Typography variant="caption" color="text.secondary">
          {playing ? t('player.playing') : ''}
        </Typography>
      </Stack>
    </Stack>
  );
}

export function PlayerPage() {
  const { t } = useTranslation();
  const [track, setTrack] = useState<Track | null>(null);
  const [id, setId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);
  async function send(file: File) {
    if (!validFile(file)) {
      setError('player.invalidFile');
      return;
    }
    const task = new AbortController();
    pending.current = task;
    setError('');
    setBusy(true);
    try {
      const result = await upload(file, task.signal);
      if (!task.signal.aborted) {
        setId(result);
        setTrack({ id: result, name: file.name });
      }
    } catch (cause) {
      if (!task.signal.aborted) setError(mediaError(cause));
    } finally {
      if (!task.signal.aborted) setBusy(false);
    }
  }
  return (
    <Container maxWidth="sm">
      <Stack spacing={3} sx={{ pt: 12, pb: 5 }}>
        <Typography component="h1" variant="h4">
          {t('player.title')}
        </Typography>
        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
          <Stack spacing={2}>
            <Button component="label" variant="contained" disabled={busy}>
              {busy ? t('player.processing') : t('player.upload')}
              <input
                hidden
                type="file"
                accept=".wav,.mp3"
                disabled={busy}
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = '';
                  if (file) void send(file);
                }}
              />
            </Button>
            {busy && <LinearProgress aria-label={t('player.processing')} />}
            <Typography variant="body2" color="text.secondary">
              {t('player.hint')}
            </Typography>
            <Stack
              component="form"
              direction="row"
              spacing={1}
              onSubmit={(event) => {
                event.preventDefault();
                const result = trackId.safeParse(id.trim().toLowerCase());
                if (!result.success) {
                  setError('player.invalidId');
                  return;
                }
                setError('');
                if (track?.id !== result.data)
                  setTrack({ id: result.data, name: t('player.track') });
              }}
            >
              <TextField
                fullWidth
                size="small"
                label={t('player.id')}
                value={id}
                disabled={busy}
                onChange={(event) => setId(event.target.value)}
              />
              <Button type="submit" disabled={busy} variant="outlined">
                {t('player.open')}
              </Button>
            </Stack>
            {error && <Alert severity="error">{t(error)}</Alert>}
          </Stack>
        </Paper>
        {track && (
          <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
            <Player key={track.id} track={track} />
          </Paper>
        )}
        <Button href="/profile">{t('auth.profile')}</Button>
      </Stack>
    </Container>
  );
}
