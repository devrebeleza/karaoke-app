import { describe, expect, it } from 'vitest';
import { detectLocalIp } from './net';

const v4 = (address: string, internal = false) => ({ address, family: 'IPv4' as const, internal }) as never;

describe('detectLocalIp', () => {
  it('prefiere la Wi-Fi/Ethernet real a los adaptadores virtuales', () => {
    const ip = detectLocalIp({
      'vEthernet (WSL)': [v4('172.20.0.1')],
      'Wi-Fi': [v4('192.168.1.40')],
      Loopback: [v4('127.0.0.1', true)],
    });
    expect(ip).toBe('192.168.1.40');
  });

  it('cae a localhost si no hay red', () => {
    expect(detectLocalIp({ lo: [v4('127.0.0.1', true)] })).toBe('localhost');
  });
});
