import { REACTIONS, type ReactionEmoji } from '../../shared/reactions';

/** Barra fija en el celular: cada toque manda un emoticón a la pantalla de la TV. */
export default function ReactionBar({ disabled, onSend }: { disabled: boolean; onSend(emoji: ReactionEmoji): void }) {
  return (
    <div className="flex shrink-0 justify-around border-t border-violet-500/20 bg-[#0b0614] px-2 py-2">
      {REACTIONS.map((emoji) => (
        <button
          key={emoji}
          disabled={disabled}
          onClick={() => onSend(emoji)}
          className="rounded-xl px-2 py-1 text-3xl transition active:scale-125 disabled:opacity-40"
          aria-label={`Enviar ${emoji} a la pantalla`}
        >
          {emoji}
        </button>
      ))}
    </div>
  );
}
