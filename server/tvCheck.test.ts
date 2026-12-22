import { describe, expect, it } from 'vitest';
import type { ProbeResult } from '../shared/youtube';
import type { VideoCheck } from './store';
import { checkWithTv, type TvSocket } from './tvCheck';

const tv = (err: Error | null, r?: ProbeResult | null): TvSocket => ({
  timeout: () => ({ emit: (_e, _p, ack) => ack(err, r) }),
});
const ok: VideoCheck = { status: 'ok', title: 'T' };
const run = (socket: TvSocket | undefined, server: VideoCheck = ok) => checkWithTv(Promise.resolve(server), socket, 'abc');

describe('checkWithTv', () => {
  it('rechaza lo que oEmbed deja pasar pero la TV no puede reproducir', async () => {
    expect(await run(tv(null, { error: 150 }))).toMatchObject({ status: 'unavailable' });
  });

  it.each([
    ['no hay TV', undefined],
    ['la TV dice que se puede', tv(null, { error: null })],
    ['la TV no contesta a tiempo', tv(new Error('timeout'))],
    ['la TV no pudo saber', tv(null, null)],
    ['el error puede ser pasajero', tv(null, { error: 5 })],
  ])('deja la respuesta del servidor si %s', async (_caso, socket) => {
    expect(await run(socket)).toEqual(ok);
  });

  it('respeta el rechazo del servidor aunque la TV no vea nada', async () => {
    const no: VideoCheck = { status: 'unavailable', reason: 'borrado' };
    expect(await run(tv(null, { error: null }), no)).toEqual(no);
  });
});
