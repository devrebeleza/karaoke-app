/** Emoticones que los celulares pueden mandar a la TV. */
export const REACTIONS = ['❤️', '🎉', '👏', '👍', '🔥', '🤩'] as const;
export type ReactionEmoji = (typeof REACTIONS)[number];

export const isReaction = (value: unknown): value is ReactionEmoji =>
  typeof value === 'string' && (REACTIONS as readonly string[]).includes(value);

export interface Reaction {
  emoji: ReactionEmoji;
  /** Quién la mandó. */
  name: string;
}
