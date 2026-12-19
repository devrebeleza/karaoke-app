import { useEffect, useState } from 'react';

/** useState que sobrevive a que el navegador del celular descarte y recargue la página. */
export function useSessionState<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = sessionStorage.getItem(key);
      return raw ? (JSON.parse(raw) as T) : initial;
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try {
      sessionStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* sin espacio o modo privado: se sigue sin persistir */
    }
  }, [key, value]);
  return [value, setValue] as const;
}
