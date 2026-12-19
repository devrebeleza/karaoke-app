import { describe, expect, it } from 'vitest';
import { isLocalHost, remoteUrl } from './remoteUrl';

const loc = (hostname: string, port = '', protocol = 'http:') => ({
  protocol,
  hostname,
  port,
  origin: `${protocol}//${hostname}${port ? `:${port}` : ''}`,
});

describe('remoteUrl', () => {
  it('en desarrollo usa la IP local detectada y el puerto de la página', () => {
    expect(remoteUrl('1234', loc('localhost', '5174'), '192.168.0.144')).toBe('http://192.168.0.144:5174/remote/1234');
  });

  it('en un dominio público usa el mismo origen (https, sin puerto)', () => {
    expect(remoteUrl('1234', loc('karaoke-app.onrender.com', '', 'https:'), '10.0.0.5')).toBe('https://karaoke-app.onrender.com/remote/1234');
  });

  it('sin IP detectada cae al hostname', () => {
    expect(remoteUrl('1234', loc('localhost', '3001'), null)).toBe('http://localhost:3001/remote/1234');
  });

  it.each(['localhost', '127.0.0.1', '192.168.1.5', '10.1.2.3', '172.20.0.1', 'pc.local'])('%s es local', (h) => {
    expect(isLocalHost(h)).toBe(true);
  });
  it.each(['karaoke-app.onrender.com', '8.8.8.8', '172.32.0.1'])('%s no es local', (h) => {
    expect(isLocalHost(h)).toBe(false);
  });
});
