import { isUnplayableError, type ProbeResult } from '../shared/youtube';
import type { VideoCheck } from './store';

export const TV_TIMEOUT_MS = 3500;

/** Lo mínimo de un socket de socket.io que se usa para preguntarle a la TV. */
export interface TvSocket {
  timeout(ms: number): { emit(event: string, payload: unknown, ack: (err: Error | null, r?: ProbeResult | null) => void): unknown };
}

/** Le pide a la TV que pruebe el video. Devuelve el código de error si ahí no se puede reproducir; si no, null. */
export function askTv(tv: TvSocket, videoId: string): Promise<number | null> {
  return new Promise((resolve) => {
    tv.timeout(TV_TIMEOUT_MS).emit('video:check', { videoId }, (err, r) => {
      const code = err ? null : r?.error;
      resolve(typeof code === 'number' && isUnplayableError(code) ? code : null);
    });
  });
}

/**
 * Suma lo que ve el reproductor de la TV a la revisión del servidor (oEmbed), en paralelo.
 * Sin TV, o si no contesta, vale lo que diga el servidor.
 */
export async function checkWithTv(server: Promise<VideoCheck>, tv: TvSocket | undefined, videoId: string): Promise<VideoCheck> {
  const [check, code] = await Promise.all([server, tv ? askTv(tv, videoId) : null]);
  if (check.status === 'unavailable' || code === null) return check;
  return { status: 'unavailable', reason: `YouTube no deja reproducirlo en la TV (error ${code}). Probá con otra versión` };
}
