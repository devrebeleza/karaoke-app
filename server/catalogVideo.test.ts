import { describe, expect, it } from 'vitest';
import { pickKaraokeVideo, rankKaraokeVideos } from './catalogVideo';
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

describe('rankKaraokeVideos', () => {
  it('prefiere un canal de karaoke conocido aunque tenga menos vistas', () => {
    const [pick] = rankKaraokeVideos(
      [r('a', 'Queen - Bohemian Rhapsody (Karaoke)', 'Canal X', 9_000_000), r('b', 'Bohemian Rhapsody (Karaoke Version)', 'Sing King', 1_000)],
      song,
    );
    expect(pick?.videoId).toBe('b');
  });

  it('sin canal conocido, el más visto', () => {
    const [pick] = rankKaraokeVideos([r('a', 'Bohemian Rhapsody karaoke', 'X', 10), r('b', 'Bohemian Rhapsody lyrics', 'Y', 500)], song);
    expect(pick?.videoId).toBe('b');
  });

  it('descarta lo que no es karaoke, no nombra la canción o dura demasiado', () => {
    const [pick] = rankKaraokeVideos(
      [
        r('a', 'Queen - Bohemian Rhapsody (Official Video)', 'Queen Official', 1e9),
        r('b', 'Another One Bites the Dust karaoke', 'Sing King', 1e6),
        r('c', 'Bohemian Rhapsody karaoke 1 hora', 'Sing King', 1e6, 3600),
      ],
      song,
    );
    expect(pick).toBeUndefined();
  });

  it('ignora tildes y mayúsculas', () => {
    const [pick] = rankKaraokeVideos([r('a', 'DE MUSICA LIGERA - Soda Stereo (Karaoke)', 'Karaoke Version', 5)], { title: 'De Música Ligera' });
    expect(pick?.videoId).toBe('a');
  });
});

describe('pickKaraokeVideo', () => {
  const results = [r('a', 'Bohemian Rhapsody karaoke', 'Sing King', 100), r('b', 'Bohemian Rhapsody karaoke', 'Otro', 10)];

  it('saltea los que no se pueden insertar', async () => {
    const pick = await pickKaraokeVideo(results, song, async (id) =>
      id === 'a' ? { status: 'unavailable', reason: 'sin inserción' } : { status: 'ok', title: null },
    );
    expect(pick?.videoId).toBe('b');
  });

  it('si no se puede verificar, se queda con el mejor', async () => {
    expect((await pickKaraokeVideo(results, song, async () => ({ status: 'unknown' })))?.videoId).toBe('a');
  });

  it('null si ninguno se puede insertar', async () => {
    expect(await pickKaraokeVideo(results, song, async () => ({ status: 'unavailable', reason: 'x' }))).toBeNull();
  });
});
