"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  HERO_PERSONAS,
  DEMO_PERSONAS,
  type HeroPersona,
} from "@/lib/hero-personas";
import {
  readStoredPersonaId,
  writeStoredPersonaId,
} from "@/lib/persona-storage";

type PersonaContextValue = {
  personas: readonly HeroPersona[];
  selectedPersona: HeroPersona;
  selectedPersonaId: string;
  setSelectedPersonaId: (personaId: string) => void;
  reloadPersonas: () => Promise<void>;
  isLoading: boolean;
  error: string | null;
};

const PersonaContext = createContext<PersonaContextValue | null>(null);

function findPersona(personaId: string | null): HeroPersona {
  return (
    DEMO_PERSONAS.find((persona) => persona.id === personaId) ??
    HERO_PERSONAS[0]
  );
}

export function PersonaProvider({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const [selectedPersonaId, setSelectedPersonaIdState] = useState<
    HeroPersona["id"]
  >(HERO_PERSONAS[0].id);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const setSelectedPersonaId = useCallback((personaId: string) => {
    const persona = findPersona(personaId);
    setSelectedPersonaIdState(persona.id);
    writeStoredPersonaId(
      typeof window === "undefined" ? undefined : window.localStorage,
      persona.id,
    );
  }, []);

  const reloadPersonas = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/personas", { cache: "no-store" });
      if (!response.ok) {
        throw new Error(`Persona service returned ${response.status}`);
      }

      const payload = (await response.json()) as {
        personas?: readonly HeroPersona[];
      };
      const storedId = readStoredPersonaId(window.localStorage);
      const nextId =
        [...(payload.personas ?? HERO_PERSONAS), ...DEMO_PERSONAS].find(
          (persona) => persona.id === storedId,
        )?.id ?? HERO_PERSONAS[0].id;
      setSelectedPersonaIdState(nextId);
      writeStoredPersonaId(window.localStorage, nextId);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to load personas",
      );
      const storedId = readStoredPersonaId(window.localStorage);
      setSelectedPersonaIdState(findPersona(storedId).id);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void reloadPersonas();
  }, [reloadPersonas]);

  const value = useMemo<PersonaContextValue>(
    () => ({
      personas: HERO_PERSONAS,
      selectedPersona: findPersona(selectedPersonaId),
      selectedPersonaId,
      setSelectedPersonaId,
      reloadPersonas,
      isLoading,
      error,
    }),
    [error, isLoading, reloadPersonas, selectedPersonaId, setSelectedPersonaId],
  );

  return (
    <PersonaContext.Provider value={value}>{children}</PersonaContext.Provider>
  );
}

export function usePersona() {
  const context = useContext(PersonaContext);
  if (!context) {
    throw new Error("usePersona must be used inside PersonaProvider");
  }

  return context;
}
