import type { CatalogSong } from '../shared/catalog';
import { TtlCache } from './cache';
import { searchVideos, type SearchResult } from './search';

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
 * 1 y 10 minutos y nombrar la canción. Gana un canal de karaoke conocido; después, el más visto.
 */
export function pickKaraokeVideo(results: readonly SearchResult[], song: Pick<CatalogSong, 'title'>): SearchResult | null {
  const titleWords = words(song.title);
  const ok = results.filter(
    (r) =>
      /karaoke|lyrics|letra/i.test(`${r.title} ${r.channel}`) &&
      r.seconds >= 60 &&
      r.seconds <= 600 &&
      (titleWords.length === 0 || titleWords.some((w) => words(r.title).includes(w))),
  );
  const preferred = ok.filter((r) => PREFERRED_CHANNELS.some((c) => r.channel.toLowerCase().includes(c)));
  const pool = preferred.length ? preferred : ok;
  return pool.reduce<SearchResult | null>((best, r) => (!best || r.views > best.views ? r : best), null);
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
    const pick = pickKaraokeVideo(results, song);
    return pick && { videoId: pick.videoId, title: pick.title, seconds: pick.seconds };
  });
}
