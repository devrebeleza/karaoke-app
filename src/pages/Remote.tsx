import { useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import ReactionBar from '../components/ReactionBar';
import RoomPanel from '../components/RoomPanel';
import { button, field } from '../components/ui';
import { getClientId, getName, setName } from '../lib/identity';
import { useRoom } from '../lib/useRoom';

export default function Remote() {
  const { code = '' } = useParams();
  const [name, setNameState] = useState(getName());
  if (!name) {
    return (
      <NamePrompt
        onSave={(n) => {
          setName(n);
          setNameState(n);
        }}
      />
    );
  }
  return <RemoteRoom code={code} name={name} />;
}

function NamePrompt({ onSave }: { onSave(name: string): void }) {
  const [value, setValue] = useState('');
  return (
    <form
      className="mx-auto flex min-h-full max-w-md flex-col justify-center gap-4 px-6"
      onSubmit={(e) => {
        e.preventDefault();
        if (value.trim()) onSave(value);
      }}
    >
      <h1 className="text-3xl font-extrabold text-violet-300">¿Cómo te llamás?</h1>
      <input className={field} autoFocus maxLength={30} placeholder="Tu nombre" value={value} onChange={(e) => setValue(e.target.value)} />
      <button className={button}>Entrar</button>
    </form>
  );
}

function RemoteRoom({ code, name }: { code: string; name: string }) {
  const { state, status, error, emit, fire } = useRoom(code, 'remote', name);
  const clientId = getClientId();
  const [seenNotice, setSeenNotice] = useState<number | null>(null);

  if (status === 'error') {
    return (
      <main className="mx-auto flex min-h-full max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
        <p className="text-xl text-rose-300">{error}</p>
        <Link to="/" className={button}>
          Volver al inicio
        </Link>
      </main>
    );
  }

  return (
    <div className="mx-auto flex h-full max-w-md flex-col">
      <header className="flex items-center justify-between px-4 pb-2 pt-4">
        <div>
          <div className="text-xs uppercase tracking-widest text-violet-300/70">Sala</div>
          <div className="font-mono text-2xl font-bold tracking-widest text-violet-200">{code}</div>
        </div>
        <div className="text-right text-sm text-violet-200/70">
          <div>👤 {name}</div>
          <div>{status === 'online' ? `👥 ${state?.connected ?? 0}` : 'Conectando…'}</div>
        </div>
      </header>

      {/* Temas que se cayeron después de agregados (la TV también lo muestra). */}
      {state?.notice && state.notice.id !== seenNotice && (
        <button className="mx-4 mb-2 rounded-xl bg-amber-500/95 px-4 py-2 text-left text-sm font-semibold text-black" onClick={() => setSeenNotice(state.notice!.id)}>
          {state.notice.text} ✕
        </button>
      )}

      <div className="min-h-0 flex-1">
        <RoomPanel state={state} self={name} clientId={clientId} emit={emit} />
      </div>
      <ReactionBar disabled={status !== 'online'} onSend={(emoji) => fire('reaction', { emoji })} />
    </div>
  );
}
