const ID_RE = /^[A-Za-z0-9_-]{11}$/;

/** Devuelve el id de 11 caracteres de un link de YouTube (o el id pelado), o null. */
export function parseYouTubeId(input: string): string | null {
  const text = input.trim();
  if (ID_RE.test(text)) return text;

  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    return null;
  }

  const host = url.hostname.replace(/^(www\.|m\.|music\.)/, '').toLowerCase();
  let candidate: string | null = null;

  if (host === 'youtu.be') {
    candidate = url.pathname.split('/')[1] ?? null;
  } else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    const [, kind, id] = url.pathname.split('/');
    if (kind === 'watch') candidate = url.searchParams.get('v');
    else if (['shorts', 'embed', 'live', 'v'].includes(kind)) candidate = id ?? null;
  }

  return candidate && ID_RE.test(candidate) ? candidate : null;
}

/** Respuesta de la TV al probar un video: `error` es el código de YouTube, o null si se puede reproducir. */
export interface ProbeResult {
  error: number | null;
}

/**
 * Errores que son propios del video (id inválido, borrado o privado, inserción o país bloqueados).
 * El resto (p. ej. 5, del reproductor) puede ser pasajero: no alcanza para rechazar un tema.
 */
export const isUnplayableError = (code: number): boolean => [2, 100, 101, 150].includes(code);
