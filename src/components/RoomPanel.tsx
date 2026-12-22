import { useEffect, useState, type FormEvent } from 'react';
import { songLabel, type RoomState, type Song } from '../../shared/types';
import { useSessionState } from '../lib/useSessionState';
import type { useRoom } from '../lib/useRoom';
import CatalogTab from './CatalogTab';
import PreviewPlayer from './PreviewPlayer';
import { defaultSinger, resolveSinger, singerOptions } from '../../shared/singers';
import SingerSelect from './SingerSelect';
import { button, field, type Emit } from './ui';

export { button, field };

type Tab = 'add' | 'popular' | 'queue' | 'singers';

/** Pestañas Agregar / En cola / Cantantes. Las usan el celular y la TV (en la PC). */
/** `self`: nombre propio para poder cantar; null en la TV si no tiene nombre guardado. */
export default function RoomPanel({ state, self, clientId, emit, isTv = false }: { state: RoomState | null; self: string | null; clientId: string; emit: Emit; isTv?: boolean }) {
  const [tab, setTab] = useSessionState<Tab>('karaoke:tab', 'add');
  const turns = state?.turns ?? [];
  const total = (state?.current ? 1 : 0) + (state?.queue.length ?? 0);
  const tabs: [Tab, string][] = [
    ['add', 'Buscar'],
    ['popular', 'Populares'],
    ['queue', `En cola${total ? ` (${total})` : ''}`],
    ['singers', 'Cantantes'],
  ];
  return (
    <div className="flex h-full min-h-0 flex-col">
      <nav className="grid grid-cols-4 gap-1 px-4">
        {tabs.map(([id, label]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`rounded-lg px-1 py-2 text-xs font-semibold ${tab === id ? 'bg-violet-600' : 'bg-white/5 text-violet-200/70'}`}
          >
            {label}
          </button>
        ))}
      </nav>
      <div className="flex-1 overflow-y-auto px-4 py-4">
        {tab === 'add' && <AddTab self={self} singers={state?.singers ?? []} turns={turns} emit={emit} />}
        {tab === 'popular' && <CatalogTab self={self} singers={state?.singers ?? []} turns={turns} emit={emit} />}
        {tab === 'queue' && <QueueTab state={state} self={self} clientId={clientId} isTv={isTv} emit={emit} />}
        {tab === 'singers' && <SingersTab singers={state?.singers ?? []} emit={emit} />}
      </div>
    </div>
  );
}


interface Result {
  videoId: string;
  title: string;
  channel: string;
  duration: string;
  seconds: number;
  views: number;
  thumbnail: string;
}

const GENRES = ['Pop', 'Rock', 'Rock nacional', 'Baladas', 'Cumbia', 'Salsa', 'Reggaeton', 'Cuarteto', 'Folklore', 'Hip hop', 'Disco', 'Country', 'Reggae', 'Boleros'];
/** Géneros del catálogo local: [etiqueta, valor en data/catalog.json]. */
const LOCAL_GENRES: [string, string][] = [['Todos', ''], ['Rock nacional', 'rock'], ['Cumbia', 'cumbia'], ['Pop', 'pop'], ['Baladas', 'balada'], ['Folklore', 'folklore'], ['Latino', 'latino'], ['Internacional', 'internacional']];
const DECADES = ['', '', '60s', '70s', '80s', '90s', '2000s', '2010s'];
const pick = <T,>(items: readonly T[]): T => items[Math.floor(Math.random() * items.length)];

const PREVIEW_SECONDS = 15;
/** Fragmento desde el segundo 30 (o desde el 25% si el video es corto). */
const previewStart = (seconds: number) => (seconds > 90 ? 30 : Math.floor(seconds * 0.25));
const formatViews = (n: number) => new Intl.NumberFormat('es', { notation: 'compact' }).format(n);

function AddTab({ self, singers, turns, emit }: { self: string | null; singers: string[]; turns: string[]; emit: Emit }) {
  const [query, setQuery] = useSessionState('karaoke:query', '');
  const [karaoke, setKaraoke] = useState(true);
  const [local, setLocal] = useSessionState('karaoke:local', false);
  const [results, setResults] = useSessionState<Result[] | null>('karaoke:results', null);
  const [searching, setSearching] = useState(false);
  const [link, setLink] = useState('');
  const [singer, setSinger] = useState('');
  const [mine, setMine] = useSessionState('karaoke:singer:mine', false);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [genre, setGenre] = useState(GENRES[0]);
  const [localGenre, setLocalGenre] = useState('');
  const [addedIds, setAddedIds] = useSessionState<string[]>('karaoke:added', []);
  const added = new Set(addedIds);
  const [preview, setPreview] = useState<string | null>(null);
  const options = singerOptions(self, singers);
  const who = resolveSinger(options, singer, defaultSinger(singers, self, turns, mine));

  // Autocompletado (datalist nativo) con una pequeña espera entre teclas.
  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) return setSuggestions([]);
    const t = setTimeout(() => {
      fetch(`/api/suggest?q=${encodeURIComponent(q)}`)
        .then((r) => r.json())
        .then((d: { suggestions: string[] }) => setSuggestions(d.suggestions))
        .catch(() => setSuggestions([]));
    }, 250);
    return () => clearTimeout(t);
  }, [query]);

  async function run(q: string, random = false, genre = '') {
    setSearching(true);
    setMsg('');
    try {
      const params = new URLSearchParams({ q });
      if (random) params.set('random', '1');
      if (local) params.set('local', '1');
      if (local && genre) params.set('genre', genre);
      const r = await fetch(`/api/search?${params}`);
      if (!r.ok) throw new Error();
      setResults(((await r.json()) as { results: Result[] }).results);
    } catch {
      setMsg('No se pudo buscar. Probá pegando el link.');
    }
    setSearching(false);
  }

  function search(e: FormEvent) {
    e.preventDefault();
    if (query.trim()) void run(karaoke && !local ? `${query} karaoke` : query);
  }

  /** Búsqueda aleatoria: género + una década al azar, resultados en orden aleatorio. */
  function randomSearch() {
    setQuery('');
    if (local) void run('', true, localGenre);
    else void run(`${genre} karaoke ${pick(DECADES)}`.trim(), true);
  }

  async function add(input: string, videoId?: string, clear?: () => void) {
    if (!who) return setMsg('Anotá quién canta');
    setBusy(true);
    const r = await emit('song:add', { input, singer: who });
    setBusy(false);
    if (r.ok) {
      clear?.();
      if (videoId) setAddedIds((prev) => [...new Set([...prev, videoId])]);
      setSinger(''); // el siguiente tema sugiere a quien le toca
      setMsg('✓ Agregada a la cola');
    } else setMsg(r.error ?? 'No se pudo agregar');
  }

  return (
    <div className="flex flex-col gap-4">
      <SingerSelect self={self} singers={singers} turns={turns} value={singer} onChange={setSinger} mine={mine} onMine={setMine} />

      <form onSubmit={search} className="flex flex-col gap-2">
        <div className="flex gap-2">
          <input className={field} type="search" placeholder="Buscar canción o artista" list="suggestions" autoComplete="off" value={query} onChange={(e) => setQuery(e.target.value)} />
          <button className={button} disabled={searching || !query.trim()}>
            {searching ? '…' : '🔍'}
          </button>
        </div>
        <datalist id="suggestions">
          {suggestions.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
        <label className="flex items-center gap-2 text-sm text-violet-200/70">
          <input type="checkbox" checked={local} onChange={(e) => setLocal(e.target.checked)} /> Solo en la lista local
        </label>
        {!local && (
          <label className="flex items-center gap-2 text-sm text-violet-200/70">
            <input type="checkbox" checked={karaoke} onChange={(e) => setKaraoke(e.target.checked)} /> Agregar «karaoke» a la búsqueda
          </label>
        )}
      </form>

      <div className="flex gap-2">
        {local ? (
          <select className={`${field} py-2`} value={localGenre} onChange={(e) => setLocalGenre(e.target.value)} aria-label="Género">
            {LOCAL_GENRES.map(([label, value]) => (
              <option key={label} value={value} className="text-black">
                {label}
              </option>
            ))}
          </select>
        ) : (
          <select className={`${field} py-2`} value={genre} onChange={(e) => setGenre(e.target.value)} aria-label="Género">
            {GENRES.map((g) => (
              <option key={g} className="text-black">
                {g}
              </option>
            ))}
          </select>
        )}
        <button type="button" className={`${button} whitespace-nowrap py-2`} onClick={randomSearch} disabled={searching}>
          🎲 Aleatorio
        </button>
      </div>

      {msg && <p className={msg.startsWith('✓') ? 'text-emerald-300' : 'text-rose-300'}>{msg}</p>}

      {results && (
        <ul className="flex flex-col gap-2">
          {results.length === 0 && <li className="text-violet-200/60">Sin resultados.</li>}
          {results.map((r) => (
            <li key={r.videoId} className="rounded-xl bg-white/5 p-2">
              <div className="flex gap-3">
                <button className="relative h-16 w-28 flex-none" onClick={() => setPreview(preview === r.videoId ? null : r.videoId)} aria-label={`Escuchar un fragmento de ${r.title}`}>
                  <img src={r.thumbnail} alt="" className="h-full w-full rounded-lg object-cover" />
                  <span className="absolute inset-0 flex items-center justify-center rounded-lg bg-black/40 text-2xl">{preview === r.videoId ? '⏹' : '▶'}</span>
                </button>
                <div className="min-w-0 flex-1">
                  <div className="line-clamp-2 text-sm font-semibold">{r.title}</div>
                  <div className="truncate text-xs text-violet-200/60">
                    {r.channel} · {r.duration} · {formatViews(r.views)} vistas
                  </div>
                </div>
                <button className="self-center rounded-lg bg-violet-600 px-3 py-2 font-bold disabled:opacity-50" disabled={busy} onClick={() => add(r.videoId, r.videoId)} aria-label={`Agregar ${r.title}`}>
                  {added.has(r.videoId) ? '✓' : '+'}
                </button>
              </div>
              {preview === r.videoId && (
                <PreviewPlayer videoId={r.videoId} start={previewStart(r.seconds)} end={previewStart(r.seconds) + PREVIEW_SECONDS} onDone={() => setPreview(null)} />
              )}
            </li>
          ))}
        </ul>
      )}

      <form
        className="flex flex-col gap-2 border-t border-violet-500/20 pt-4"
        onSubmit={(e) => {
          e.preventDefault();
          void add(link, undefined, () => setLink(''));
        }}
      >
        <label className="text-sm text-violet-200/70">O pegá un link de YouTube (o el id)</label>
        <input className={field} placeholder="https://youtu.be/…" inputMode="url" autoCapitalize="off" autoCorrect="off" value={link} onChange={(e) => setLink(e.target.value)} />
        <button className={button} disabled={busy || !link.trim()}>
          + Agregar
        </button>
      </form>
    </div>
  );
}

function QueueTab({ state, self, clientId, isTv, emit }: { state: ReturnType<typeof useRoom>['state']; self: string | null; clientId: string; isTv: boolean; emit: Emit }) {
  const [msg, setMsg] = useState('');
  const [confirming, setConfirming] = useState<number | null>(null); // se quita con un segundo toque
  const [taking, setTaking] = useState<number | null>(null); // lo mismo para quedarse con el tema de otro
  if (!state) return <p className="text-violet-200/60">Cargando…</p>;
  if (!state.current) return <p className="text-violet-200/60">No hay canciones. ¡Agregá la primera!</p>;

  const people = singerOptions(self, state.singers);
  /** Opciones de un tema: los anotados, uno mismo y quien ya lo tiene (puede ser un dúo o no estar anotado). */
  const optionsFor = (s: Song) => (people.includes(s.singer) ? people : [s.singer, ...people]);

  const row = (s: Song, label: string, now = false) => (
    <li key={s.id} className={`rounded-xl p-3 ${now ? 'border border-violet-400/60 bg-violet-600/20' : 'bg-white/5'}`}>
      <div className="text-xs uppercase tracking-widest text-violet-300/70">{label}</div>
      <div className="font-semibold">{songLabel(s)}</div>
      <div className="text-sm text-violet-200/70">
        Canta {s.singer} · pidió {s.addedBy}
      </div>
      {now && s.addedById === clientId && (
        <button
          className="mt-2 rounded-lg bg-white/10 px-3 py-1.5 text-sm font-semibold hover:bg-violet-600"
          onClick={async () => setMsg((await emit('song:skip')).error ?? '')}
        >
          ⏭ Saltar
        </button>
      )}
      {!now && (isTv || s.addedById === clientId) && optionsFor(s).length > 1 && (
        <label className="mt-2 flex items-center gap-2 text-sm text-violet-200/70">
          Canta
          <select
            className={`${field} py-1.5`}
            value={s.singer}
            aria-label={`Quién canta ${songLabel(s)}`}
            onChange={async (e) => setMsg((await emit('song:assign', { songId: s.id, singer: e.target.value })).error ?? '')}
          >
            {optionsFor(s).map((o) => (
              <option key={o} value={o} className="text-black">
                {o}
                {o === self ? ' (yo)' : ''}
              </option>
            ))}
          </select>
        </label>
      )}
      {!now && !isTv && self && s.addedById !== clientId && s.singer.toLowerCase() !== self.toLowerCase() && (
        <button
          className={`mt-2 rounded-lg px-3 py-1.5 text-sm font-semibold ${taking === s.id ? 'bg-violet-600' : 'bg-white/10 hover:bg-violet-600'}`}
          aria-label={`Cantar yo ${songLabel(s)}`}
          onBlur={() => setTaking(null)}
          onClick={async () => {
            if (taking !== s.id) return setTaking(s.id);
            setTaking(null);
            setMsg((await emit('song:assign', { songId: s.id, singer: self })).error ?? '');
          }}
        >
          {taking === s.id ? '¿La cantás vos? Tocá de nuevo' : '🎤 Cantarla yo'}
        </button>
      )}
      {!now && (isTv || s.addedById === clientId) && (
        <button
          className={`mt-2 rounded-lg px-3 py-1.5 text-sm font-semibold ${confirming === s.id ? 'bg-rose-600' : 'bg-white/10 hover:bg-rose-600'}`}
          aria-label={`Quitar ${songLabel(s)} de la cola`}
          onBlur={() => setConfirming(null)}
          onClick={async () => {
            if (confirming !== s.id) return setConfirming(s.id);
            setConfirming(null);
            setMsg((await emit('song:remove', { songId: s.id })).error ?? '');
          }}
        >
          {confirming === s.id ? '¿Quitar? Tocá de nuevo' : '🗑 Quitar'}
        </button>
      )}
    </li>
  );

  return (
    <>
      <ul className="flex flex-col gap-2">
        {row(state.current, '▶ Sonando', true)}
        {state.queue.map((s, i) => row(s, `#${i + 1}`))}
      </ul>
      {msg && <p className="mt-2 text-rose-300">{msg}</p>}
    </>
  );
}

function SingersTab({ singers, emit }: { singers: string[]; emit: Emit }) {
  const [value, setValue] = useState('');
  const [msg, setMsg] = useState('');

  async function add(e: FormEvent) {
    e.preventDefault();
    const r = await emit('singer:add', { name: value });
    if (r.ok) {
      setValue('');
      setMsg('');
    } else setMsg(r.error ?? '');
  }

  async function draw() {
    const r = await emit('singers:draw');
    setMsg(r.ok ? 'Sorteo hecho: la cola quedó por turnos.' : (r.error ?? ''));
  }

  return (
    <div className="flex flex-col gap-4">
      <form onSubmit={add} className="flex gap-2">
        <input className={field} placeholder="Nombre del cantante" maxLength={30} value={value} onChange={(e) => setValue(e.target.value)} />
        <button className={button} disabled={!value.trim()}>
          +
        </button>
      </form>

      {singers.length === 0 ? (
        <p className="text-violet-200/60">Anotá a los cantantes y sortealos para armar los turnos.</p>
      ) : (
        <ol className="flex flex-col gap-2">
          {singers.map((s, i) => (
            <li key={s} className="flex items-center justify-between rounded-xl bg-white/5 px-4 py-3">
              <span>
                <span className="mr-2 text-violet-300/70">{i + 1}.</span>
                {s}
              </span>
              <button className="px-2 text-violet-200/60 hover:text-rose-300" aria-label={`Quitar ${s}`} onClick={() => emit('singer:remove', { name: s })}>
                ✕
              </button>
            </li>
          ))}
        </ol>
      )}

      <button className={button} onClick={draw} disabled={singers.length === 0}>
        🎲 Sortear
      </button>
      {msg && <p className="text-violet-200/80">{msg}</p>}
    </div>
  );
}
