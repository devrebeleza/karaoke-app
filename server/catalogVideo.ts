import type { CatalogSong } from '../shared/catalog';
import { TtlCache } from './cache';
import { searchVideos, type SearchResult } from './search';
import { checkVideo } from './store';

const PREFERRED_CHANNELS = ['sing king', 'karaoke version', 'karafun', 'starlight karaoke', 'zoom karaoke', 'singking'];

const words = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9 ]/g, ' ')
    .split(' ')
    .filter((w) => w.length > 3);

/**
 * Elige el mejor video con letra para una canción: tiene que decir karaoke/lyrics/letra, durar entre
 * 1 y 10 minutos y nombrar la canción. Primero los canales de karaoke conocidos; después, por visitas.
 */
export function rankKaraokeVideos(results: readonly SearchResult[], song: Pick<CatalogSong, 'title'>): SearchResult[] {
  const titleWords = words(song.title);
  const ok = results.filter(
    (r) =>
      /karaoke|lyrics|letra/i.test(`${r.title} ${r.channel}`) &&
      r.seconds >= 60 &&
      r.seconds <= 600 &&
      (titleWords.length === 0 || titleWords.some((w) => words(r.title).includes(w))),
  );
  const preferred = (r: SearchResult) => Number(PREFERRED_CHANNELS.some((c) => r.channel.toLowerCase().includes(c)));
  return ok.sort((a, b) => preferred(b) - preferred(a) || b.views - a.views);
}

/** Cuántos candidatos se prueban antes de darse por vencido. */
const MAX_CHECKS = 8;

/**
 * El mejor candidato que YouTube deja insertar: varios canales grandes de karaoke lo tienen
 * desactivado. Si no se puede verificar (red, límite de YouTube) se da por bueno.
 */
export async function pickKaraokeVideo(
  results: readonly SearchResult[],
  song: Pick<CatalogSong, 'title'>,
  check: typeof checkVideo = checkVideo,
): Promise<SearchResult | null> {
  for (const r of rankKaraokeVideos(results, song).slice(0, MAX_CHECKS)) {
    if ((await check(r.videoId)).status !== 'unavailable') return r;
  }
  return null;
}

export interface CatalogVideo {
  videoId: string;
  title: string;
  seconds: number;
}

const resolved = new TtlCache<CatalogVideo | null>(24 * 60 * 60 * 1000, 500);

/** Video con letra de una canción del catálogo (fijado o buscado), cacheado 24 h. null si no hay. */
export async function resolveCatalogVideo(song: CatalogSong): Promise<CatalogVideo | null> {
  if (song.videoId) return { videoId: song.videoId, title: `${song.artist} - ${song.title}`, seconds: 0 };
  return resolved.remember(song.id, async () => {
    const results = await searchVideos(`${song.artist} ${song.title} karaoke`);
    const pick = await pickKaraokeVideo(results, song);
    return pick && { videoId: pick.videoId, title: pick.title, seconds: pick.seconds };
  });
}
