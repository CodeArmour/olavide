"use client";
import { useCallback, useEffect, useState } from "react";
import type { TransferEligibility } from "@/lib/eligibility";
export type MemberTransferState = {
  eligibility: TransferEligibility;
  signedLease: { roomId: string; startDate: string } | null;
  requests: {
    id: string;
    status: string;
    reviewReason: string;
    preferredCallSlot: string | null;
    reviewNotes: string | null;
  }[];
};
export function useMemberTransferState(memberId: string | null) {
  const [data, setData] = useState<MemberTransferState | null>(null);
  const [error, setError] = useState("");
  const [loadedMemberId, setLoadedMemberId] = useState<string | null>(null);
  const reload = useCallback(
    async (signal?: AbortSignal) => {
      if (!memberId) {
        setData(null);
        return;
      }
      const response = await fetch(
        `/api/members/${encodeURIComponent(memberId)}/dashboard`,
        { cache: "no-store", signal },
      );
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setLoadedMemberId(memberId);
      setData(result);
      setError("");
    },
    [memberId],
  );
  useEffect(() => {
    setData(null);
    setError("");
    const controller = new AbortController();
    void reload(controller.signal).catch((e) => {
      if (!controller.signal.aborted) setError(e.message);
    });
    return () => controller.abort();
  }, [reload]);
  return { data: loadedMemberId === memberId ? data : null, error, reload };
}
export function TransferEligibilityPanel({
  data,
  error,
}: Readonly<{ data: MemberTransferState | null; error?: string }>) {
  if (error) return <p role="alert">{error}</p>;
  if (!data) return <p role="status">Checking transfer eligibility…</p>;
  const { eligibility: e } = data;
  return (
    <section
      className="transfer-status"
      aria-label="Express transfer eligibility"
    >
      <p className="eyebrow">EXPRESS TRANSFER ELIGIBILITY</p>
      <h2>
        {e.status === "eligible"
          ? "1-Click Express Transfer Ready"
          : e.status === "blocked_writeup"
            ? "Human Review Required"
            : "6-Month Cooldown Active"}
      </h2>
      <p>
        {e.status === "eligible"
          ? "Your profile and deposit carry over when you confirm a new home."
          : e.status === "blocked_writeup"
            ? "An unresolved conduct write-up needs a Cohabs employee decision before you can transfer."
            : `Book a 15-min switch call before another transfer. Express eligibility returns ${e.nextEligibleDate?.slice(0, 10)}.`}
      </p>
      {e.writeupSummaries.map((summary, i) => (
        <p key={i}>{summary}</p>
      ))}
      {data.signedLease && (
        <p role="status">
          Your signed lease starts {data.signedLease.startDate.slice(0, 10)}. A
          second upcoming lease cannot be booked.
        </p>
      )}
      {data.requests.length > 0 && (
        <div>
          <h3>Your transfer requests</h3>
          {data.requests.map((r) => (
            <article key={r.id}>
              <strong>{r.status.replaceAll("_", " ")}</strong>
              <p>
                {r.reviewReason === "writeup_history"
                  ? "Human review"
                  : "15-min switch call"}
                {r.preferredCallSlot
                  ? ` · ${new Date(r.preferredCallSlot).toLocaleString("en-GB")}`
                  : ""}
              </p>
              {r.reviewNotes && <p>{r.reviewNotes}</p>}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
