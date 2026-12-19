import os from 'node:os';

type Interfaces = ReturnType<typeof os.networkInterfaces>;

const VIRTUAL = /(vethernet|wsl|virtualbox|vmware|vbox|docker|hyper-v|loopback|tailscale|zerotier|bluetooth)/i;

function rank(address: string): number {
  if (address.startsWith('192.168.')) return 0;
  if (address.startsWith('10.')) return 1;
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(address)) return 2;
  return 3;
}

/** IP de la PC en la red local (la que usaría un celular en la misma Wi-Fi). */
export function detectLocalIp(interfaces: Interfaces = os.networkInterfaces()): string {
  const found: { address: string; virtual: boolean }[] = [];
  for (const [name, addrs] of Object.entries(interfaces)) {
    for (const a of addrs ?? []) {
      if (a.family === 'IPv4' && !a.internal && !a.address.startsWith('169.254.')) {
        found.push({ address: a.address, virtual: VIRTUAL.test(name) });
      }
    }
  }
  found.sort((x, y) => Number(x.virtual) - Number(y.virtual) || rank(x.address) - rank(y.address));
  return found[0]?.address ?? 'localhost';
}
