"use client";
import { useEffect, useState } from "react";
import type { CandidatePanelData } from "@/lib/room-candidates";

export function CandidatePanel({ roomId }: { roomId: string }) {
  const [data, setData] = useState<CandidatePanelData | null>(null);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setData(null);
    setError("");
    fetch(`/api/ops/rooms/${encodeURIComponent(roomId)}/candidates`, {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (r) => {
        const body = await r.json();
        if (!r.ok) throw new Error(body.error);
        return body as CandidatePanelData;
      })
      .then(setData)
      .catch((e) => {
        if (!controller.signal.aborted)
          setError(
            e instanceof Error ? e.message : "Unable to load candidates.",
          );
      });
    return () => controller.abort();
  }, [roomId, retry]);
  return (
    <section className="candidate-panel" aria-label="Room candidates">
      <header>
        <h3>
          {data
            ? `${data.houseName} · Room #${data.roomNumber}`
            : "Room candidates"}
        </h3>
        <button
          className="ops-action-button"
          onClick={() => setRetry((n) => n + 1)}
        >
          Refresh candidates
        </button>
      </header>
      {error ? (
        <div role="alert">
          <p>{error}</p>
          <button
            className="ops-action-button"
            onClick={() => setRetry((n) => n + 1)}
          >
            Retry candidates
          </button>
        </div>
      ) : !data ? (
        <p role="status">Loading candidates…</p>
      ) : (
        <>
          {data.winner && (
            <p role="status">
              Attributed to {data.winner.name}. This room is no longer open for
              signing.
            </p>
          )}
          {data.stage === "off_market" && <p>This room is off market.</p>}
          <p>
            Ranked interest and current matches. Watching or requesting review
            does not reserve a room; signing checks availability again.
          </p>
          {data.tiers.map((tier) => (
            <section key={tier.id} aria-label={tier.label}>
              <h4>
                {tier.label} · {tier.candidates.length}
              </h4>
              {tier.candidates.length === 0 ? (
                <p>No current candidates in this tier.</p>
              ) : (
                <ol>
                  {tier.candidates.map((c) => (
                    <li key={c.memberId}>
                      <strong>
                        {c.priority ? `#${c.priority} · ` : ""}
                        {c.name}
                      </strong>{" "}
                      <span>{c.status.replaceAll("_", " ")}</span>
                      {c.score !== null && <span> · {c.score}/100</span>}
                      {c.isNewPush && <strong> · Newly freed match</strong>}
                      {c.eligibility && (
                        <p>
                          {c.eligibility === "blocked_writeup"
                            ? "Human review required"
                            : c.eligibility === "blocked_cooldown"
                              ? "15-min switch call required"
                              : "1-Click eligible"}
                          {c.nextEligibleDate &&
                          c.eligibility === "blocked_cooldown"
                            ? ` · Eligible ${c.nextEligibleDate.slice(0, 10)}`
                            : ""}
                        </p>
                      )}
                      {c.breakdown && (
                        <p>
                          Budget {c.breakdown.budget}/100 · Dates{" "}
                          {c.breakdown.dates}/100 · Vibe {c.breakdown.vibe}/100
                          · Proximity{" "}
                          {c.breakdown.proximity === null
                            ? "not used"
                            : `${c.breakdown.proximity}/100`}
                        </p>
                      )}
                      {c.reason && <p>{c.reason}</p>}
                    </li>
                  ))}
                </ol>
              )}
            </section>
          ))}
          <a href="/transfers">Open Human Review Queue →</a>
        </>
      )}
    </section>
  );
}
