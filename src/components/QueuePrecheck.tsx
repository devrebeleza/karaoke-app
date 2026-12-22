import { useEffect, useRef } from 'react';
import { isUnplayableError } from '../../shared/youtube';
import { probeVideo } from '../lib/probeVideo';

interface Props {
  songs: { id: number; videoId: string }[];
  /** Un tema de la cola no se puede reproducir en esta TV (país, edad, inserción, borrado...). */
  onUnplayable(songId: number, code: number): void;
}

/**
 * Respaldo de la revisión al agregar: repasa los temas de la cola, por si alguno entró cuando
 * la TV no estaba conectada o no contestó a tiempo.
 */
export default function QueuePrecheck({ songs, onUnplayable }: Props) {
  const report = useRef(onUnplayable);
  report.current = onUnplayable;
  const checked = useRef(new Set<number>()); // ids de tema ya revisados

  useEffect(() => {
    for (const { id, videoId } of songs) {
      if (checked.current.has(id)) continue;
      checked.current.add(id);
      void probeVideo(videoId).then((r) => {
        if (r?.error != null && isUnplayableError(r.error)) report.current(id, r.error);
      });
    }
  }, [songs]);

  return null;
}
