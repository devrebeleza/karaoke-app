/** Deja pasar como máximo un evento por `minIntervalMs` para cada clave (por ejemplo, un socket). */
export class RateLimiter {
  private last = new Map<string, number>();

  constructor(
    private minIntervalMs: number,
    private now: () => number = Date.now,
  ) {}

  allow(key: string): boolean {
    const t = this.now();
    const prev = this.last.get(key);
    if (prev !== undefined && t - prev < this.minIntervalMs) return false;
    this.last.set(key, t);
    return true;
  }

  forget(key: string): void {
    this.last.delete(key);
  }
}
