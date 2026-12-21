import { useEffect, useRef } from 'react';
import { loadApi, type YTPlayer } from './YouTubePlayer';

const CUED = 5;
/** Si el reproductor no contesta en este tiempo, se da por bueno (no bloquear la cola por una falla de red). */
const TIMEOUT_MS = 8000;

interface Props {
  songs: { id: number; videoId: string }[];
  /** Un tema de la cola no se puede reproducir en esta TV (país, edad, inserción, borrado...). */
  onUnplayable(songId: number, code: number): void;
}

/**
 * Reproductor oculto que va "cargando" (sin reproducir) los temas de la cola, de a uno, para detectar
 * con anticipación los que van a fallar. Cada video se revisa una sola vez; el resultado se recuerda por videoId.
 */
export default function QueuePrecheck({ songs, onUnplayable }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const latest = useRef({ songs, onUnplayable });
  latest.current = { songs, onUnplayable };
  const pump = useRef<() => void>(() => {});

  useEffect(() => {
    pump.current();
  }, [songs]);

  useEffect(() => {
    let cancelled = false;
    let player: YTPlayer | null = null;
    let ready = false;
    let pending: { songId: number; videoId: string; timer: ReturnType<typeof setTimeout> } | null = null;
    const done = new Set<string>(); // videoIds ya revisados (buenos o malos)
    const mount = document.createElement('div');
    host.current!.appendChild(mount);

    const finish = (error: number | null) => {
      if (!pending) return;
      const { songId, videoId, timer } = pending;
      clearTimeout(timer);
      pending = null;
      done.add(videoId);
      if (error !== null) latest.current.onUnplayable(songId, error);
      run();
    };

    function run() {
      if (cancelled || !ready || pending || !player) return;
      const next = latest.current.songs.find((s) => !done.has(s.videoId));
      if (!next) return;
      pending = { songId: next.id, videoId: next.videoId, timer: setTimeout(() => finish(null), TIMEOUT_MS) };
      player.cueVideoById(next.videoId);
    }
    pump.current = run;

    loadApi().then((YT) => {
      if (cancelled) return;
      player = new YT.Player(mount, {
        width: '200',
        height: '113',
        playerVars: { autoplay: 0, controls: 0, playsinline: 1, origin: location.origin },
        events: {
          onReady: () => {
            ready = true;
            player!.mute();
            run();
          },
          onStateChange: (e: { data: number }) => {
            if (e.data === CUED) finish(null);
          },
          onError: (e: { data: number }) => finish(e.data),
        },
      });
    });

    return () => {
      cancelled = true;
      pump.current = () => {};
      if (pending) clearTimeout(pending.timer);
      player?.destroy();
      mount.remove();
    };
  }, []);

  // Fuera de pantalla pero montado: algunos navegadores no cargan iframes con display:none.
  return <div ref={host} aria-hidden className="pointer-events-none fixed -left-[300px] top-0 h-[113px] w-[200px] opacity-0" />;
}
