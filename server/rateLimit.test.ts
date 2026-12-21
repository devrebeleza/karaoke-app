import { describe, expect, it } from 'vitest';
import { RateLimiter } from './rateLimit';

describe('RateLimiter', () => {
  it('bloquea lo que llega antes del intervalo y lo deja pasar después', () => {
    let t = 1000;
    const limiter = new RateLimiter(150, () => t);
    expect(limiter.allow('a')).toBe(true);
    t = 1100;
    expect(limiter.allow('a')).toBe(false);
    t = 1150;
    expect(limiter.allow('a')).toBe(true);
  });

  it('cada clave tiene su propio turno', () => {
    const limiter = new RateLimiter(150, () => 1000);
    expect(limiter.allow('a')).toBe(true);
    expect(limiter.allow('b')).toBe(true);
  });

  it('forget libera la clave', () => {
    const limiter = new RateLimiter(150, () => 1000);
    limiter.allow('a');
    limiter.forget('a');
    expect(limiter.allow('a')).toBe(true);
  });
});
