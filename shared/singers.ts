/** Quiénes pueden cantar: uno mismo (si tiene nombre propio) y los cantantes anotados en la sala. */
export function singerOptions(self: string | null, singers: string[]): string[] {
  return [...(self ? [self] : []), ...singers.filter((s) => s.toLowerCase() !== self?.toLowerCase())];
}

/**
 * Cantante sugerido. Con nombre propio (celular), uno mismo. Sin nombre (la TV), el anotado con menos temas
 * pendientes (suena o está en cola); a igualdad, el primero de la lista. Así los turnos rotan solos.
 */
export function defaultSinger(options: string[], self: string | null, pending: string[]): string {
  if (self) return self;
  if (options.length === 0) return '';
  const count = (name: string) => pending.filter((p) => p.toLowerCase() === name.toLowerCase()).length;
  return options.reduce((best, o) => (count(o) < count(best) ? o : best), options[0]);
}

/** El valor elegido si sigue siendo válido; si no, `fallback`. Sin opciones, el nombre escrito a mano. */
export function resolveSinger(options: string[], value: string, fallback: string): string {
  if (options.length === 0) return value.trim();
  return options.includes(value) ? value : fallback;
}
