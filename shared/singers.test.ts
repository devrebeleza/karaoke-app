import { describe, expect, it } from 'vitest';
import { defaultSinger, resolveSinger, singerOptions } from './singers';

describe('cantantes sugeridos', () => {
  it('en el celular también se sugiere de la lista, no uno mismo', () => {
    expect(singerOptions('Renzo', ['Beto', 'renzo'])).toEqual(['Renzo', 'Beto']);
    expect(defaultSinger(['Ana', 'Beto'], 'Renzo', [])).toBe('Ana');
    expect(defaultSinger(['Ana', 'Beto'], 'Renzo', ['Ana'])).toBe('Beto');
    expect(defaultSinger(['Ana', 'renzo'], 'Renzo', ['Ana'])).toBe('Renzo');
  });

  it('uno mismo si lo pide o si no hay nadie anotado', () => {
    expect(defaultSinger(['Ana'], 'Renzo', [], true)).toBe('Renzo');
    expect(defaultSinger([], 'Renzo', [])).toBe('Renzo');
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
