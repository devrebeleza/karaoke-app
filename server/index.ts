import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Server, type Socket } from 'socket.io';
import { isReaction } from '../shared/reactions';
import { parseYouTubeId } from '../shared/youtube';
import { detectLocalIp } from './net';
import { loadCatalog, searchCatalog } from './catalog';
import { catalogById, catalogLabel } from '../shared/catalog';
import { resolveCatalogVideo } from './catalogVideo';
import { searchVideos, suggest } from './search';
import { RateLimiter } from './rateLimit';
import { checkVideo, RoomStore } from './store';
import { checkWithTv } from './tvCheck';

const PORT = Number(process.env.PORT) || 3001;
const HOST = '0.0.0.0';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const app = express();
const server = http.createServer(app);
const io = new Server(server);
const store = new RoomStore(
  (code, state) => io.to(code).emit('state', state),
  (code) => connectedIn(code),
  (videoId, code) => checkWithTv(checkVideo(videoId), tvIn(code), videoId),
);

function connectedIn(code: string): number {
  return io.sockets.adapter.rooms.get(code)?.size ?? 0;
}

/** La TV de la sala (la última que entró), si hay alguna conectada. */
function tvIn(code: string): Socket | undefined {
  return [...(io.sockets.adapter.rooms.get(code) ?? [])]
    .map((id) => io.sockets.sockets.get(id))
    .filter((s) => s?.data.role === 'tv')
    .at(-1);
}

const localIp = detectLocalIp();
const reactionLimiter = new RateLimiter(150);

app.get('/api/info', (_req, res) => res.json({ ip: localIp }));
app.post('/api/rooms', (_req, res) => res.json({ code: store.create() }));
app.get('/api/search', async (req, res) => {
  const q = String(req.query.q ?? '').trim().slice(0, 100);
  if (req.query.local === '1') {
    const genre = String(req.query.genre ?? '') || undefined;
    return res.json({ results: searchCatalog(loadCatalog(), { q, genre, random: req.query.random === '1' }) });
  }
  if (!q) return res.json({ results: [] });
  try {
    res.json({ results: await searchVideos(q, 20, req.query.random === '1') });
  } catch {
    res.status(502).json({ error: 'No se pudo buscar en YouTube' });
  }
});
/** Catálogo local: ?genre=rock&q=soda (ambos opcionales). */
app.get('/api/catalog', (req, res) => {
  const genre = String(req.query.genre ?? '') || undefined;
  const q = String(req.query.q ?? '').trim().slice(0, 100);
  const songs = loadCatalog();
  res.json({ genres: [...new Set(songs.map((s) => s.genre))], results: searchCatalog(songs, { q, genre, limit: 500 }) });
});
app.get('/api/suggest', async (req, res) => {
  const q = String(req.query.q ?? '').trim().slice(0, 100);
  if (!q) return res.json({ suggestions: [] });
  try {
    res.json({ suggestions: await suggest(q) });
  } catch {
    res.json({ suggestions: [] });
  }
});
app.get('/api/catalog/:id/video', async (req, res) => {
  const song = catalogById(req.params.id);
  if (!song) return res.status(404).json({ error: 'No existe esa canción' });
  try {
    const video = await resolveCatalogVideo(song);
    return video ? res.json(video) : res.status(404).json({ error: 'No se encontró un video con letra' });
  } catch {
    return res.status(502).json({ error: 'No se pudo buscar en YouTube' });
  }
});
app.get('/api/rooms/:code', (req, res) => res.json({ exists: store.has(req.params.code) }));

// Frontend compilado (npm run build && npm start). En desarrollo lo sirve Vite.
const dist = path.join(root, 'dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api') || req.path.startsWith('/socket.io')) return next();
    res.sendFile(path.join(dist, 'index.html'));
  });
}

interface Session {
  code: string;
  role: 'tv' | 'remote';
  clientId: string;
  name: string;
}
type Ack = (r: { ok: boolean; error?: string }) => void;
const noop: Ack = () => {};
const str = (v: unknown, max = 200) => (typeof v === 'string' ? v.slice(0, max) : '');

io.on('connection', (socket: Socket) => {
  let session: Session | null = null;

  const leave = () => {
    if (!session) return;
    const { code } = session;
    socket.leave(code);
    session = null;
    // El conteo cambia después de salir de la sala del socket.
    queueMicrotask(() => store.broadcast(code));
  };

  socket.on('join', (p: Record<string, unknown>, ack: Ack = noop) => {
    const code = str(p?.code, 4);
    const role = p?.role === 'tv' ? 'tv' : 'remote';
    if (!/^\d{4}$/.test(code)) return ack({ ok: false, error: 'Código inválido' });
    // La TV recrea la sala si el servidor se reinició; un celular solo entra a una existente.
    if (!store.has(code)) {
      if (role === 'remote') return ack({ ok: false, error: 'No existe esa sala' });
      store.create(code);
    }
    leave();
    session = { code, role, clientId: str(p?.clientId, 64) || socket.id, name: str(p?.name, 30).trim() };
    socket.data.role = role;
    socket.join(code);
    ack({ ok: true });
    store.broadcast(code);
  });

  socket.on('song:add', async (p: Record<string, unknown>, ack: Ack = noop) => {
    if (!session) return ack({ ok: false, error: 'No estás en una sala' });
    const { code, clientId, name } = session;
    let videoId: string | null;
    let title: string | undefined;
    if (typeof p?.catalogId === 'string') {
      const song = catalogById(p.catalogId);
      if (!song) return ack({ ok: false, error: 'No existe esa canción' });
      try {
        videoId = (await resolveCatalogVideo(song))?.videoId ?? null;
      } catch {
        return ack({ ok: false, error: 'No se pudo buscar en YouTube' });
      }
      if (!videoId) return ack({ ok: false, error: 'No se encontró un video con letra' });
      title = catalogLabel(song);
    } else {
      videoId = parseYouTubeId(str(p?.input));
      if (!videoId) return ack({ ok: false, error: 'No es un link de YouTube válido' });
    }
    const r = await store.addSong(
      code,
      { videoId, singer: str(p?.singer, 60) || name || 'TV', addedBy: name || 'TV', addedById: clientId },
      title,
    );
    ack(r.ok ? { ok: true } : r);
  });

  const actorOf = (s: Session) => (s.role === 'tv' ? ({ kind: 'tv' } as const) : ({ kind: 'remote', id: s.clientId, name: s.name } as const));

  socket.on('song:remove', (p: Record<string, unknown>, ack: Ack = noop) => {
    if (!session) return ack({ ok: false, error: 'No estás en una sala' });
    const r = store.removeSong(session.code, Number(p?.songId), actorOf(session));
    ack(r.ok ? { ok: true } : r);
  });

  socket.on('song:assign', (p: Record<string, unknown>, ack: Ack = noop) => {
    if (!session) return ack({ ok: false, error: 'No estás en una sala' });
    const r = store.assignSong(session.code, Number(p?.songId), str(p?.singer, 60), actorOf(session));
    ack(r.ok ? { ok: true } : r);
  });

  socket.on('song:skip', (_p: unknown, ack: Ack = noop) => {
    if (!session) return ack({ ok: false, error: 'No estás en una sala' });
    const r = store.skip(session.code, actorOf(session));
    ack(r.ok ? { ok: true } : r);
  });

  socket.on('song:ended', (p: Record<string, unknown>) => {
    if (session?.role === 'tv') store.ended(session.code, Number(p?.songId));
  });

  socket.on('song:error', (p: Record<string, unknown>) => {
    if (session?.role === 'tv') store.failed(session.code, Number(p?.songId), String(p?.code ?? '?').slice(0, 10));
  });

  socket.on('singer:add', (p: Record<string, unknown>, ack: Ack = noop) => {
    if (!session) return ack({ ok: false, error: 'No estás en una sala' });
    const r = store.addSinger(session.code, str(p?.name, 60));
    ack(r.ok ? { ok: true } : r);
  });

  socket.on('singer:remove', (p: Record<string, unknown>) => {
    if (session) store.removeSinger(session.code, str(p?.name, 60));
  });

  socket.on('singers:draw', (_p: unknown, ack: Ack = noop) => {
    if (!session) return ack({ ok: false, error: 'No estás en una sala' });
    const r = store.draw(session.code);
    ack(r.ok ? { ok: true } : r);
  });

  // Emoticones: no se guardan, se reenvían a toda la sala (la TV los dibuja). Máx. ~6 por segundo por celular.
  socket.on('reaction', (p: Record<string, unknown>) => {
    if (!session || !isReaction(p?.emoji) || !reactionLimiter.allow(socket.id)) return;
    io.to(session.code).emit('reaction', { emoji: p.emoji, name: session.name || 'TV' });
  });

  socket.on('disconnect', () => {
    reactionLimiter.forget(socket.id);
    leave();
  });
});

server.listen(PORT, HOST, () => {
  console.log(`Karaoke server en http://localhost:${PORT}  (red local: http://${localIp}:${PORT})`);
});
