"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { ReviewDecisionDialog } from "./ReviewDecisionDialog";
type Review = {
  id: string;
  memberId: string;
  status: string;
  reviewReason: string;
  preferredCallSlot: string | null;
  reviewNotes: string | null;
  createdAt: string;
  member: { firstName: string | null; lastName: string | null } | null;
  fromRoom: { number: number | null; houseId: string | null } | null;
  toRoom: {
    number: number | null;
    houseId: string | null;
    rent: string | null;
  } | null;
  writeups: {
    id: string;
    category: string;
    severity: string;
    summary: string;
    reportedAt: string;
  }[];
  eligibility: {
    lastTransferAt: string | null;
    nextEligibleDate: string | null;
  };
};
export function ReviewQueue() {
  const [requests, setRequests] = useState<Review[]>([]),
    [loading, setLoading] = useState(true),
    [error, setError] = useState("");
  const [selected, setSelected] = useState<{
    request: Review;
    decision: "approve" | "reject";
  } | null>(null);
  const triggerRef = useRef<HTMLElement | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const openDecision = (request: Review, decision: "approve" | "reject") => {
    triggerRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    setSelected({ request, decision });
  };
  const closeDecision = () => {
    setSelected(null);
    requestAnimationFrame(() => {
      if (triggerRef.current?.isConnected) triggerRef.current.focus();
      else headingRef.current?.focus();
    });
  };
  const reload = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/ops/reviews", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setRequests(result.requests);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to load reviews.");
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    void reload();
  }, [reload]);
  const memberName = (r: Review) =>
    [r.member?.firstName, r.member?.lastName].filter(Boolean).join(" ") ||
    r.memberId;
  return (
    <section className="review-queue" aria-label="Human Review Queue">
      <header className="ops-section-header">
        <div>
          <p className="eyebrow">TRANSFER GUARDRAILS</p>
          <h1 ref={headingRef} tabIndex={-1}>
            Human Review Queue
          </h1>
          <p>
            Review conduct context or complete a 15-min switch interview before
            approving. Rooms stay open until a lease is signed.
          </p>
        </div>
        <button
          type="button"
          className="ops-action-button"
          disabled={loading}
          onClick={() => void reload()}
        >
          Refresh queue
        </button>
      </header>
      {loading && <p role="status">Loading transfer reviews…</p>}
      {error && <p role="alert">{error}</p>}
      {!loading && !error && !requests.length && (
        <div className="member-state">
          <h2>No transfer requests yet.</h2>
          <p>
            Select a guardrail example in the persona picker, then request a
            room from the Live Market.
          </p>
          <a href="/market">Browse Live Market →</a>
        </div>
      )}
      {!loading &&
        !error &&
        requests.map((r) => (
          <article className="review-row" key={r.id}>
            <div className="review-row__heading">
              <h2>{memberName(r)}</h2>
              <strong className="eyebrow">
                {r.status.replaceAll("_", " ")}
              </strong>
            </div>
            <p>
              {r.reviewReason === "writeup_history"
                ? "Human review · unresolved conduct write-up"
                : "6-month cooldown · 15-min switch call"}
            </p>
            <dl>
              <div>
                <dt>Current room</dt>
                <dd>
                  #{r.fromRoom?.number} · {r.fromRoom?.houseId}
                </dd>
              </div>
              <div>
                <dt>Requested room</dt>
                <dd>
                  #{r.toRoom?.number} · {r.toRoom?.houseId} · {r.toRoom?.rent} /
                  month
                </dd>
              </div>
              <div>
                <dt>Last transfer</dt>
                <dd>
                  {r.eligibility.lastTransferAt
                    ? new Date(r.eligibility.lastTransferAt).toLocaleString(
                        "en-GB",
                      )
                    : "No recorded switch"}
                </dd>
              </div>
              <div>
                <dt>Preferred call time</dt>
                <dd>
                  {r.preferredCallSlot
                    ? new Date(r.preferredCallSlot).toLocaleString("en-GB")
                    : "Not required"}
                </dd>
              </div>
            </dl>
            {r.writeups.map((w) => (
              <div className="review-evidence" key={w.id}>
                <strong>
                  {w.category} · {w.severity} · {w.reportedAt.slice(0, 10)}
                </strong>
                <p>{w.summary}</p>
              </div>
            ))}
            {r.reviewNotes && (
              <p>
                <strong>Decision notes:</strong> {r.reviewNotes}
              </p>
            )}
            {["pending_review", "call_scheduled"].includes(r.status) && (
              <div className="transfer-actions">
                <button
                  type="button"
                  className="ops-action-button dibs-primary"
                  onClick={() => openDecision(r, "approve")}
                >
                  Review & approve
                </button>
                <button
                  type="button"
                  className="ops-action-button"
                  onClick={() => openDecision(r, "reject")}
                >
                  Reject request
                </button>
              </div>
            )}
          </article>
        ))}
      {selected && (
        <ReviewDecisionDialog
          key={selected.request.id + selected.decision}
          requestId={selected.request.id}
          memberName={memberName(selected.request)}
          decision={selected.decision}
          onClose={closeDecision}
          onComplete={reload}
        />
      )}
    </section>
  );
}
