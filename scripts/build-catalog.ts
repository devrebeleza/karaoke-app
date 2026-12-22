/**
 * Arma data/catalog.json: para cada tema de scripts/songs.ts busca en YouTube la versión karaoke
 * más vista y verifica con oEmbed que se pueda insertar. Uso: npm run catalog
 * Es scraping (youtube-sr): puede romperse. Los temas sin resultado válido se listan al final.
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { searchVideos, type SearchResult } from '../server/search';
import { SONGS } from './songs';

const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const BAD = /\b(tutorial|cover|live|en vivo|reaction|lesson|piano|guitar|bateria|instrumental only|sin letra)\b/i;

/** Un resultado sirve si dice "karaoke", dura entre 1:30 y 7:30 y menciona el tema. */
export function pick(results: SearchResult[], title: string): SearchResult | undefined {
  const words = norm(title).split(/[^a-z0-9]+/).filter((w) => w.length > 2);
  return results
    .filter((r) => {
      const t = norm(r.title);
      const hits = words.filter((w) => t.includes(w)).length;
      return /karaoke/.test(t) && !BAD.test(t) && r.seconds >= 90 && r.seconds <= 450 && hits >= Math.ceil(words.length / 2);
    })
    .sort((a, b) => b.views - a.views)[0];
}

async function embeddable(id: string): Promise<boolean> {
  try {
    const res = await fetch(`https://www.youtube.com/oembed?format=json&url=https://www.youtube.com/watch?v=${id}`, { signal: AbortSignal.timeout(8000) });
    return res.ok;
  } catch {
    return false;
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Reintenta con espera creciente: YouTube corta las ráfagas de consultas. */
async function searchRetry(q: string): Promise<SearchResult[]> {
  for (let i = 0; ; i++) {
    try {
      return await searchVideos(q, 10);
    } catch (e) {
      if (i >= 4) throw e;
      await sleep(3000 * (i + 1));
    }
  }
}

/** Coincidencias que el filtro dejó pasar pero son otro tema/artista (revisado a mano). */
const REJECT = new Set([
  'Charly García|Say No More',
  'Vox Dei|Jugo de tomate',
  'Pappo|Sweet home Buenos Aires',
  'Airbag|Tu Sonrisa',
  'Damas Gratis|Corazón de cristal',
  'Abel Pintos|Aventurero',
  "Soledad Pastorutti|Pa' mi Argentina",
  'Soledad Pastorutti|Sapo Cancionero',
]);

/** Videos que oEmbed acepta pero el reproductor rechaza (error 150). */
const BAD_IDS = new Set(['WWJmz0LTifE']);

const seen = new Set<string>();
const catalog: object[] = [];
const missing: string[] = [];

for (const [artist, title, genre] of SONGS) {
  const key = norm(`${artist}|${title}`);
  if (seen.has(key) || REJECT.has(`${artist}|${title}`)) continue;
  seen.add(key);
  try {
    const results = (await searchRetry(`${artist} ${title} karaoke`)).filter((r) => !BAD_IDS.has(r.videoId));
    await sleep(700);
    const ok: SearchResult[] = [];
    let rest = results;
    // Si el mejor no se puede insertar, prueba el siguiente.
    for (let i = 0; i < 3; i++) {
      const best = pick(rest, title);
      if (!best) break;
      if (await embeddable(best.videoId)) { ok.push(best); break; }
      rest = rest.filter((r) => r.videoId !== best.videoId);
    }
    const best = ok[0];
    if (!best) { missing.push(`${artist} - ${title}`); console.log('✗', artist, '-', title); continue; }
    catalog.push({ artist, title, genre, videoId: best.videoId, url: `https://www.youtube.com/watch?v=${best.videoId}`, videoTitle: best.title, channel: best.channel, seconds: best.seconds, views: best.views });
    console.log('✓', artist, '-', title, '→', best.videoId, best.title);
  } catch (e) {
    missing.push(`${artist} - ${title}`);
    console.log('!', artist, '-', title, (e as Error).message);
  }
}

mkdirSync('data', { recursive: true });
writeFileSync('data/catalog.json', JSON.stringify({ generatedAt: new Date().toISOString(), count: catalog.length, songs: catalog }, null, 2) + '\n');
console.log(`\n${catalog.length} temas guardados, ${missing.length} sin resultado:\n${missing.join('\n')}`);
