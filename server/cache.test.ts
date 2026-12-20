import { describe, expect, it, vi } from 'vitest';
import { normalizeQuery, TtlCache } from './cache';

describe('TtlCache', () => {
  it('devuelve lo guardado hasta que vence', () => {
    let t = 0;
    const cache = new TtlCache<number>(1000, 10, () => t);
    cache.set('a', 1);
    t = 999;
    expect(cache.get('a')).toBe(1);
    t = 1000;
    expect(cache.get('a')).toBeUndefined();
    expect(cache.size).toBe(0);
  });

  it('descarta las más viejas al pasar el tope', () => {
    const cache = new TtlCache<number>(1000, 2);
    cache.set('a', 1);
    cache.set('b', 2);
    cache.set('c', 3);
    expect([cache.get('a'), cache.get('b'), cache.get('c')]).toEqual([undefined, 2, 3]);
  });

  it('remember carga una sola vez y no cachea errores', async () => {
    const cache = new TtlCache<string>(1000);
    const load = vi.fn().mockResolvedValue('x');
    expect(await cache.remember('k', load)).toBe('x');
    expect(await cache.remember('k', load)).toBe('x');
    expect(load).toHaveBeenCalledTimes(1);

    const failing = vi.fn().mockRejectedValueOnce(new Error('boom')).mockResolvedValueOnce('ok');
    await expect(cache.remember('f', failing)).rejects.toThrow('boom');
    expect(await cache.remember('f', failing)).toBe('ok');
  });

  it('una lista vacía también se cachea', async () => {
    const cache = new TtlCache<string[]>(1000);
    const load = vi.fn().mockResolvedValue([]);
    await cache.remember('k', load);
    await cache.remember('k', load);
    expect(load).toHaveBeenCalledTimes(1);
  });
});

describe('normalizeQuery', () => {
  it('ignora mayúsculas y espacios de más', () => {
    expect(normalizeQuery('  Queen   KARAOKE ')).toBe('queen karaoke');
  });
});
