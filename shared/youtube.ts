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
