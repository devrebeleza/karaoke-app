import { useEffect, useState } from 'react';

/** IP local de la PC, detectada en el servidor. */
export function useLocalIp(): string | null {
  const [ip, setIp] = useState<string | null>(null);
  useEffect(() => {
    fetch('/api/info')
      .then((r) => r.json())
      .then((d: { ip: string }) => setIp(d.ip))
      .catch(() => setIp(location.hostname));
  }, []);
  return ip;
}
