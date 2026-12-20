import { describe, expect, it } from 'vitest';
import { pickKaraokeVideo } from './catalogVideo';
import type { SearchResult } from './search';

const r = (videoId: string, title: string, channel: string, views: number, seconds = 240): SearchResult => ({
  videoId,
  title,
  channel,
  views,
  seconds,
  duration: '',
  thumbnail: '',
});
const song = { title: 'Bohemian Rhapsody' };

describe('pickKaraokeVideo', () => {
  it('prefiere un canal de karaoke conocido aunque tenga menos vistas', () => {
    const pick = pickKaraokeVideo(
      [r('a', 'Queen - Bohemian Rhapsody (Karaoke)', 'Canal X', 9_000_000), r('b', 'Bohemian Rhapsody (Karaoke Version)', 'Sing King', 1_000)],
      song,
    );
    expect(pick?.videoId).toBe('b');
  });

  it('sin canal conocido, el más visto', () => {
    const pick = pickKaraokeVideo([r('a', 'Bohemian Rhapsody karaoke', 'X', 10), r('b', 'Bohemian Rhapsody lyrics', 'Y', 500)], song);
    expect(pick?.videoId).toBe('b');
  });

  it('descarta lo que no es karaoke, no nombra la canción o dura demasiado', () => {
    const pick = pickKaraokeVideo(
      [
        r('a', 'Queen - Bohemian Rhapsody (Official Video)', 'Queen Official', 1e9),
        r('b', 'Another One Bites the Dust karaoke', 'Sing King', 1e6),
        r('c', 'Bohemian Rhapsody karaoke 1 hora', 'Sing King', 1e6, 3600),
      ],
      song,
    );
    expect(pick).toBeNull();
  });

  it('ignora tildes y mayúsculas', () => {
    const pick = pickKaraokeVideo([r('a', 'DE MUSICA LIGERA - Soda Stereo (Karaoke)', 'Karaoke Version', 5)], { title: 'De Música Ligera' });
    expect(pick?.videoId).toBe('a');
  });
});
