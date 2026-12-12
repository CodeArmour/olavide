import { describe, expect, it } from "vitest";

import {
  PERSONA_STORAGE_KEY,
  readStoredPersonaId,
  writeStoredPersonaId,
} from "../../src/lib/persona-storage";

describe("portal shell persona persistence", () => {
  it("stores the selected persona under the shared shell key", () => {
    const values = new Map<string, string>();
    const storage = {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
    };

    writeStoredPersonaId(storage, "chiara");

    expect(values.get(PERSONA_STORAGE_KEY)).toBe("chiara");
    expect(readStoredPersonaId(storage)).toBe("chiara");
  });

  it("returns no persona when storage is unavailable", () => {
    expect(readStoredPersonaId(undefined)).toBeNull();
  });
});
