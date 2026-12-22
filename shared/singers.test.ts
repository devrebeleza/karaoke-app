import { describe, expect, it } from 'vitest';
import { defaultSinger, resolveSinger, singerOptions } from './singers';

describe('cantantes sugeridos', () => {
  it('con nombre propio, la opción por defecto es uno mismo', () => {
    const options = singerOptions('Ana', ['Beto', 'ana']);
    expect(options).toEqual(['Ana', 'Beto']);
    expect(defaultSinger(options, 'Ana', ['Ana', 'Ana'])).toBe('Ana');
  });

  it('desde la TV rota: primero quien no cantó, después quien hace más que no canta', () => {
    const options = singerOptions(null, ['Ana', 'Beto', 'Cami']);
    expect(defaultSinger(options, null, [])).toBe('Ana');
    expect(defaultSinger(options, null, ['Ana'])).toBe('Beto');
    expect(defaultSinger(options, null, ['Ana', 'beto'])).toBe('Cami');
    expect(defaultSinger(options, null, ['Ana', 'Beto', 'Cami'])).toBe('Ana');
    expect(defaultSinger(options, null, ['Beto', 'Cami', 'Ana'])).toBe('Beto');
  });

  it('sin cantantes y sin nombre no hay sugerencia', () => {
    expect(defaultSinger([], null, [])).toBe('');
  });

  it('respeta la elección si sigue en la lista; si no, usa la sugerida', () => {
    expect(resolveSinger(['Ana', 'Beto'], 'Beto', 'Ana')).toBe('Beto');
    expect(resolveSinger(['Ana'], 'Fulano', 'Ana')).toBe('Ana');
    expect(resolveSinger([], '  Luis ', '')).toBe('Luis');
  });
});
