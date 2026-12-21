import { describe, expect, it } from 'vitest';
import { searchCatalog, type CatalogSong } from './catalog';

const song = (artist: string, title: string, genre: string, views: number): CatalogSong => ({
  artist, title, genre, videoId: `${artist}${title}`.replace(/\W/g, '').padEnd(11, 'x').slice(0, 11), url: '', channel: 'c', seconds: 185, views,
});
const songs = [song('Soda Stereo', 'De música ligera', 'rock', 10), song('Soda Stereo', 'Zoom', 'rock', 50), song('Rodrigo', 'Ocho cuarenta', 'cumbia', 30)];

describe('searchCatalog', () => {
  it('busca sin tildes ni mayúsculas, por artista o tema, ordenado por vistas', () => {
    expect(searchCatalog(songs, { q: 'SODA musica' }).map((r) => r.title)).toEqual(['Soda Stereo - De música ligera']);
    expect(searchCatalog(songs, { q: 'soda' }).map((r) => r.title)).toEqual(['Soda Stereo - Zoom', 'Soda Stereo - De música ligera']);
  });
  it('filtra por género y respeta el límite', () => {
    expect(searchCatalog(songs, { genre: 'cumbia' })).toHaveLength(1);
    expect(searchCatalog(songs, { limit: 2 })).toHaveLength(2);
  });
  it('random devuelve los mismos temas', () => {
    expect(searchCatalog(songs, { random: true }).map((r) => r.title).sort()).toEqual(searchCatalog(songs).map((r) => r.title).sort());
  });
  it('da formato a la duración', () => {
    expect(searchCatalog(songs, { q: 'zoom' })[0].duration).toBe('3:05');
  });
});
