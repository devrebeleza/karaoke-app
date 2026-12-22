export interface Song {
  id: number;
  videoId: string;
  title: string | null;
  /** Quien canta. */
  singer: string;
  /** Nombre de quien pidió el tema. */
  addedBy: string;
  /** clientId de quien pidió el tema (para permitir "Saltar"). */
  addedById: string;
}

export interface Notice {
  id: number;
  text: string;
}

export interface RoomState {
  code: string;
  current: Song | null;
  queue: Song[];
  /** Cantantes anotados, en el orden del último sorteo. */
  singers: string[];
  /** Quienes ya tuvieron turno: primero el que hace más que no suma un tema, último el más reciente. */
  turns: string[];
  notice: Notice | null;
  connected: number;
}

export const songLabel = (s: Song): string => s.title ?? `Video ${s.videoId}`;
