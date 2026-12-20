import type { useRoom } from '../lib/useRoom';

export const field =
  'w-full rounded-xl border border-violet-500/30 bg-white/5 px-4 py-3 text-lg outline-none placeholder:text-violet-200/40 focus:border-violet-400';
export const button =
  'rounded-xl bg-violet-600 px-4 py-3 text-lg font-semibold transition hover:bg-violet-500 active:scale-[.98] disabled:opacity-50';

export type Emit = ReturnType<typeof useRoom>['emit'];
