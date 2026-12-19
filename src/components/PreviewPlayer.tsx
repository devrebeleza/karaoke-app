import { useEffect, useRef, useState } from 'react';
import { loadApi, type YTPlayer } from './YouTubePlayer';

type Phase = 'loading' | 'playing' | 'tap' | 'error';

const EMBED_BLOCKED = [101, 150, 153];

/**
 * Fragmento de un video dentro de la página, con la IFrame Player API (playsinline).
 * Una capa transparente tapa el reproductor: así un toque no abre la app de YouTube.
 * Los celulares bloquean el autoplay si no nace de un toque: en ese caso aparece «Tocar para escuchar».
 */
export default function PreviewPlayer({ videoId, start, end, onDone }: { videoId: string; start: number; end: number; onDone(): void }) {
  const host = useRef<HTMLDivElement>(null);
  const player = useRef<YTPlayer | null>(null);
  const done = useRef(onDone);
  done.current = onDone;
  const [phase, setPhase] = useState<Phase>('loading');
  const [errorCode, setErrorCode] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const mount = document.createElement('div');
    host.current!.appendChild(mount);
    setPhase('loading');
    setErrorCode(null);

    loadApi().then((YT) => {
      if (cancelled) return;
      const p = new YT.Player(mount, {
        width: '100%',
        height: '100%',
        playerVars: { autoplay: 1, controls: 0, disablekb: 1, fs: 0, rel: 0, playsinline: 1, modestbranding: 1, origin: location.origin },
        events: {
          onReady: () => {
            p.loadVideoById({ videoId, startSeconds: start, endSeconds: end });
            // Si en unos segundos no arrancó, el navegador bloqueó el autoplay.
            timer = setTimeout(() => {
              const st = p.getPlayerState();
              if (st !== 1 && st !== 3) setPhase((cur) => (cur === 'loading' ? 'tap' : cur));
            }, 2500);
          },
          onStateChange: (e: { data: number }) => {
            if (e.data === 1) setPhase('playing');
            if (e.data === 0) done.current();
          },
          onError: (e: { data: number }) => {
            setErrorCode(e.data);
            setPhase('error');
          },
        },
      });
      player.current = p;
    });

    return () => {
      cancelled = true;
      clearTimeout(timer);
      player.current?.destroy();
      player.current = null;
      mount.remove();
    };
  }, [videoId, start, end]);

  return (
    <div className="relative mt-2 aspect-video w-full overflow-hidden rounded-lg bg-black">
      <div ref={host} className="h-full w-full [&>iframe]:h-full [&>iframe]:w-full" />
      <div className="absolute inset-0" />
      {phase === 'loading' && <div className="absolute inset-0 flex items-center justify-center text-sm text-violet-200/70">Cargando…</div>}
      {phase === 'tap' && (
        <button
          className="absolute inset-0 flex items-center justify-center bg-black/60 text-lg font-bold text-violet-100"
          onClick={() => {
            // Dentro del toque, el navegador sí permite reproducir.
            player.current?.unMute();
            player.current?.playVideo();
            setPhase('playing');
          }}
        >
          ▶ Tocar para escuchar
        </button>
      )}
      {phase === 'error' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/85 p-4 text-center text-sm text-amber-200">
          <div>
            {errorCode !== null && EMBED_BLOCKED.includes(errorCode)
              ? 'Este video no permite escucharse acá.'
              : 'No se pudo reproducir el fragmento.'}{' '}
            <span className="text-amber-200/60">(error {errorCode})</span>
          </div>
          <a className="pointer-events-auto relative z-10 rounded-lg bg-white/10 px-3 py-1.5 font-semibold" href={`https://www.youtube.com/watch?v=${videoId}`} target="_blank" rel="noreferrer">
            Abrir en YouTube
          </a>
        </div>
      )}
    </div>
  );
}
