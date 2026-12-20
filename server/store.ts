import type { RoomState } from '../shared/types';
import {
  addSinger,
  addSong,
  createRoom,
  drawSingers,
  endSong,
  removeSinger,
  reportError,
  setTitle,
  skipCurrent,
  type Actor,
  type NewSong,
  type Result,
  type Room,
} from './room';

async function fetchTitle(videoId: string): Promise<string | null> {
  try {
    const url = `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`)}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
    if (!res.ok) return null;
    const data = (await res.json()) as { title?: unknown };
    return typeof data.title === 'string' ? data.title : null;
  } catch {
    return null;
  }
}

/** Salas en memoria. Cada cambio se emite a quienes estén en la sala. */
export class RoomStore {
  private rooms = new Map<string, Room>();

  constructor(
    private emit: (code: string, state: RoomState) => void,
    private connected: (code: string) => number,
    private lookupTitle: (videoId: string) => Promise<string | null> = fetchTitle,
  ) {}

  has(code: string): boolean {
    return this.rooms.has(code);
  }

  create(code?: string): string {
    if (!code) {
      do code = String(Math.floor(1000 + Math.random() * 9000));
      while (this.rooms.has(code));
    }
    this.rooms.set(code, createRoom(code));
    return code;
  }

  broadcast(code: string): void {
    const room = this.rooms.get(code);
    if (!room) return;
    const { seq: _seq, ...rest } = room;
    this.emit(code, { ...rest, connected: this.connected(code) });
  }

  private set(code: string, room: Room): void {
    this.rooms.set(code, room);
    this.broadcast(code);
  }

  private apply<T extends { room: Room }>(code: string, r: Result<T>): Result<T> {
    if (r.ok) this.set(code, r.room);
    return r;
  }

  /** `title` evita consultar oEmbed cuando ya se conoce (catálogo). */
  addSong(code: string, input: NewSong, title?: string): Result<object> {
    const room = this.rooms.get(code);
    if (!room) return { ok: false, error: 'No existe esa sala' };
    const r = addSong(room, input);
    if (!r.ok) return r;
    const { id, videoId } = r.song;
    if (title) {
      this.set(code, setTitle(r.room, id, title));
      return { ok: true };
    }
    this.set(code, r.room);
    void this.lookupTitle(videoId).then((title) => {
      const current = this.rooms.get(code);
      if (title && current) this.set(code, setTitle(current, id, title));
    });
    return { ok: true };
  }

  skip(code: string, actor: Actor): Result<object> {
    const room = this.rooms.get(code);
    return room ? this.apply(code, skipCurrent(room, actor)) : { ok: false, error: 'No existe esa sala' };
  }

  ended(code: string, songId: number): void {
    const room = this.rooms.get(code);
    if (room) this.update(code, room, endSong(room, songId));
  }

  failed(code: string, songId: number, errorCode: string): void {
    const room = this.rooms.get(code);
    if (room) this.update(code, room, reportError(room, songId, errorCode));
  }

  addSinger(code: string, name: string): Result<object> {
    const room = this.rooms.get(code);
    return room ? this.apply(code, addSinger(room, name)) : { ok: false, error: 'No existe esa sala' };
  }

  removeSinger(code: string, name: string): void {
    const room = this.rooms.get(code);
    if (room) this.set(code, removeSinger(room, name));
  }

  draw(code: string): Result<object> {
    const room = this.rooms.get(code);
    return room ? this.apply(code, drawSingers(room)) : { ok: false, error: 'No existe esa sala' };
  }

  /** Solo emite si la sala cambió (las funciones puras devuelven la misma referencia si no hubo cambio). */
  private update(code: string, before: Room, after: Room): void {
    if (before !== after) this.set(code, after);
  }
}
