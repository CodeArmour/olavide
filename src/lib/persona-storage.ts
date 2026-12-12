export const PERSONA_STORAGE_KEY = "cohabs-cascade-persona";

export type PersonaStorage = Pick<Storage, "getItem" | "setItem">;

export function readStoredPersonaId(storage: PersonaStorage | undefined): string | null {
  try {
    return storage?.getItem(PERSONA_STORAGE_KEY) ?? null;
  } catch {
    return null;
  }
}

export function writeStoredPersonaId(storage: PersonaStorage | undefined, personaId: string): void {
  try {
    storage?.setItem(PERSONA_STORAGE_KEY, personaId);
  } catch {
    // Storage can be unavailable in private browsing or restricted embeds.
  }
}
