import { describe, expect, it, vi } from 'vitest';
import type { RoomState } from '../shared/types';
import { checkVideo, RoomStore, type VideoCheck } from './store';

const song = { videoId: 'dQw4w9WgXcQ', singer: 'Ana', addedBy: 'Ana', addedById: 'a' };

function setup(result: VideoCheck) {
  const states: RoomState[] = [];
  const store = new RoomStore((_c, s) => states.push(s), () => 1, async () => result);
  const code = store.create();
  return { store, code, last: () => states.at(-1)! };
}

describe('RoomStore.addSong con verificación previa', () => {
  it('encola con el título cuando el video es reproducible', async () => {
    const { store, code, last } = setup({ status: 'ok', title: 'Mi canción' });
    expect(await store.addSong(code, song)).toEqual({ ok: true });
    expect(last().current?.title).toBe('Mi canción');
  });

  it('rechaza un video no disponible y no toca la sala', async () => {
    const { store, code, last } = setup({ status: 'unavailable', reason: 'El video no existe, es privado o fue eliminado' });
    const r = await store.addSong(code, song);
    expect(r).toEqual({ ok: false, error: 'No se puede agregar: El video no existe, es privado o fue eliminado' });
    expect(last()).toBeUndefined();
  });

  it('si no se pudo verificar, lo deja pasar (no bloquear por fallas de red)', async () => {
    const { store, code, last } = setup({ status: 'unknown' });
    expect(await store.addSong(code, song)).toEqual({ ok: true });
    expect(last().current?.title).toBeNull();
  });
});

describe('checkVideo (oEmbed)', () => {
  const respond = (status: number, body: unknown = {}) =>
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(body), { status })));

  it.each([
    [200, { title: 'T' }, { status: 'ok', title: 'T' }],
    [401, {}, { status: 'unavailable' }],
    [404, {}, { status: 'unavailable' }],
    [400, {}, { status: 'unavailable' }],
    [429, {}, { status: 'unknown' }],
    [500, {}, { status: 'unknown' }],
  ])('HTTP %i', async (status, body, expected) => {
    respond(status, body);
    expect(await checkVideo('abc')).toMatchObject(expected);
    vi.unstubAllGlobals();
  });

  it('error de red → unknown', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new Error('down'))));
    expect(await checkVideo('abc')).toEqual({ status: 'unknown' });
    vi.unstubAllGlobals();
  });
});
