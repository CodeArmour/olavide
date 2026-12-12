"use client";

import { useCallback, useEffect, useState } from "react";

import { HouseBlueprint } from "@/components/blueprint/HouseBlueprint";
import { HouseDibsBanner } from "@/components/member/HouseDibsBanner";
import { usePersona } from "@/lib/persona-context";
import type { HouseBlueprint as HouseBlueprintData } from "@/lib/blueprint";

export default function MemberPage() {
  const { selectedPersona } = usePersona();
  const [blueprint, setBlueprint] = useState<HouseBlueprintData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [claimsRevision, setClaimsRevision] = useState(0);

  const loadBlueprint = useCallback(async () => {
    if (!selectedPersona.houseId || !selectedPersona.memberId) {
      setBlueprint(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(false);
    try {
      const response = await fetch(`/api/houses/${selectedPersona.houseId}/blueprint?memberId=${selectedPersona.memberId}`, { cache: "no-store" });
      if (!response.ok) throw new Error("blueprint unavailable");
      setBlueprint((await response.json()) as HouseBlueprintData);
    } catch {
      setError(true);
      setBlueprint(null);
    } finally {
      setLoading(false);
    }
  }, [selectedPersona.houseId, selectedPersona.memberId]);

  useEffect(() => { void loadBlueprint(); }, [loadBlueprint]);

  return (
    <section className="member-page">
      <header className="member-page-header">
        <div>
          <p className="eyebrow">MEMBER HUB / HOUSE BLUEPRINT</p>
          <h1>Know the house before you move.</h1>
          <p className="member-page-header__lede">See every room, read the house chemistry, and quietly claim first right to a room that may open next.</p>
        </div>
        <div className="member-page-header__meta"><span>Viewing as</span><strong>{selectedPersona.label}</strong></div>
      </header>

      {selectedPersona.kind === "member" && <a className="notice-entry" href="/notice"><span>Planning a move? Explore your next chapter.</span><strong>Give notice →</strong></a>}
      {selectedPersona.kind === "member" && <HouseDibsBanner key={`${selectedPersona.id}-${claimsRevision}`} memberId={selectedPersona.memberId} onSwap={loadBlueprint} />}

      {!selectedPersona.houseId || !selectedPersona.memberId ? (
        <div className="member-state" role="status">
          <p className="eyebrow">MEMBER VIEW REQUIRED</p>
          <h2>Switch to a current housemate persona.</h2>
          <p>Use the persona selector above to open a live house blueprint and join a priority queue.</p>
        </div>
      ) : loading ? (
        <div className="member-state" role="status">Loading the house blueprint…</div>
      ) : error ? (
        <div className="member-state member-state--error" role="alert">
          <p className="eyebrow">DATA CONNECTION</p>
          <h2>The blueprint is unavailable.</h2>
          <p>Check that the mock MySQL service is running, then try again.</p>
          <button className="ops-action-button" type="button" onClick={() => void loadBlueprint()}>Retry blueprint</button>
        </div>
      ) : blueprint ? (
        <HouseBlueprint blueprint={blueprint} memberId={selectedPersona.memberId} onChanged={async () => {
          await loadBlueprint();
          setClaimsRevision(value => value + 1);
          window.dispatchEvent(new Event("notifications-changed"));
        }} />
      ) : null}
    </section>
  );
}
