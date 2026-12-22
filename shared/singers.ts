/** Quiénes pueden cantar: uno mismo (si tiene nombre propio) y los cantantes anotados en la sala. */
export function singerOptions(self: string | null, singers: string[]): string[] {
  return [...(self ? [self] : []), ...singers.filter((s) => s.toLowerCase() !== self?.toLowerCase())];
}

/**
 * Cantante sugerido. Con nombre propio (celular), uno mismo. Sin nombre (la TV), primero quien todavía
 * no tuvo turno (en orden de lista) y después quien hace más que no suma un tema. Recuerda también los
 * temas ya cantados, así los turnos siguen rotando aunque la cola se vacíe.
 */
export function defaultSinger(options: string[], self: string | null, turns: string[]): string {
  if (self) return self;
  if (options.length === 0) return '';
  const last = (name: string) => turns.findIndex((t) => t.toLowerCase() === name.toLowerCase());
  return options.reduce((best, o) => (last(o) < last(best) ? o : best), options[0]);
}

/** El valor elegido si sigue siendo válido; si no, `fallback`. Sin opciones, el nombre escrito a mano. */
export function resolveSinger(options: string[], value: string, fallback: string): string {
  if (options.length === 0) return value.trim();
  return options.includes(value) ? value : fallback;
}
