import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { shuffle } from '../shared/shuffle';
import { sortByViews, type SearchResult } from './search';

export interface CatalogSong {
  artist: string;
  title: string;
  genre: string;
  videoId: string;
  url: string;
  channel: string;
  seconds: number;
  views: number;
}

const FILE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'data', 'catalog.json');

let cache: CatalogSong[] | null = null;
/** Lee data/catalog.json una vez. Si falta o está roto, el catálogo queda vacío. */
export function loadCatalog(): CatalogSong[] {
  if (!cache) {
    try {
      cache = (JSON.parse(fs.readFileSync(FILE, 'utf8')) as { songs: CatalogSong[] }).songs ?? [];
    } catch {
      cache = [];
    }
  }
  return cache;
}

const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const formatDuration = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export const toResult = (s: CatalogSong): SearchResult => ({
  videoId: s.videoId,
  title: `${s.artist} - ${s.title}`,
  channel: s.channel,
  duration: formatDuration(s.seconds),
  seconds: s.seconds,
  views: s.views,
  thumbnail: `https://i.ytimg.com/vi/${s.videoId}/mqdefault.jpg`,
});

/**
 * Filtra por género (opcional) y por texto (cada palabra debe estar en artista o tema, sin tildes ni mayúsculas).
 * Sin `random`: por visualizaciones. Con `random`: en orden aleatorio.
 */
export function searchCatalog(songs: readonly CatalogSong[], opts: { q?: string; genre?: string; random?: boolean; limit?: number } = {}): SearchResult[] {
  const words = norm(opts.q ?? '').split(/\s+/).filter(Boolean);
  const found = songs
    .filter((s) => !opts.genre || s.genre === opts.genre)
    .filter((s) => {
      const hay = norm(`${s.artist} ${s.title}`);
      return words.every((w) => hay.includes(w));
    })
    .map(toResult);
  return (opts.random ? shuffle(found) : sortByViews(found)).slice(0, opts.limit ?? 20);
}
