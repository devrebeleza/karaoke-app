import type { Reaction } from '../../shared/reactions';

export interface Floating extends Reaction {
  id: number;
  /** Posición horizontal, en %. */
  left: number;
}

/** Capa sobre el video donde suben los emoticones; cada uno se quita cuando termina su animación (CSS). */
export default function FloatingReactions({ items, onDone }: { items: Floating[]; onDone(id: number): void }) {
  return (
    <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden" aria-hidden>
      {items.map((r) => (
        <div
          key={r.id}
          className="animate-float-up absolute bottom-24 flex flex-col items-center"
          style={{ left: `${r.left}%` }}
          onAnimationEnd={() => onDone(r.id)}
        >
          <span className="text-6xl drop-shadow-lg">{r.emoji}</span>
          <span className="mt-1 rounded-full bg-black/60 px-2 py-0.5 text-xs font-semibold text-violet-100">{r.name}</span>
        </div>
      ))}
    </div>
  );
}
