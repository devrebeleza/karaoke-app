import type { RoomState } from '../shared/types';
import {
  addSinger,
  addSong,
  assignSong,
  createRoom,
  drawSingers,
  endSong,
  removeSinger,
  removeSong,
  reportError,
  setTitle,
  skipCurrent,
  type Actor,
  type NewSong,
  type Result,
  type Room,
} from './room';

/**
 * Resultado de revisar un video antes de encolarlo.
 * - `ok`: existe y se puede insertar (con su título).
 * - `unavailable`: seguro no se va a poder reproducir (borrado, privado o con inserción desactivada).
 * - `unknown`: no se pudo verificar (red caída, límite de YouTube): se deja pasar.
 */
export type VideoCheck = { status: 'ok'; title: string | null } | { status: 'unavailable'; reason: string } | { status: 'unknown' };

/**
 * oEmbed responde 200 si el video existe y es insertable, 404 si no existe o es privado,
 * 401 si el dueño desactivó la inserción y 400 si el id es inválido. No cubre restricciones
 * por país o edad: esas las detecta el reproductor de la TV al reproducir.
 */
export async function checkVideo(videoId: string): Promise<VideoCheck> {
  try {
    const url = `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`)}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
    if (res.ok) {
      const data = (await res.json()) as { title?: unknown };
      return { status: 'ok', title: typeof data.title === 'string' ? data.title : null };
    }
    if (res.status === 401) return { status: 'unavailable', reason: 'El dueño del video no permite reproducirlo fuera de YouTube' };
    if (res.status === 404 || res.status === 400) return { status: 'unavailable', reason: 'El video no existe, es privado o fue eliminado' };
    return { status: 'unknown' };
  } catch {
    return { status: 'unknown' };
  }
}

/** Salas en memoria. Cada cambio se emite a quienes estén en la sala. */
export class RoomStore {
  private rooms = new Map<string, Room>();

  constructor(
    private emit: (code: string, state: RoomState) => void,
    private connected: (code: string) => number,
    private check: (videoId: string, code: string) => Promise<VideoCheck> = checkVideo,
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

  /** Verifica el video antes de encolarlo: si seguro no se puede reproducir, se rechaza con el motivo. `title` (catálogo) tiene prioridad sobre el de oEmbed. */
  async addSong(code: string, input: NewSong, title?: string): Promise<Result<object>> {
    if (!this.rooms.has(code)) return { ok: false, error: 'No existe esa sala' };
    const check = await this.check(input.videoId, code);
    if (check.status === 'unavailable') return { ok: false, error: `No se puede agregar: ${check.reason}` };

    // La sala pudo cambiar durante la espera: se vuelve a leer.
    const room = this.rooms.get(code);
    if (!room) return { ok: false, error: 'No existe esa sala' };
    const r = addSong(room, input);
    if (!r.ok) return r;
    const finalTitle = title ?? (check.status === 'ok' ? check.title : null);
    this.set(code, finalTitle ? setTitle(r.room, r.song.id, finalTitle) : r.room);
    return { ok: true };
  }

  skip(code: string, actor: Actor): Result<object> {
    const room = this.rooms.get(code);
    return room ? this.apply(code, skipCurrent(room, actor)) : { ok: false, error: 'No existe esa sala' };
  }

  removeSong(code: string, songId: number, actor: Actor): Result<object> {
    const room = this.rooms.get(code);
    return room ? this.apply(code, removeSong(room, songId, actor)) : { ok: false, error: 'No existe esa sala' };
  }

  assignSong(code: string, songId: number, singer: string, actor: Actor): Result<object> {
    const room = this.rooms.get(code);
    return room ? this.apply(code, assignSong(room, songId, singer, actor)) : { ok: false, error: 'No existe esa sala' };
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
