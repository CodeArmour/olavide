"use client";

import { usePersona } from "@/lib/persona-context";

export function PersonaSwitcher() {
  const { personas, selectedPersonaId, setSelectedPersonaId, isLoading } = usePersona();

  return (
    <label className="persona-switcher">
      <span className="persona-switcher__label">View as</span>
      <select
        aria-label="Switch demo persona"
        value={selectedPersonaId}
        onChange={(event) => setSelectedPersonaId(event.target.value)}
        disabled={isLoading}
      >
        {personas.map((persona) => (
          <option key={persona.id} value={persona.id}>
            {persona.label} · {persona.subtitle}
          </option>
        ))}
      </select>
      <span className="persona-switcher__chevron" aria-hidden="true">↓</span>
    </label>
  );
}
