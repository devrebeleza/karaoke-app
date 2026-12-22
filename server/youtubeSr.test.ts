import { Formatter } from 'youtube-sr';
import { describe, expect, it } from 'vitest';
import './youtubeSr';

const video = (videoId: string, author: object) => ({
  videoRenderer: {
    videoId,
    title: { runs: [{ text: videoId }] },
    thumbnail: { thumbnails: [{ url: 'u' }] },
    ownerText: { runs: [author] },
  },
});
const linked = { text: 'Canal', navigationEndpoint: { browseEndpoint: { browseId: 'c' } } };
const format = (items: object[]) =>
  (Formatter as unknown as { formatSearchResult(d: object[], o: object): { id: string; channel: { name: string } }[] }).formatSearchResult(items, {
    type: 'video',
  });

describe('youtube-sr con resultados incompletos', () => {
  it('conserva el video cuyo autor no trae enlace al canal', () => {
    const found = format([video('a', linked), video('b', { text: 'Ana y Beto' })]);
    expect(found.map((v) => [v.id, v.channel.name])).toEqual([
      ['a', 'Canal'],
      ['b', 'Ana y Beto'],
    ]);
  });

  it('descarta solo el que no se puede leer', () => {
    const roto = { videoRenderer: { videoId: 'x' } };
    expect(format([roto, video('a', linked)]).map((v) => v.id)).toEqual(['a']);
  });
});
