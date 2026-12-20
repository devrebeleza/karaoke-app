import { field } from './ui';

/** Quiénes pueden cantar: uno mismo (si tiene nombre propio) y los cantantes anotados en la sala. */
export function singerOptions(self: string | null, singers: string[]): string[] {
  return [...(self ? [self] : []), ...singers.filter((s) => s.toLowerCase() !== self?.toLowerCase())];
}

/** Sin opciones, `value` es el nombre escrito a mano; con opciones, la elegida (o la primera). */
export function resolveSinger(options: string[], value: string): string {
  if (options.length === 0) return value.trim();
  return options.includes(value) ? value : options[0];
}

/**
 * Selector de «Canta». Desde la TV no hay nombre propio: se elige entre los cantantes anotados, o se escribe
 * uno si todavía no hay ninguno. Con un solo candidato propio (el celular sin cantantes anotados) no se muestra.
 */
export default function SingerSelect({ self, singers, value, onChange }: { self: string | null; singers: string[]; value: string; onChange(v: string): void }) {
  const options = singerOptions(self, singers);
  if (options.length === 0) {
    return (
      <div className="flex items-center gap-2">
        <label className="text-sm text-violet-200/70">Canta</label>
        <input className={`${field} py-2`} placeholder="¿Quién canta?" maxLength={30} value={value} onChange={(e) => onChange(e.target.value)} />
      </div>
    );
  }
  if (options.length === 1 && self) return null;
  const who = resolveSinger(options, value);
  return (
    <div className="flex items-center gap-2">
      <label className="text-sm text-violet-200/70">Canta</label>
      <select className={`${field} py-2`} value={who} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => (
          <option key={o} value={o} className="text-black">
            {o}
            {o === self ? ' (yo)' : ''}
          </option>
        ))}
      </select>
    </div>
  );
}
