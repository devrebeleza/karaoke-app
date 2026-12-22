import type { Notice, RoomState, Song } from '../shared/types';
import { songLabel } from '../shared/types';
import { shuffle } from '../shared/shuffle';

export { shuffle };

/** Lógica pura de una sala: sin sockets, sin red, sin reloj. Cada función devuelve una sala nueva. */
export interface Room extends Omit<RoomState, 'connected'> {
  /** Contador para ids de canciones y avisos. */
  seq: number;
}

export type Actor = { kind: 'tv' } | { kind: 'remote'; id: string; name?: string };

export type Result<T> = ({ ok: true } & T) | { ok: false; error: string };

export const MAX_QUEUE = 100;
export const MAX_SINGERS = 30;
export const MAX_NAME = 30;
/** «Ana y Beto» en un dúo. */
export const MAX_SINGER = 62;

export function createRoom(code: string): Room {
  return { code, current: null, queue: [], singers: [], turns: [], notice: null, seq: 0 };
}

export interface NewSong {
  videoId: string;
  singer: string;
  addedBy: string;
  addedById: string;
}

/**
 * Ubica un tema nuevo en la cola alternando cantantes: el segundo tema de alguien va después del primero
 * de cada uno de los demás, y así. El que suena cuenta. No cambia el orden de lo que ya estaba.
 */
function enqueue(current: Song, queue: readonly Song[], song: Song): Song[] {
  const turns = new Map<string, number>();
  /** Vuelta en la que le toca a este tema: cuántos tiene antes quien lo canta. */
  const round = (s: Song) => {
    const key = s.singer.toLowerCase();
    const n = turns.get(key) ?? 0;
    turns.set(key, n + 1);
    return n;
  };
  round(current);
  const rounds = queue.map(round);
  const mine = round(song);
  const at = rounds.findIndex((r) => r > mine);
  return at < 0 ? [...queue, song] : [...queue.slice(0, at), song, ...queue.slice(at)];
}

/** Agrega un tema. Si no suena nada, empieza a sonar enseguida. */
export function addSong(room: Room, input: NewSong): Result<{ room: Room; song: Song }> {
  const singer = input.singer.trim().slice(0, MAX_SINGER);
  const addedBy = input.addedBy.trim().slice(0, MAX_NAME);
  if (!singer || !addedBy) return { ok: false, error: 'Falta el nombre' };
  if (room.queue.length >= MAX_QUEUE) return { ok: false, error: 'La cola está llena' };

  const song: Song = {
    id: room.seq + 1,
    videoId: input.videoId,
    title: null,
    singer,
    addedBy,
    addedById: input.addedById,
  };
  const turns = [...room.turns.filter((t) => t.toLowerCase() !== singer.toLowerCase()), singer];
  const next: Room = { ...room, seq: song.id, turns };
  return room.current
    ? { ok: true, song, room: { ...next, queue: enqueue(room.current, room.queue, song) } }
    : { ok: true, song, room: { ...next, current: song } };
}

/** Pasa al siguiente tema (o a "nada" si la cola está vacía). */
export function advance(room: Room): Room {
  const [next, ...rest] = room.queue;
  return { ...room, current: next ?? null, queue: rest };
}

/** El reproductor avisa que terminó un video. Se ignora si ya no es el actual (evita saltos dobles). */
export function endSong(room: Room, songId: number): Room {
  return room.current?.id === songId ? advance(room) : room;
}

/**
 * El reproductor no pudo reproducir el video: avisa y salta al siguiente.
 * Si el tema que falló todavía está en la cola (lo detectó la precarga de la TV), solo se quita de ahí.
 */
export function reportError(room: Room, songId: number, code: number | string): Room {
  const queued = room.queue.find((s) => s.id === songId);
  if (queued) {
    const notice: Notice = {
      id: room.seq + 1,
      text: `«${songLabel(queued)}» no se puede reproducir (error ${code}). Se quitó de la cola.`,
    };
    return { ...room, queue: room.queue.filter((s) => s.id !== songId), seq: notice.id, notice };
  }
  if (room.current?.id !== songId) return room;
  const failed = room.current;
  const next = advance(room);
  const notice: Notice = {
    id: next.seq + 1,
    text: `No se puede reproducir «${songLabel(failed)}» (error ${code}). Se salta al siguiente.`,
  };
  return { ...next, seq: notice.id, notice };
}

/** La TV puede saltar siempre; un celular solo si pidió el tema que suena. */
export function skipCurrent(room: Room, actor: Actor): Result<{ room: Room }> {
  if (!room.current) return { ok: false, error: 'No hay nada sonando' };
  if (actor.kind === 'remote' && actor.id !== room.current.addedById) {
    return { ok: false, error: 'Solo quien pidió la canción puede saltarla' };
  }
  return { ok: true, room: advance(room) };
}

/** Quita un tema de la cola (no el que suena: ese se salta). La TV puede quitar cualquiera; un celular, los que pidió. */
export function removeSong(room: Room, songId: number, actor: Actor): Result<{ room: Room }> {
  const song = room.queue.find((s) => s.id === songId);
  if (!song) return { ok: false, error: 'Ese tema ya no está en la cola' };
  if (actor.kind === 'remote' && actor.id !== song.addedById) {
    return { ok: false, error: 'Solo quien pidió la canción puede quitarla' };
  }
  const queue = room.queue.filter((s) => s.id !== songId);
  // Si a quien cantaba no le queda ningún tema, no perdió el turno.
  const singer = song.singer.toLowerCase();
  const stillSings = [room.current, ...queue].some((s) => s?.singer.toLowerCase() === singer);
  const turns = stillSings ? room.turns : room.turns.filter((t) => t.toLowerCase() !== singer);
  return { ok: true, room: { ...room, queue, turns } };
}

/**
 * Cambia quién canta un tema de la cola, sin moverlo de lugar. La TV y quien lo pidió pueden dárselo a
 * cualquiera; los demás celulares solo pueden quedárselo (ponerse ellos).
 */
export function assignSong(room: Room, songId: number, rawSinger: string, actor: Actor): Result<{ room: Room }> {
  const song = room.queue.find((s) => s.id === songId);
  if (!song) return { ok: false, error: 'Ese tema ya no está en la cola' };
  const singer = rawSinger.trim().slice(0, MAX_SINGER);
  if (!singer) return { ok: false, error: 'Falta el nombre' };
  if (actor.kind === 'remote' && actor.id !== song.addedById && singer.toLowerCase() !== actor.name?.toLowerCase()) {
    return { ok: false, error: 'En los temas de otra persona solo podés ponerte vos' };
  }
  if (singer === song.singer) return { ok: true, room };

  const queue = room.queue.map((s) => (s.id === songId ? { ...s, singer } : s));
  // Quien lo deja no pierde el turno si no le queda otro tema; quien lo recibe, lo usa.
  const stillSings = [room.current, ...queue].some((s) => s?.singer.toLowerCase() === song.singer.toLowerCase());
  const turns = room.turns.filter(
    (t) => t.toLowerCase() !== singer.toLowerCase() && (stillSings || t.toLowerCase() !== song.singer.toLowerCase()),
  );
  return { ok: true, room: { ...room, queue, turns: [...turns, singer] } };
}

export function setTitle(room: Room, songId: number, title: string): Room {
  const patch = (s: Song): Song => (s.id === songId ? { ...s, title } : s);
  return {
    ...room,
    current: room.current ? patch(room.current) : null,
    queue: room.queue.map(patch),
  };
}

export function addSinger(room: Room, rawName: string): Result<{ room: Room }> {
  const name = rawName.trim().replace(/\s+/g, ' ').slice(0, MAX_NAME);
  if (!name) return { ok: false, error: 'Falta el nombre' };
  if (room.singers.some((s) => s.toLowerCase() === name.toLowerCase())) {
    return { ok: false, error: 'Ese cantante ya está anotado' };
  }
  if (room.singers.length >= MAX_SINGERS) return { ok: false, error: 'Hay demasiados cantantes' };
  return { ok: true, room: { ...room, singers: [...room.singers, name] } };
}

export function removeSinger(room: Room, name: string): Room {
  return { ...room, singers: room.singers.filter((s) => s !== name) };
}

/**
 * Sortea el orden de los cantantes y reordena la cola por turnos: un tema de cada cantante
 * siguiendo el orden sorteado, y vuelta a empezar. El tema que suena no se toca, y los temas
 * de un mismo cantante conservan su orden relativo. Quien canta sin estar anotado va al final.
 */
export function drawSingers(room: Room, random: () => number = Math.random): Result<{ room: Room }> {
  if (room.singers.length === 0) return { ok: false, error: 'Anotá al menos un cantante' };

  const singers = shuffle(room.singers, random);
  const key = (name: string) => name.toLowerCase();
  const order = singers.map(key);
  for (const song of room.queue) {
    if (!order.includes(key(song.singer))) order.push(key(song.singer));
  }

  const buckets = new Map<string, Song[]>(order.map((k) => [k, []]));
  for (const song of room.queue) buckets.get(key(song.singer))!.push(song);

  const queue: Song[] = [];
  while (queue.length < room.queue.length) {
    for (const k of order) {
      const song = buckets.get(k)!.shift();
      if (song) queue.push(song);
    }
  }
  return { ok: true, room: { ...room, singers, queue } };
}
