const NAME_KEY = 'karaoke:name';
const ID_KEY = 'karaoke:clientId';

export const getName = (): string => localStorage.getItem(NAME_KEY) ?? '';
export const setName = (name: string): void => localStorage.setItem(NAME_KEY, name.trim());

/** Identifica este navegador entre reconexiones (para poder saltar sus propios temas). */
export function getClientId(): string {
  let id = localStorage.getItem(ID_KEY);
  if (!id) {
    id = crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    localStorage.setItem(ID_KEY, id);
  }
  return id;
}
