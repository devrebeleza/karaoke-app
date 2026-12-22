import { QRCodeSVG } from 'qrcode.react';
import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { remoteUrl as buildRemoteUrl } from '../../shared/remoteUrl';
import { songLabel } from '../../shared/types';
import FloatingReactions, { type Floating } from '../components/FloatingReactions';
import QueuePrecheck from '../components/QueuePrecheck';
import RoomPanel from '../components/RoomPanel';
import YouTubePlayer from '../components/YouTubePlayer';
import { getClientId, getName } from '../lib/identity';
import { useSessionState } from '../lib/useSessionState';
import { useLocalIp } from '../lib/useInfo';
import { useRoom } from '../lib/useRoom';

export default function Tv() {
  const { code = '' } = useParams();
  const savedName = getName();
  const name = savedName || 'TV';
  const [floating, setFloating] = useState<Floating[]>([]);
  const seq = useRef(0);
  const { state, status, error, emit } = useRoom(code, 'tv', name, true, (r) =>
    // Máximo 40 a la vez, para que una ráfaga no sature la pantalla.
    setFloating((prev) => [...prev.slice(-39), { ...r, id: ++seq.current, left: 5 + Math.random() * 85 }]),
  );
  const [panelOpen, setPanelOpen] = useState(false);
  const [showQr, setShowQr] = useSessionState('karaoke:tv:qr', true);
  const ip = useLocalIp();
  const [noticeText, setNoticeText] = useState<string | null>(null);
  const noticeId = state?.notice?.id;
  const noticeMsg = state?.notice?.text;

  // Aviso breve cuando se salta un video por error.
  useEffect(() => {
    if (!noticeMsg) return;
    setNoticeText(noticeMsg);
    const t = setTimeout(() => setNoticeText(null), 5000);
    return () => clearTimeout(t);
  }, [noticeId, noticeMsg]);

  if (status === 'error') {
    return (
      <main className="flex h-full flex-col items-center justify-center gap-4">
        <p className="text-2xl text-rose-300">{error}</p>
        <Link to="/" className="rounded-xl bg-violet-600 px-5 py-3 font-semibold">
          Volver al inicio
        </Link>
      </main>
    );
  }

  const current = state?.current ?? null;
  const next = state?.queue.slice(0, 2) ?? [];
  const remoteUrl = buildRemoteUrl(code, location, ip);

  return (
    <div className="relative h-full w-full overflow-hidden bg-black">
      <YouTubePlayer
        songId={current?.id ?? null}
        videoId={current?.videoId ?? null}
        onEnded={(songId) => emit('song:ended', { songId })}
        onError={(songId, errCode) => emit('song:error', { songId, code: errCode })}
      />

      <FloatingReactions items={floating} onDone={(id) => setFloating((prev) => prev.filter((f) => f.id !== id))} />
      <QueuePrecheck songs={state?.queue ?? []} onUnplayable={(songId, errCode) => emit('song:error', { songId, code: errCode })} />

      {!current && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-6 bg-gradient-to-b from-[#1a0b33] to-[#0b0614] text-center">
          <div className="text-8xl">🎤</div>
          <h1 className="text-6xl font-extrabold text-violet-300">¡Bienvenidos al karaoke!</h1>
          <p className="max-w-2xl text-3xl text-violet-100/80">
            Escaneá el código QR con tu celular para sumar tu primera canción.
          </p>
          <p className="text-2xl text-violet-200/60">
            o entrá a <span className="font-mono text-violet-300">{remoteUrl}</span>
          </p>
        </div>
      )}

      <div className="absolute left-4 top-4 flex items-center gap-4 rounded-2xl bg-black/60 px-5 py-3 backdrop-blur">
        <div>
          <div className="text-xs uppercase tracking-widest text-violet-300/70">Sala</div>
          <div className="font-mono text-4xl font-bold tracking-[.2em] text-violet-200">{code}</div>
        </div>
        <div className="border-l border-violet-400/30 pl-4 text-lg text-violet-100">
          👥 {state?.connected ?? 0} <span className="text-violet-300/70">conectados</span>
        </div>
        {status === 'offline' && <span className="text-amber-300">Reconectando…</span>}
      </div>

      <div className="absolute right-4 top-4 flex gap-2">
        <button
          onClick={() => setPanelOpen((o) => !o)}
          className="rounded-xl bg-black/60 px-5 py-3 text-lg font-semibold text-violet-100 backdrop-blur hover:bg-violet-600"
        >
          {panelOpen ? '✕ Cerrar' : '➕ Agregar canciones'}
        </button>
        {current && (
          <button
            onClick={() => emit('song:skip')}
            className="rounded-xl bg-black/60 px-5 py-3 text-lg font-semibold text-violet-100 backdrop-blur hover:bg-violet-600"
          >
            ⏭ Saltar
          </button>
        )}
      </div>

      {panelOpen && (
        <aside className="absolute bottom-0 right-0 top-20 z-20 w-full max-w-md rounded-tl-2xl border-l border-violet-500/30 bg-[#0b0614]/95 pt-3 shadow-2xl backdrop-blur">
          <RoomPanel isTv state={state} self={state?.singers.length ? null : savedName || null} clientId={getClientId()} emit={emit} />
        </aside>
      )}

      {noticeText && (
        <div className="absolute left-1/2 top-24 max-w-3xl -translate-x-1/2 rounded-2xl bg-amber-500/95 px-6 py-4 text-center text-xl font-semibold text-black shadow-xl">
          {noticeText}
        </div>
      )}

      {showQr ? (
        <div className="absolute bottom-40 right-4 z-10 rounded-2xl bg-white p-3 shadow-xl">
          <QRCodeSVG value={remoteUrl} size={140} />
          <div className="mt-1 text-center text-xs font-semibold text-black">Escaneá para pedir</div>
          <button
            onClick={() => setShowQr(false)}
            className="mt-2 w-full rounded-lg bg-black/80 px-2 py-1 text-xs font-semibold text-white hover:bg-violet-600"
          >
            Ocultar QR
          </button>
        </div>
      ) : (
        <button
          onClick={() => setShowQr(true)}
          className="absolute bottom-40 right-4 z-10 rounded-xl bg-black/60 px-4 py-2 text-sm font-semibold text-violet-100 backdrop-blur hover:bg-violet-600"
        >
          ▣ Mostrar QR
        </button>
      )}

      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center gap-8 bg-gradient-to-t from-black via-black/85 to-transparent px-6 pb-4 pt-10">
        <div className="min-w-0 flex-1">
          {current ? (
            <>
              <div className="truncate text-lg font-bold text-white">🎵 {songLabel(current)}</div>
              <div className="text-sm text-violet-300">Canta: {current.singer}</div>
            </>
          ) : (
            <div className="text-lg text-violet-200/70">Esperando la primera canción…</div>
          )}
        </div>
        {next.length > 0 && (
          <div className="min-w-0 max-w-[45%] flex-1 text-right">
            <div className="text-xs uppercase tracking-widest text-violet-300/70">Siguiente canta</div>
            <div className="truncate text-xl font-bold text-violet-200">🎤 {next[0].singer}</div>
            <div className="truncate text-sm text-violet-100/80">{songLabel(next[0])}</div>
            {next[1] && (
              /* El cantante va primero y no se recorta: si el título es largo, el que se corta es el título. */
              <div className="mt-1 flex justify-end gap-2 text-xs text-violet-100/60">
                <span className="flex-none">Luego:</span>
                <span className="flex-none font-semibold text-violet-300">{next[1].singer}</span>
                <span className="min-w-0 truncate">{songLabel(next[1])}</span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
