const PRIVATE_HOST = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|\[?::1\]?$)/;

/** ¿Estamos en la red local (desarrollo) y no en un dominio público? */
export const isLocalHost = (hostname: string): boolean => PRIVATE_HOST.test(hostname) || hostname.endsWith('.local');

/**
 * Link que va en el QR. En red local usa la IP de la PC que detecta el servidor (el celular no
 * entiende «localhost»); en un dominio público usa el mismo origen desde el que se abrió la TV.
 */
export function remoteUrl(code: string, loc: { protocol: string; hostname: string; port: string; origin: string }, localIp: string | null): string {
  if (!isLocalHost(loc.hostname)) return `${loc.origin}/remote/${code}`;
  return `${loc.protocol}//${localIp ?? loc.hostname}:${loc.port || 80}/remote/${code}`;
}
