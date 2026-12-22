import { defaultSinger, resolveSinger, singerOptions } from '../../shared/singers';
import { field } from './ui';

/**
 * Selector de «Canta». Desde la TV no hay nombre propio: se elige entre los cantantes anotados, o se escribe
 * uno si todavía no hay ninguno. Con un solo candidato propio (el celular sin cantantes anotados) no se muestra.
 */
export default function SingerSelect({ self, singers, turns, value, onChange, mine, onMine }: { self: string | null; singers: string[]; turns: string[]; value: string; onChange(v: string): void; mine: boolean; onMine(v: boolean): void }) {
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
  const who = resolveSinger(options, value, defaultSinger(singers, self, turns, mine));
  return (
    <div className="flex flex-col gap-2">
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
      {self && (
        <label className="flex items-center gap-2 text-sm text-violet-200/70">
          <input
            type="checkbox"
            checked={mine}
            onChange={(e) => {
              onMine(e.target.checked);
              onChange('');
            }}
          />
          Asignarme las canciones a mí
        </label>
      )}
    </div>
  );
}
