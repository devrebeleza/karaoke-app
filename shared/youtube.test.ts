import { describe, expect, it } from 'vitest';
import { parseYouTubeId } from './youtube';

describe('parseYouTubeId', () => {
  const id = 'dQw4w9WgXcQ';
  it.each([
    [id],
    [`https://www.youtube.com/watch?v=${id}`],
    [`https://www.youtube.com/watch?v=${id}&t=42s&list=abc`],
    [`https://youtu.be/${id}?si=xyz`],
    [`https://m.youtube.com/watch?v=${id}`],
    [`https://music.youtube.com/watch?v=${id}`],
    [`https://www.youtube.com/shorts/${id}`],
    [`https://www.youtube.com/embed/${id}`],
    [`youtube.com/watch?v=${id}`],
    [`  ${id}  `],
  ])('extrae el id de %s', (input) => {
    expect(parseYouTubeId(input)).toBe(id);
  });

  it.each([[''], ['hola'], ['https://example.com/watch?v=dQw4w9WgXcQ'], ['https://www.youtube.com/watch?v=corto'], ['https://www.youtube.com/']])(
    'rechaza %j',
    (input) => {
      expect(parseYouTubeId(input)).toBeNull();
    },
  );
});
