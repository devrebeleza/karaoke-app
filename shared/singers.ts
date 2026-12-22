/** Quiénes pueden cantar: uno mismo (si tiene nombre propio) y los cantantes anotados en la sala. */
export function singerOptions(self: string | null, singers: string[]): string[] {
  return [...(self ? [self] : []), ...singers.filter((s) => s.toLowerCase() !== self?.toLowerCase())];
}

/**
 * Cantante sugerido, en el celular y en la TV: de los anotados, primero quien todavía no tuvo turno (en
 * orden de lista) y después quien hace más que no suma un tema. Cuenta también los temas ya cantados.
 * Uno mismo solo se sugiere si lo pidió (`mine`) o si no hay nadie anotado.
 */
export function defaultSinger(singers: string[], self: string | null, turns: string[], mine = false): string {
  if (self && (mine || singers.length === 0)) return self;
  if (singers.length === 0) return '';
  const last = (name: string) => turns.findIndex((t) => t.toLowerCase() === name.toLowerCase());
  const next = singers.reduce((best, s) => (last(s) < last(best) ? s : best), singers[0]);
  // Si soy yo y estoy anotado con otras mayúsculas, se usa mi nombre tal como figura en las opciones.
  return self && next.toLowerCase() === self.toLowerCase() ? self : next;
}

/** El valor elegido si sigue siendo válido; si no, `fallback`. Sin opciones, el nombre escrito a mano. */
export function resolveSinger(options: string[], value: string, fallback: string): string {
  if (options.length === 0) return value.trim();
  return options.includes(value) ? value : fallback;
}
