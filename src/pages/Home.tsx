import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { getName, setName } from '../lib/identity';

const input =
  'w-full rounded-xl border border-violet-500/30 bg-white/5 px-4 py-3 text-lg outline-none placeholder:text-violet-200/40 focus:border-violet-400';
const primary =
  'w-full rounded-xl bg-violet-600 px-4 py-3 text-lg font-semibold transition hover:bg-violet-500 active:scale-[.98] disabled:opacity-50';

export default function Home() {
  const navigate = useNavigate();
  const [code, setCode] = useState('');
  const [name, setNameInput] = useState(getName());
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function create() {
    setBusy(true);
    setError('');
    try {
      const r = await fetch('/api/rooms', { method: 'POST' });
      const { code } = (await r.json()) as { code: string };
      navigate(`/tv/${code}`);
    } catch {
      setError('No se pudo crear la sala. ¿Está corriendo el servidor?');
      setBusy(false);
    }
  }

  async function join(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (!/^\d{4}$/.test(code)) return setError('El código tiene 4 dígitos');
    if (!name.trim()) return setError('Escribí tu nombre');
    setBusy(true);
    try {
      const r = await fetch(`/api/rooms/${code}`);
      const { exists } = (await r.json()) as { exists: boolean };
      if (!exists) {
        setBusy(false);
        return setError('No existe esa sala');
      }
      setName(name);
      navigate(`/remote/${code}`);
    } catch {
      setBusy(false);
      setError('No se pudo conectar con el servidor');
    }
  }

  return (
    <main className="mx-auto flex min-h-full max-w-md flex-col justify-center gap-8 px-6 py-10">
      <header className="text-center">
        <div className="text-6xl">🎤</div>
        <h1 className="mt-2 text-4xl font-extrabold tracking-tight text-violet-300">Karaoke</h1>
        <p className="mt-1 text-violet-200/60">La TV muestra, el celular elige.</p>
      </header>

      <section className="flex flex-col gap-3 rounded-2xl border border-violet-500/20 bg-white/[.03] p-5">
        <h2 className="font-semibold text-violet-200">En la TV</h2>
        <button className={primary} onClick={create} disabled={busy}>
          Crear sala
        </button>
      </section>

      <form onSubmit={join} className="flex flex-col gap-3 rounded-2xl border border-violet-500/20 bg-white/[.03] p-5">
        <h2 className="font-semibold text-violet-200">En el celular</h2>
        <input
          className={`${input} text-center text-2xl tracking-[.4em]`}
          inputMode="numeric"
          maxLength={4}
          placeholder="Código"
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
        />
        <input className={input} placeholder="Tu nombre" maxLength={30} value={name} onChange={(e) => setNameInput(e.target.value)} />
        <button className={primary} disabled={busy}>
          Unirse
        </button>
      </form>

      {error && <p className="text-center text-rose-300">{error}</p>}
    </main>
  );
}
