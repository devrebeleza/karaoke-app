/** Caché en memoria con vencimiento y tope de entradas (se descartan las más viejas). */
export class TtlCache<V> {
  private items = new Map<string, { value: V; expires: number }>();

  constructor(
    private ttlMs: number,
    private maxEntries = 500,
    private now: () => number = Date.now,
  ) {}

  get(key: string): V | undefined {
    const hit = this.items.get(key);
    if (!hit) return undefined;
    if (hit.expires <= this.now()) {
      this.items.delete(key);
      return undefined;
    }
    return hit.value;
  }

  set(key: string, value: V): void {
    this.items.delete(key); // reinsertar para que quede como la más nueva
    this.items.set(key, { value, expires: this.now() + this.ttlMs });
    while (this.items.size > this.maxEntries) {
      this.items.delete(this.items.keys().next().value as string);
    }
  }

  /** Devuelve lo cacheado o ejecuta `load` y guarda el resultado. Los errores no se cachean. */
  async remember(key: string, load: () => Promise<V>): Promise<V> {
    const cached = this.get(key);
    if (cached !== undefined) return cached;
    const value = await load();
    this.set(key, value);
    return value;
  }

  get size(): number {
    return this.items.size;
  }
}

/** «Queen  Karaoke» y «queen karaoke» son la misma búsqueda. */
export const normalizeQuery = (q: string): string => q.trim().toLowerCase().replace(/\s+/g, ' ');
