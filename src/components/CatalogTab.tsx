import { useState } from 'react';
import { CATALOG, catalogGenres, type CatalogSong } from '../../shared/catalog';
import { useSessionState } from '../lib/useSessionState';
import PreviewPlayer from './PreviewPlayer';
import { button, field, type Emit } from './ui';

const PREVIEW_SECONDS = 15;
const previewStart = (seconds: number) => (seconds > 90 ? 30 : Math.floor(seconds * 0.25));

interface Preview {
  id: string;
  videoId?: string;
  seconds?: number;
  error?: string;
}

/** Lista pre-armada de canciones populares con letra (solistas y dúos). */
export default function CatalogTab({ name, singers, emit }: { name: string; singers: string[]; emit: Emit }) {
  const [duet, setDuet] = useSessionState('karaoke:catalog:duet', false);
  const [genre, setGenre] = useSessionState('karaoke:catalog:genre', '');
  const [filter, setFilter] = useSessionState('karaoke:catalog:filter', '');
  const [singer, setSinger] = useState(name);
  const [partner, setPartner] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [addedIds, setAddedIds] = useSessionState<string[]>('karaoke:catalog:added', []);
  const [preview, setPreview] = useState<Preview | null>(null);

  const people = [name, ...singers.filter((s) => s.toLowerCase() !== name.toLowerCase())];
  const genres = catalogGenres(duet);
  const q = filter.trim().toLowerCase();
  const songs = CATALOG.filter(
    (s) => s.duet === duet && (!genre || s.genre === genre) && (!q || `${s.title} ${s.artist}`.toLowerCase().includes(q)),
  );

  const who = people.includes(singer) ? singer : name;
  const singerLabel = duet && partner.trim() ? `${who} y ${partner.trim()}` : who;

  async function add(song: CatalogSong) {
    if (duet && !partner.trim()) return setMsg('Elegí con quién canta el dúo');
    setBusy(song.id);
    setMsg('');
    const r = await emit('song:add', { catalogId: song.id, singer: singerLabel });
    setBusy(null);
    if (r.ok) {
      setAddedIds((prev) => [...new Set([...prev, song.id])]);
      setMsg(`✓ «${song.title}» agregada a la cola`);
    } else setMsg(r.error ?? 'No se pudo agregar');
  }

  async function togglePreview(song: CatalogSong) {
    if (preview?.id === song.id) return setPreview(null);
    setPreview({ id: song.id });
    try {
      const r = await fetch(`/api/catalog/${song.id}/video`);
      if (!r.ok) throw new Error();
      const v = (await r.json()) as { videoId: string; seconds: number };
      setPreview((cur) => (cur?.id === song.id ? { id: song.id, videoId: v.videoId, seconds: v.seconds } : cur));
    } catch {
      setPreview((cur) => (cur?.id === song.id ? { id: song.id, error: 'No se encontró un video con letra' } : cur));
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-1">
        {[
          [false, 'Solistas'],
          [true, 'Dúos'],
        ].map(([d, label]) => (
          <button
            key={String(d)}
            onClick={() => {
              setDuet(d as boolean);
              setGenre('');
            }}
            className={`rounded-lg px-2 py-2 text-sm font-semibold ${duet === d ? 'bg-violet-600' : 'bg-white/5 text-violet-200/70'}`}
          >
            {label as string}
          </button>
        ))}
      </div>

      <div className="flex items-center gap-2">
        <label className="text-sm text-violet-200/70">Canta</label>
        <select className={`${field} py-2`} value={who} onChange={(e) => setSinger(e.target.value)}>
          {people.map((o) => (
            <option key={o} value={o} className="text-black">
              {o}
              {o === name ? ' (yo)' : ''}
            </option>
          ))}
        </select>
      </div>
      {duet && (
        <div className="flex items-center gap-2">
          <label className="text-sm text-violet-200/70">Con</label>
          <input className={`${field} py-2`} list="duet-partners" placeholder="Nombre de la otra persona" maxLength={30} value={partner} onChange={(e) => setPartner(e.target.value)} />
          <datalist id="duet-partners">
            {people
              .filter((p) => p !== who)
              .map((p) => (
                <option key={p} value={p} />
              ))}
          </datalist>
        </div>
      )}

      <div className="flex gap-2">
        <input className={`${field} py-2`} type="search" placeholder="Filtrar por título o artista" value={filter} onChange={(e) => setFilter(e.target.value)} />
        <select className={`${field} w-auto py-2`} value={genre} onChange={(e) => setGenre(e.target.value)} aria-label="Género">
          <option value="" className="text-black">
            Todos
          </option>
          {genres.map((g) => (
            <option key={g} value={g} className="text-black">
              {g}
            </option>
          ))}
        </select>
      </div>

      {msg && <p className={msg.startsWith('✓') ? 'text-emerald-300' : 'text-rose-300'}>{msg}</p>}

      <ul className="flex flex-col gap-2">
        {songs.length === 0 && <li className="text-violet-200/60">Sin resultados.</li>}
        {songs.map((s) => (
          <li key={s.id} className="rounded-xl bg-white/5 p-2">
            <div className="flex items-center gap-2">
              <button
                className="h-10 w-10 flex-none rounded-lg bg-white/10 text-lg"
                onClick={() => togglePreview(s)}
                aria-label={`Escuchar un fragmento de ${s.title}`}
              >
                {preview?.id === s.id ? '⏹' : '▶'}
              </button>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-semibold">{s.title}</div>
                <div className="truncate text-xs text-violet-200/60">
                  {s.artist} · {s.genre}
                </div>
              </div>
              <button
                className={`${button} px-3 py-2 text-base`}
                disabled={busy !== null}
                onClick={() => add(s)}
                aria-label={`Agregar ${s.title}`}
              >
                {busy === s.id ? '…' : addedIds.includes(s.id) ? '✓' : '+'}
              </button>
            </div>
            {preview?.id === s.id && (
              <>
                {!preview.videoId && !preview.error && <p className="mt-2 text-sm text-violet-200/70">Buscando el video…</p>}
                {preview.error && <p className="mt-2 text-sm text-amber-200">{preview.error}</p>}
                {preview.videoId && (
                  <PreviewPlayer
                    videoId={preview.videoId}
                    start={previewStart(preview.seconds ?? 0)}
                    end={previewStart(preview.seconds ?? 0) + PREVIEW_SECONDS}
                    onDone={() => setPreview(null)}
                  />
                )}
              </>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
