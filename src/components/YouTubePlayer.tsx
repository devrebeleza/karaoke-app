import { useEffect, useRef, useState } from 'react';

/* Tipos mínimos de la IFrame Player API. */
export interface YTPlayer {
  loadVideoById(id: string | { videoId: string; startSeconds?: number; endSeconds?: number }): void;
  playVideo(): void;
  unMute(): void;
  mute(): void;
  cueVideoById(id: string): void;
  stopVideo(): void;
  getPlayerState(): number;
  destroy(): void;
}
export interface YTNamespace {
  Player: new (el: HTMLElement, opts: unknown) => YTPlayer;
}
declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

const ENDED = 0;
const PLAYING = 1;
const BUFFERING = 3;

let apiPromise: Promise<YTNamespace> | null = null;
export function loadApi(): Promise<YTNamespace> {
  apiPromise ??= new Promise((resolve) => {
    if (window.YT?.Player) return resolve(window.YT);
    window.onYouTubeIframeAPIReady = () => resolve(window.YT!);
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    document.head.appendChild(s);
  });
  return apiPromise;
}

interface Props {
  /** Cambia cuando hay que cargar otro tema (incluso si el video es el mismo). */
  songId: number | null;
  videoId: string | null;
  onEnded(songId: number): void;
  onError(songId: number, code: number): void;
}

export default function YouTubePlayer({ songId, videoId, onEnded, onError }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const player = useRef<YTPlayer | null>(null);
  const ready = useRef(false);
  const wanted = useRef({ songId, videoId });
  const handlers = useRef({ onEnded, onError });
  const [blocked, setBlocked] = useState(false);

  handlers.current = { onEnded, onError };
  wanted.current = { songId, videoId };

  // Cargar o detener según el tema pedido.
  useEffect(() => {
    if (!ready.current || !player.current) return;
    setBlocked(false);
    if (!videoId) return player.current.stopVideo();
    player.current.loadVideoById(videoId);
    const t = setTimeout(() => {
      const st = player.current?.getPlayerState();
      if (st !== PLAYING && st !== BUFFERING) setBlocked(true);
    }, 3500);
    return () => clearTimeout(t);
  }, [songId, videoId]);

  // Crear el reproductor una sola vez (dentro de un div propio, porque la API reemplaza el nodo).
  useEffect(() => {
    let cancelled = false;
    const mount = document.createElement('div');
    host.current!.appendChild(mount);

    loadApi().then((YT) => {
      if (cancelled) return;
      player.current = new YT.Player(mount, {
        width: '100%',
        height: '100%',
        playerVars: { autoplay: 1, controls: 0, rel: 0, playsinline: 1, modestbranding: 1, origin: location.origin },
        events: {
          onReady: () => {
            ready.current = true;
            const w = wanted.current;
            if (w.videoId) {
              player.current!.loadVideoById(w.videoId);
              setTimeout(() => {
                const st = player.current?.getPlayerState();
                if (st !== PLAYING && st !== BUFFERING) setBlocked(true);
              }, 3500);
            }
          },
          onStateChange: (e: { data: number }) => {
            if (e.data === PLAYING) setBlocked(false);
            if (e.data === ENDED && wanted.current.songId != null) handlers.current.onEnded(wanted.current.songId);
          },
          onError: (e: { data: number }) => {
            if (wanted.current.songId != null) handlers.current.onError(wanted.current.songId, e.data);
          },
        },
      });
    });

    return () => {
      cancelled = true;
      ready.current = false;
      player.current?.destroy();
      player.current = null;
      mount.remove();
    };
  }, []);

  return (
    <div className="absolute inset-0 bg-black">
      <div ref={host} className="h-full w-full [&>iframe]:h-full [&>iframe]:w-full" />
      {blocked && videoId && (
        <button
          className="absolute inset-0 flex items-center justify-center bg-black/70 text-3xl font-bold text-violet-200"
          onClick={() => {
            player.current?.unMute();
            player.current?.playVideo();
            setBlocked(false);
          }}
        >
          ▶ Tocá para iniciar
        </button>
      )}
    </div>
  );
}
