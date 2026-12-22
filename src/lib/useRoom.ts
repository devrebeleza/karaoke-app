import { useCallback, useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import type { Reaction } from '../../shared/reactions';
import type { RoomState } from '../../shared/types';
import { getClientId } from './identity';
import { probeVideo } from './probeVideo';

export type Status = 'connecting' | 'online' | 'offline' | 'error';
export type Ack = { ok: boolean; error?: string };

/** Se une a una sala por socket.io y mantiene el estado en vivo. Reenvía el join al reconectar. */
export function useRoom(code: string, role: 'tv' | 'remote', name = '', enabled = true, onReaction?: (r: Reaction) => void) {
  const [state, setState] = useState<RoomState | null>(null);
  const [status, setStatus] = useState<Status>('connecting');
  const [error, setError] = useState('');
  const socketRef = useRef<Socket | null>(null);
  const reactionRef = useRef(onReaction);
  reactionRef.current = onReaction;

  useEffect(() => {
    if (!enabled) return;
    const socket = io({ transports: ['websocket', 'polling'] });
    socketRef.current = socket;

    const join = () =>
      socket.emit('join', { code, role, name, clientId: getClientId() }, (r: Ack) => {
        if (r.ok) {
          setStatus('online');
          setError('');
        } else {
          setStatus('error');
          setError(r.error ?? 'No se pudo entrar');
        }
      });

    socket.on('connect', join);
    socket.on('disconnect', () => setStatus('offline'));
    socket.on('state', (s: RoomState) => setState(s));
    socket.on('reaction', (r: Reaction) => reactionRef.current?.(r));
    // Solo se lo piden a la TV: probar un video antes de que entre a la cola.
    socket.on('video:check', (p: { videoId: string }, reply: (r: unknown) => void) => {
      void probeVideo(p.videoId).then(reply, () => reply(null));
    });
    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [code, role, name, enabled]);

  const emit = useCallback(
    (event: string, payload: unknown = {}): Promise<Ack> =>
      new Promise((resolve) => {
        const socket = socketRef.current;
        if (!socket?.connected) return resolve({ ok: false, error: 'Sin conexión' });
        // Agregar puede tardar: busca el video del catálogo y lo verifica.
        socket.timeout(10000).emit(event, payload, (err: Error | null, r: Ack) => resolve(err ? { ok: false, error: 'Sin respuesta' } : r));
      }),
    [],
  );

  /** Envía un evento sin esperar respuesta (por ejemplo, un emoticón). */
  const fire = useCallback((event: string, payload: unknown = {}) => {
    socketRef.current?.emit(event, payload);
  }, []);

  return { state, status, error, emit, fire };
}
