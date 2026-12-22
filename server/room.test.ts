import { describe, expect, it } from 'vitest';
import {
  addSinger,
  addSong,
  advance,
  createRoom,
  drawSingers,
  endSong,
  removeSinger,
  reportError,
  setTitle,
  shuffle,
  skipCurrent,
  type Room,
  assignSong, removeSong,
} from './room';

function add(room: Room, videoId: string, who = 'Ana', singer = who, id = `id-${who}`): Room {
  const r = addSong(room, { videoId, singer, addedBy: who, addedById: id });
  if (!r.ok) throw new Error(r.error);
  return r.room;
}
const ids = (room: Room) => room.queue.map((s) => s.videoId);

describe('agregar', () => {
  it('el primer tema empieza a sonar', () => {
    const room = add(createRoom('1234'), 'aaaaaaaaaaa');
    expect(room.current?.videoId).toBe('aaaaaaaaaaa');
    expect(room.queue).toEqual([]);
  });

  it('los siguientes quedan en cola, en orden', () => {
    let room = add(createRoom('1234'), 'a');
    room = add(room, 'b');
    room = add(room, 'c');
    expect(room.current?.videoId).toBe('a');
    expect(ids(room)).toEqual(['b', 'c']);
  });

  it('cada tema tiene un id distinto, aunque sea el mismo video', () => {
    const room = add(add(createRoom('1234'), 'a'), 'a');
    expect(room.current!.id).not.toBe(room.queue[0].id);
  });

  it('guarda quién lo pidió y quién canta', () => {
    const room = add(createRoom('1234'), 'a', 'Ana', 'Beto');
    expect(room.current).toMatchObject({ addedBy: 'Ana', singer: 'Beto' });
  });

  it('rechaza nombre vacío', () => {
    const r = addSong(createRoom('1234'), { videoId: 'a', singer: ' ', addedBy: 'Ana', addedById: 'x' });
    expect(r.ok).toBe(false);
  });

  it('no muta la sala original', () => {
    const base = createRoom('1234');
    add(base, 'a');
    expect(base.current).toBeNull();
  });
});

describe('avanzar', () => {
  it('pasa al siguiente y deja la sala vacía al final', () => {
    let room = add(add(createRoom('1234'), 'a'), 'b');
    room = advance(room);
    expect(room.current?.videoId).toBe('b');
    room = advance(room);
    expect(room.current).toBeNull();
    expect(advance(room).current).toBeNull();
  });

  it('endSong avanza solo si es el tema actual (evita saltos dobles)', () => {
    const room = add(add(createRoom('1234'), 'a'), 'b');
    const first = room.current!.id;
    const after = endSong(room, first);
    expect(after.current?.videoId).toBe('b');
    expect(endSong(after, first)).toBe(after);
  });

  it('un tema nuevo después de quedar vacía suena enseguida', () => {
    let room = advance(add(createRoom('1234'), 'a'));
    room = add(room, 'b');
    expect(room.current?.videoId).toBe('b');
  });
});

describe('saltar', () => {
  it('la TV siempre puede', () => {
    const room = add(add(createRoom('1234'), 'a', 'Ana'), 'b', 'Beto');
    const r = skipCurrent(room, { kind: 'tv' });
    expect(r.ok && r.room.current?.videoId).toBe('b');
  });

  it('quien pidió el tema puede', () => {
    const room = add(add(createRoom('1234'), 'a', 'Ana', 'Ana', 'x1'), 'b', 'Beto');
    expect(skipCurrent(room, { kind: 'remote', id: 'x1' }).ok).toBe(true);
  });

  it('otra persona no puede', () => {
    const room = add(add(createRoom('1234'), 'a', 'Ana', 'Ana', 'x1'), 'b', 'Beto');
    const r = skipCurrent(room, { kind: 'remote', id: 'otro' });
    expect(r.ok).toBe(false);
  });

  it('el que canta pero no pidió el tema no puede', () => {
    const room = add(createRoom('1234'), 'a', 'Ana', 'Beto', 'x1');
    expect(skipCurrent(room, { kind: 'remote', id: 'beto' }).ok).toBe(false);
  });

  it('sin nada sonando falla', () => {
    expect(skipCurrent(createRoom('1234'), { kind: 'tv' }).ok).toBe(false);
  });
});

describe('salteo por error', () => {
  it('salta al siguiente y deja un aviso con el motivo', () => {
    let room = add(add(createRoom('1234'), 'a'), 'b');
    room = setTitle(room, room.current!.id, 'Canción A');
    const after = reportError(room, room.current!.id, 150);
    expect(after.current?.videoId).toBe('b');
    expect(after.notice?.text).toContain('Canción A');
    expect(after.notice?.text).toContain('150');
  });

  it('cada aviso tiene id distinto', () => {
    let room = add(add(add(createRoom('1234'), 'a'), 'b'), 'c');
    room = reportError(room, room.current!.id, 101);
    const first = room.notice!.id;
    room = reportError(room, room.current!.id, 101);
    expect(room.notice!.id).not.toBe(first);
    expect(room.current).toMatchObject({ videoId: 'c' });
  });

  it('un error de un tema en cola lo quita sin tocar el actual', () => {
    const room = add(add(add(createRoom('1234'), 'a'), 'b'), 'c');
    const after = reportError(room, room.queue[0].id, 150);
    expect(after.current?.videoId).toBe('a');
    expect(ids(after)).toEqual(['c']);
    expect(after.notice?.text).toContain('Se quitó de la cola');
  });

  it('ignora un error de un tema que ya no es el actual', () => {
    const room = add(add(createRoom('1234'), 'a'), 'b');
    expect(reportError(room, 999, 101)).toBe(room);
  });

  it('si era el último, queda vacía', () => {
    const room = add(createRoom('1234'), 'a');
    expect(reportError(room, room.current!.id, 2).current).toBeNull();
  });
});

describe('título', () => {
  it('se asigna al actual y a los de la cola', () => {
    let room = add(add(createRoom('1234'), 'a'), 'b');
    room = setTitle(room, room.current!.id, 'A');
    room = setTitle(room, room.queue[0].id, 'B');
    expect([room.current!.title, room.queue[0].title]).toEqual(['A', 'B']);
  });
});

describe('cantantes', () => {
  it('agrega, recorta espacios y no repite (sin distinguir mayúsculas)', () => {
    let r = addSinger(createRoom('1234'), '  Ana   María ');
    expect(r.ok && r.room.singers).toEqual(['Ana María']);
    r = addSinger((r as { room: Room }).room, 'ana maría');
    expect(r.ok).toBe(false);
  });

  it('rechaza vacío', () => {
    expect(addSinger(createRoom('1234'), '   ').ok).toBe(false);
  });

  it('quita', () => {
    let room = createRoom('1234');
    for (const n of ['Ana', 'Beto']) room = (addSinger(room, n) as { room: Room }).room;
    expect(removeSinger(room, 'Ana').singers).toEqual(['Beto']);
  });
});

describe('sorteo', () => {
  const withSingers = (names: string[]) =>
    names.reduce((room, n) => (addSinger(room, n) as { room: Room }).room, createRoom('1234'));

  it('falla sin cantantes', () => {
    expect(drawSingers(createRoom('1234')).ok).toBe(false);
  });

  it('shuffle conserva los elementos y es determinista con un random fijo', () => {
    const out = shuffle([1, 2, 3, 4], () => 0);
    expect([...out].sort()).toEqual([1, 2, 3, 4]);
    expect(shuffle([1, 2, 3, 4], () => 0)).toEqual(out);
  });

  it('ordena la cola por turnos según el orden sorteado', () => {
    let room = withSingers(['Ana', 'Beto', 'Cami']);
    room = add(room, 'cur', 'Ana'); // suena ya, no se toca
    room = add(room, 'a1', 'Ana');
    room = add(room, 'a2', 'Ana');
    room = add(room, 'b1', 'Beto');
    room = add(room, 'c1', 'Cami');
    room = add(room, 'c2', 'Cami');
    const r = drawSingers(room, () => 0.5);
    if (!r.ok) throw new Error(r.error);
    const order = r.room.singers; // orden sorteado
    expect(new Set(order)).toEqual(new Set(['Ana', 'Beto', 'Cami']));
    expect(r.room.current?.videoId).toBe('cur');

    const bySinger = (name: string) => r.room.queue.filter((s) => s.singer === name).map((s) => s.videoId);
    expect(bySinger('Ana')).toEqual(['a1', 'a2']); // orden relativo conservado
    expect(bySinger('Cami')).toEqual(['c1', 'c2']);
    // primera ronda: un tema de cada uno, en el orden sorteado
    expect(r.room.queue.slice(0, 3).map((s) => s.singer)).toEqual(order);
    expect(r.room.queue).toHaveLength(5);
  });

  it('quien canta sin estar anotado va al final', () => {
    let room = withSingers(['Ana']);
    room = add(room, 'cur', 'Ana');
    room = add(room, 'x1', 'Ana', 'Invitado');
    room = add(room, 'a1', 'Ana');
    const r = drawSingers(room);
    expect(r.ok && ids(r.room)).toEqual(['a1', 'x1']);
  });
});

describe('turnos', () => {
  const add = (room: ReturnType<typeof createRoom>, singer: string) => {
    const r = addSong(room, { videoId: 'dQw4w9WgXcQ', singer, addedBy: 'TV', addedById: 'tv' });
    if (!r.ok) throw new Error(r.error);
    return r;
  };

  it('recuerda el orden aunque los temas ya se hayan cantado', () => {
    let room = createRoom('1234');
    for (const singer of ['Ana', 'Beto', 'ana']) {
      const r = add(room, singer);
      room = endSong(r.room, r.song.id);
    }
    expect(room.current).toBeNull();
    expect(room.turns).toEqual(['Beto', 'ana']);
  });
});

describe('removeSong', () => {
  // Suena el tema 1 (de Ana); en cola, el 2 (de Beto).
  const room = ['Ana', 'Beto'].reduce((acc, singer) => {
    const r = addSong(acc, { videoId: 'dQw4w9WgXcQ', singer, addedBy: singer, addedById: singer });
    if (!r.ok) throw new Error(r.error);
    return r.room;
  }, createRoom('1234'));

  it.each([
    ['la TV', { kind: 'tv' } as const],
    ['quien lo pidió', { kind: 'remote', id: 'Beto' } as const],
  ])('%s puede quitarlo, y quien cantaba no pierde el turno', (_quien, actor) => {
    const r = removeSong(room, 2, actor);
    expect(r.ok && [r.room.queue, r.room.turns]).toEqual([[], ['Ana']]);
  });

  it('otro celular no puede', () => {
    expect(removeSong(room, 2, { kind: 'remote', id: 'Ana' })).toMatchObject({ ok: false });
  });

  it('el que suena no se quita', () => {
    expect(removeSong(room, 1, { kind: 'tv' })).toMatchObject({ ok: false });
  });
});

describe('la cola alterna cantantes', () => {
  const fill = (singers: string[]) =>
    singers.reduce((room, singer) => {
      const r = addSong(room, { videoId: 'dQw4w9WgXcQ', singer, addedBy: 'TV', addedById: 'tv' });
      if (!r.ok) throw new Error(r.error);
      return r.room;
    }, createRoom('1234'));
  const order = (singers: string[]) => fill(singers).queue.map((s) => s.singer);

  it('quien llega después no espera a que otro cante todos sus temas', () => {
    expect(order(['Renzo', 'Renzo', 'Renzo', 'Ana'])).toEqual(['Ana', 'Renzo', 'Renzo']);
    expect(order(['Renzo', 'Renzo', 'Renzo', 'Ana', 'Beto', 'Ana'])).toEqual(['Ana', 'Beto', 'Renzo', 'Ana', 'Renzo']);
  });

  it('con un solo cantante respeta el orden de pedido', () => {
    expect(fill(['Renzo', 'Renzo', 'renzo']).queue.map((s) => s.id)).toEqual([2, 3]);
  });
});

describe('assignSong', () => {
  // Suena el tema 1 (de Ana); en cola, el 2 (de Beto).
  const room = ['Ana', 'Beto'].reduce((acc, singer) => {
    const r = addSong(acc, { videoId: 'dQw4w9WgXcQ', singer, addedBy: singer, addedById: singer });
    if (!r.ok) throw new Error(r.error);
    return r.room;
  }, createRoom('1234'));

  it('cambia quién canta y actualiza los turnos', () => {
    const r = assignSong(room, 2, ' Cami ', { kind: 'tv' });
    expect(r.ok && [r.room.queue[0].singer, r.room.turns]).toEqual(['Cami', ['Ana', 'Cami']]);
  });

  it('otro celular puede quedárselo, con sus propias mayúsculas o no', () => {
    const r = assignSong(room, 2, 'Renzo', { kind: 'remote', id: 'r', name: 'renzo' });
    expect(r.ok && r.room.queue[0].singer).toBe('Renzo');
  });

  it('otro celular no puede dárselo a un tercero, y no se acepta un nombre vacío ni el tema que suena', () => {
    expect(assignSong(room, 2, 'Ana', { kind: 'remote', id: 'r', name: 'Renzo' })).toMatchObject({ ok: false });
    expect(assignSong(room, 2, '  ', { kind: 'tv' })).toMatchObject({ ok: false });
    expect(assignSong(room, 1, 'Cami', { kind: 'tv' })).toMatchObject({ ok: false });
  });
});
