import { loadApi, type YTPlayer } from '../components/YouTubePlayer';
import type { ProbeResult } from '../../shared/youtube';

const CUED = 5;
/** Menor que la espera del servidor (server/tvCheck.ts), para que la respuesta llegue a tiempo. */
const TIMEOUT_MS = 3000;

/** Videos con respuesta definitiva. Los que no contestaron a tiempo se vuelven a probar. */
const known = new Map<string, ProbeResult>();

/**
 * Carga un video (sin reproducirlo) en un reproductor oculto para saber si esta TV lo va a poder pasar.
 * `error: null` = se puede; un número = código de error de YouTube; null = no se pudo saber.
 */
export async function probeVideo(videoId: string): Promise<ProbeResult | null> {
  const cached = known.get(videoId);
  if (cached) return cached;
  const YT = await loadApi();

  return new Promise((resolve) => {
    // Fuera de pantalla pero montado: algunos navegadores no cargan iframes con display:none.
    const host = document.createElement('div');
    host.setAttribute('aria-hidden', 'true');
    host.className = 'pointer-events-none fixed -left-[300px] top-0 h-[113px] w-[200px] opacity-0';
    const mount = document.createElement('div');
    host.appendChild(mount);
    document.body.appendChild(host);

    let player: YTPlayer | null = null;
    let settled = false;
    const finish = (result: ProbeResult | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (result) known.set(videoId, result);
      // Fuera del callback del reproductor antes de destruirlo.
      setTimeout(() => {
        player?.destroy();
        host.remove();
      });
      resolve(result);
    };
    const timer = setTimeout(() => finish(null), TIMEOUT_MS);

    player = new YT.Player(mount, {
      width: '200',
      height: '113',
      playerVars: { autoplay: 0, controls: 0, playsinline: 1, origin: location.origin },
      events: {
        onReady: () => {
          if (settled) return;
          player!.mute();
          player!.cueVideoById(videoId);
        },
        onStateChange: (e: { data: number }) => {
          if (e.data === CUED) finish({ error: null });
        },
        onError: (e: { data: number }) => finish({ error: e.data }),
      },
    });
  });
}
