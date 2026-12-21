import { describe, expect, it } from 'vitest';
import { CATALOG, catalogById, catalogGenres } from './catalog';

describe('catálogo', () => {
  it('los ids son únicos y están bien formados', () => {
    const ids = CATALOG.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it('tiene solistas y dúos', () => {
    expect(CATALOG.some((s) => s.duet)).toBe(true);
    expect(CATALOG.some((s) => !s.duet)).toBe(true);
  });

  it('los videoId fijados tienen 11 caracteres', () => {
    for (const s of CATALOG) if (s.videoId) expect(s.videoId).toMatch(/^[A-Za-z0-9_-]{11}$/);
  });

  it('busca por id y lista géneros', () => {
    const first = CATALOG[0];
    expect(catalogById(first.id)).toBe(first);
    expect(catalogById('no-existe')).toBeUndefined();
    expect(catalogGenres(true).length).toBeGreaterThan(0);
  });
});
