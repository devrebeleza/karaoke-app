import { describe, expect, it } from 'vitest';
import { isReaction, REACTIONS } from './reactions';

describe('isReaction', () => {
  it('acepta solo los emoticones de la lista', () => {
    for (const r of REACTIONS) expect(isReaction(r)).toBe(true);
    for (const bad of ['💩', '', '❤', 'hola', '<script>', 5, null, undefined]) expect(isReaction(bad)).toBe(false);
  });
});
