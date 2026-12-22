import { YouTube } from './youtubeSr';
import { shuffle } from '../shared/shuffle';
import { normalizeQuery, TtlCache } from './cache';

const searchCache = new TtlCache<SearchResult[]>(6 * 60 * 60 * 1000, 300);
const suggestCache = new TtlCache<string[]>(60 * 60 * 1000, 500);

export interface SearchResult {
  videoId: string;
  title: string;
  channel: string;
  duration: string;
  /** Duración en segundos (0 si se desconoce). */
  seconds: number;
  views: number;
  thumbnail: string;
}

/** De mayor a menor cantidad de visualizaciones. No muta la entrada. */
export const sortByViews = <T extends { views: number }>(items: readonly T[]): T[] =>
  [...items].sort((a, b) => b.views - a.views);

/**
 * Búsqueda en YouTube sin API key (youtube-sr). Sale ordenada por visualizaciones; con `random` va
 * mezclada. Lo que se pide a YouTube se cachea por búsqueda (6 h): el orden aleatorio se aplica
 * después, así cada tirada cambia sin volver a consultar.
 */
export async function searchVideos(query: string, limit = 20, random = false): Promise<SearchResult[]> {
  const byViews = await searchCache.remember(`${limit}:${normalizeQuery(query)}`, async () => {
    const videos = await YouTube.search(query, { limit, type: 'video' });
    return sortByViews(
      videos
        .filter((v) => v.id)
        .map((v) => ({
          videoId: v.id!,
          title: v.title ?? v.id!,
          channel: v.channel?.name ?? '',
          duration: v.durationFormatted ?? '',
          seconds: Math.round((v.duration ?? 0) / 1000),
          views: v.views ?? 0,
          thumbnail: `https://i.ytimg.com/vi/${v.id}/mqdefault.jpg`,
        })),
    );
  });
  return random ? shuffle(byViews) : byViews;
}

/** Sugerencias de autocompletado de YouTube. */
export function suggest(query: string): Promise<string[]> {
  return suggestCache.remember(normalizeQuery(query), () => fetchSuggestions(query));
}

async function fetchSuggestions(query: string): Promise<string[]> {
  const url = `https://suggestqueries.google.com/complete/search?client=firefox&ds=yt&hl=es&q=${encodeURIComponent(query)}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(3000) });
  if (!res.ok) throw new Error(`sugerencias: HTTP ${res.status}`);
  const data = (await res.json()) as [string, unknown];
  return Array.isArray(data[1]) ? (data[1] as unknown[]).filter((s): s is string => typeof s === 'string').slice(0, 8) : [];
}
